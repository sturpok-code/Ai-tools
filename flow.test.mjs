const id='11111111-1111-1111-1111-111111111111', api=id.replace('1','2')
const env={TENANT_ID:id,CLIENT_ID:id,API_ID:api,LEGAL_SKU:id,FINANCE_SKU:id,PROJECT_SKU:id,SAFETY_RESOURCE:'s',OPENAI_RESOURCE:'o',DEPLOYMENT:'m'}
Object.assign(process.env,env)
const {buildHandler}=await import('./handler.mjs')
let count=0
for(const [mode,status,calls] of [['normal',200,3],['badToken',401,0],['role',403,0],['license',403,1],['shield',422,2],['offline',503,1],['badresult',503,3],['extra',400,0]]){
let n=0
const handle=buildHandler({ManagedIdentityCredential:class{getToken(){return {token:'mock'}}},createRemoteJWKSet:()=>0,jwtVerify:async()=>{if(mode==='badToken') throw Error();return {payload:{oid:id,tid:id,azp:id,ver:'2.0',scp:'MI.Run',roles:mode==='role'?[]:['MI.Legal']}}},fetch:async url=>{
n++
if(mode==='offline')throw Error()
return {ok:true,json:()=>url.includes('graph.microsoft')?{id,accountEnabled:true,userType:'Member',licenseAssignmentStates:mode==='license'?[]:[{skuId:id,state:'Active',error:null}]}:url.includes('shieldPrompt')?{userPromptAnalysis:{attackDetected:false},documentsAnalysis:[{attackDetected:mode==='shield'}]}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[{line:mode==='badresult'?99:1,label:'deadline'}]})}}]}}
}})
const data=JSON.stringify({task:'legal.clauses',source:'Friday',...(mode==='extra'?{role:'x'}:{})})
let result
await handle({method:'POST',url:'/review',headers:{authorization:'Bearer token','content-length':data.length,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(data)}},{writeHead:s=>result=s,end:()=>{}})
if(status!==result||n!==calls)throw Error(mode+' '+result+' '+n)
count++
}
console.log(count+' simulated request checks passed')
