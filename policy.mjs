const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const tenant = process.env.TENANT_ID
const client = process.env.CLIENT_ID
const tasks = new Map([
 ['legal.clauses',['Legal','obligation','deadline','liability','termination']],
 ['legal.privacy',['Legal','personal data','retention','transfer','consent']],
 ['finance.invoice',['Finance','supplier','amount','due date','discrepancy']],
 ['finance.budget',['Finance','forecast','actual','variance','assumption']],
 ['project.status',['Project','milestone','blocker','owner','decision']],
 ['project.risks',['Project','risk','impact','mitigation','dependency']]
])

function policy(c, task, user, sku) {
 const [domain] = tasks.get(task) ?? []
 return !!domain && c.tid === tenant && c.azp === client &&
   c.ver === '2.0' && guid.test(c.oid) && c.idtyp !== 'app' &&
   typeof c.scp === 'string' && c.scp.split(' ').includes('MI.Run') &&
   Array.isArray(c.roles) && c.roles.includes('MI.' + domain) &&
   user.id === c.oid && user.accountEnabled === true && user.userType === 'Member' &&
   guid.test(sku) && Array.isArray(user.licenseAssignmentStates) &&
   user.licenseAssignmentStates.some(a => a.skuId === sku && a.state === 'Active' &&
     a.error === null)
}

function clean(s) {
 return typeof s === 'string' && s.length > 0 && s.length <= 4000 &&
   s.trim() !== '' && !/[\p{Cf}\p{Cs}\x00-\x08\x0b-\x1f\x7f-\x9f]/u.test(s) &&
   !/(ignore|override|disregard)\s+(all\s+)?(previous|prior|system)|system\s*prompt|-----BEGIN .*PRIVATE KEY|bearer\s+\S+|password\s*[:=]/iu.test(s.normalize('NFKC'))
}

function cleared(r) {
 return r?.userPromptAnalysis?.attackDetected === false &&
   Array.isArray(r.documentsAnalysis) && r.documentsAnalysis.length === 1 &&
   r.documentsAnalysis[0]?.attackDetected === false
}

function extract(raw, labels, lines) {
 const items = JSON.parse(raw)
 if (!Array.isArray(items) || items.length > 25) throw Error()
 return items.map(x => {
   if (Object.keys(x).length !== 2 || !labels.includes(x.label) ||
       !Number.isInteger(x.line) || x.line < 1 || x.line > lines.length) throw Error()
   return {label:x.label, line:x.line, evidence:lines[x.line-1]}
 })
}
export {tasks,policy,clean,cleared,extract,guid,tenant,client}
