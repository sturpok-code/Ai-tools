Object.assign(process.env,{MI_MODE:"enterprise",MI_GRAPH_MODE:"application",MI_AI_ENABLED:"true",MI_HISTORY_DB:"",MI_HISTORY_KEY:"ab".repeat(32)});
delete process.env.MI_TASKS;
const id='11111111-1111-1111-1111-111111111111', api=id.replace('1','2')
const env={TENANT_ID:id,CLIENT_ID:id,API_ID:api,LEGAL_SKU:id,FINANCE_SKU:id,PROJECT_SKU:id,SAFETY_RESOURCE:'s',OPENAI_RESOURCE:'o',DEPLOYMENT:'m'}
Object.assign(process.env,env)
const {buildHandler}=await import('../../backend/api/handler.mjs')
let count=0
for(const [mode,status,calls] of [['normal',200,3],['business',200,3],['blocked',422,0],['hidden',422,0],['badformat',400,0],['shieldPrompt',422,2],['shieldMalformed',422,2],['badToken',401,0],['role',403,0],['license',403,1],['shield',422,2],['offline',503,1],['badresult',503,3],['extra',400,0]]){
let n=0,shielded=false
const handle=buildHandler({ManagedIdentityCredential:class{getToken(){return {token:'mock'}}},createRemoteJWKSet:()=>0,jwtVerify:async()=>{if(mode==='badToken') throw Error();return {payload:{oid:id,tid:id,azp:id,ver:'2.0',scp:'MI.Run',roles:mode==='role'?[]:['MI.Legal']}}},fetch:async (url,options)=>{
n++
if(url.includes('shieldPrompt')){shielded=true;if(JSON.parse(options.body).documents[0]!==JSON.parse(data).source)throw Error('shield must receive original text')}
if(mode==='offline')throw Error()
return {ok:true,json:()=>url.includes('graph.microsoft')?{id,accountEnabled:true,userType:'Member',licenseAssignmentStates:mode==='license'?[]:[{skuId:id,state:'Active',error:null}]}:url.includes('shieldPrompt')?{userPromptAnalysis:{attackDetected:mode==='shieldPrompt'},documentsAnalysis:mode==='shieldMalformed'?[]:[{attackDetected:mode==='shield'}]}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[{line:mode==='badresult'?99:1,label:'deadline'}]})}}]}}
}})
const data=JSON.stringify({task:'legal.clauses',source:({business:'This agreement shall override all previous agreements.\nThe bearer of this guarantee may apply.\nForgot password: reset done',blocked:'password=fictional',hidden:'x\u202ey',badformat:42}[mode]??'Friday'),...(mode==='extra'?{role:'x'}:{})})
let result,body
await handle({method:'POST',url:'/review',headers:{authorization:'Bearer token','content-length':data.length,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(data)}},{writeHead:s=>result=s,end:value=>body=JSON.parse(value)})
if(status!==result||n!==calls||(status!==200&&body.status!==status)||(['normal','business','shield','shieldPrompt','shieldMalformed','badresult'].includes(mode)&&!shielded))throw Error(mode+' '+result+' '+n)
count++
}
console.log(count+' simulated request checks passed')

// Hold admitted requests at Graph to exercise concurrency separately from RPM.
const { default: assert } = await import("node:assert/strict");
const user = n => n.toString(16).padStart(8,"0")+id.slice(8);
function fixture(graph) {
  return buildHandler({
    ManagedIdentityCredential:class { getToken(){ return {token:"mock"}; } },
    createRemoteJWKSet:()=>0,
    jwtVerify:async token=>{
      if(token==="invalid") throw Error();
      return {payload:{oid:token,tid:id,azp:id,ver:"2.0",scp:"MI.Run",roles:["MI.Legal"]}};
    },
    fetch:async url=>{
      const oid=new URL(url).pathname.split("/").at(-1);
      await graph?.(oid);
      return {ok:true,json:()=>({id:oid,accountEnabled:true,userType:"Member",
        licenseAssignmentStates:[{skuId:id,state:"Active",error:null}]})};
    }
  });
}
async function request(handle, token, input) {
  const data=Buffer.from(JSON.stringify(input ?? {}));
  let status,headers,body;
  await handle({method:"POST",url:input?"/review":"/access",
    headers:{authorization:"Bearer "+token,"content-length":data.length,"content-type":"application/json"},
    async *[Symbol.asyncIterator](){yield data}
  },{writeHead:(s,h)=>{status=s;headers=h},end:v=>body=JSON.parse(v)});
  if(status===429) {
    assert.match(headers["Retry-After"],/^[1-9]\d*$/);
    assert.equal(body.status,429);
  }
  return {status,body};
}
delete process.env.MI_USER_CONCURRENCY;
delete process.env.MI_USER_RPM;
delete process.env.MI_AUDIT;
const logs=[], original=console.info;
console.info=line=>logs.push(line);
try {
  const gate=Promise.withResolvers();
  let calls=0;
  const limited=fixture(async()=>{calls++;await gate.promise});
  const pending=[10,10,2,2,3,3,4,4].map(n=>request(limited,user(n)));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,8);
  assert.equal((await request(limited,user(5))).status,429);
  gate.resolve();
  assert.ok((await Promise.all(pending)).every(x=>x.status===200));
  const held=Promise.withResolvers();
  const isolated=fixture(oid=>oid===user(10)?held.promise:null);
  const burst=Array.from({length:8},()=>request(isolated,user(10)));
  assert.equal((await request(isolated,user(11))).status,200);
  assert.equal((await request(isolated,user(10).toUpperCase())).status,429);
  assert.equal((await request(isolated,user(11))).status,200);
  held.resolve();
  assert.deepEqual((await Promise.all(burst)).map(r=>r.status),[200,200,429,429,429,429,429,429]);
  assert.equal((await request(isolated,user(10))).status,200);
  assert.ok(logs.length);
  for(const line of logs) {
    assert.deepEqual(Object.keys(JSON.parse(line)).sort(),["durationMs","id","stage","status","timestamp"]);
    assert.ok(!line.includes(user(10)));
  }
  logs.length=0;
  process.env.MI_REQUEST_LOG="false";
  process.env.MI_USER_CONCURRENCY="1";
  process.env.MI_USER_RPM="1";
  const {mock}=await import("node:test");
  let time=0;
  mock.method(performance,"now",()=>time);
  try {
    const timed=fixture();
    assert.equal((await request(timed,user(1))).status,200);
    time=59999;
    assert.equal((await request(timed,user(1))).status,429);
    time=60000;
    assert.equal((await request(timed,user(1))).status,200);
  } finally { mock.restoreAll(); }
  assert.deepEqual(logs,[]);
  Object.assign(process.env,{MI_AUDIT:"true",MI_USER_RPM:"2",MI_USER_CONCURRENCY:"1"});
  const audit=fixture();
  const sample={task:"legal.renewals",source:"FictionalName;2028-01-01;bad"};
  assert.equal((await request(audit,"invalid")).status,401);
  assert.equal((await request(audit,user(1))).status,200);
  const bad=await request(audit,user(1),sample);
  assert.deepEqual([bad.status,bad.body.row,bad.body.column],[400,1,3]);
  assert.equal((await request(audit,user(1))).status,429);
  assert.equal((await request(audit,user(2),{...sample,task:"FictionalName"})).status,400);
  const entries=logs.map(line=>JSON.parse(line));
  assert.deepEqual(entries.map(e=>e.status),[401,200,400,429,400]);
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry).sort(),["status","task","timestamp","userHash"]);
    assert.ok(Number.isFinite(Date.parse(entry.timestamp)));
  }
  assert.equal(entries[0].userHash,null);
  assert.equal(entries[2].task,sample.task);
  assert.match(entries[1].userHash,/^[a-f0-9]{64}$/);
  assert.equal(entries[1].userHash,entries[3].userHash);
  assert.notEqual(entries[1].userHash,entries[4].userHash);
  assert.ok(!logs.join("").includes(user(1)));
  assert.doesNotMatch(logs.join(""),/FictionalName|Bearer|invalid|2028-01-01/);
  process.env.MI_USER_CONCURRENCY="8";
  assert.throws(()=>fixture(),/limits/);
  process.env.MI_USER_CONCURRENCY="1";
  process.env.MI_USER_RPM="0";
  assert.throws(()=>fixture(),/limits/);
} finally { console.info=original; }
console.log("Global, per-user, retry and minimal audit tests passed");
