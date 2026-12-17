Object.assign(process.env,{MI_MODE:"enterprise",MI_GRAPH_MODE:"application",MI_AI_ENABLED:"true",MI_HISTORY_DB:"",MI_HISTORY_KEY:"ab".repeat(32)});
delete process.env.MI_TASKS;
const id='11111111-1111-1111-1111-111111111111', api=id.replace('1','2')
const env={TENANT_ID:id,CLIENT_ID:id,API_ID:api,LEGAL_SKU:id,FINANCE_SKU:id,PROJECT_SKU:id,SAFETY_RESOURCE:'s',OPENAI_RESOURCE:'o',DEPLOYMENT:'m'}
Object.assign(process.env,env)
const {buildHandler}=await import('./handler.mjs')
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

// Hold eight fictional requests at the Graph call; the ninth must be rate limited.
let unblock
const gate = new Promise(resolve=>unblock=resolve)
const limited = buildHandler({ManagedIdentityCredential:class{getToken(){return {token:'mock'}}},createRemoteJWKSet:()=>0,jwtVerify:async()=>({payload:{oid:id,tid:id,azp:id,ver:'2.0',scp:'MI.Run',roles:['MI.Legal']}}),fetch:async()=>{await gate;return {ok:true,json:()=>({id,accountEnabled:true,userType:'Member',licenseAssignmentStates:[]})}}})
async function request() {
 const data=Buffer.from(JSON.stringify({task:'legal.clauses',source:'Fictional agreement'}))
 let status,body
 await limited({method:'POST',url:'/review',headers:{authorization:'Bearer token','content-length':data.length,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield data}},{writeHead:s=>status=s,end:v=>body=JSON.parse(v)})
 return [status,body.status]
}
const pending=Array.from({length:8},request)
try {
 const ninth=await request()
 if(ninth[0]!==429||ninth[1]!==429)throw Error('rate limit regression')
} finally {unblock()}
if((await Promise.all(pending)).some(([status])=>status!==403))throw Error('pending requests not denied')
console.log('429 rate limit check passed')
