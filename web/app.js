import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {FluentProvider,webLightTheme,Button,Textarea,Select,Card,Title1} from '@fluentui/react-components'
import {PublicClientApplication} from '@azure/msal-browser'

const h=React.createElement
const choices=[
 ['legal.clauses','Legal · Contract obligations and dates','Juridiskie jautājumi · Līguma saistības un termiņi'],
 ['legal.privacy','Legal · Data protection','Juridiskie jautājumi · Datu aizsardzība'],
 ['finance.invoice','Finance · Invoice details','Finanses · Rēķina dati'],
 ['finance.budget','Finance · Budget variances','Finanses · Budžeta novirzes'],
 ['project.status','Projects · Progress and decisions','Projekti · Progress un lēmumi'],
 ['project.risks','Projects · Risks and dependencies','Projekti · Riski un atkarības']
]
const translations=['saistība','termiņš','atbildība','izbeigšana','personas dati','glabāšana','nodošana','piekrišana','piegādātājs','summa','apmaksas termiņš','neatbilstība','prognoze','faktiskais rādītājs','novirze','pieņēmums','atskaites punkts','šķērslis','atbildīgais','lēmums','risks','ietekme','mazināšanas pasākumi','atkarība']
const labels='obligation|deadline|liability|termination|personal data|retention|transfer|consent|supplier|amount|due date|discrepancy|forecast|actual|variance|assumption|milestone|blocker|owner|decision|risk|impact|mitigation|dependency'.split('|')
let auth,scopes

function App(){
 const [lv,language]=useState(navigator.language.startsWith('lv'))
 const t=(en,la)=>lv?la:en
 const [account,setAccount]=useState(null)
 const [task,choose]=useState(choices[0][0])
 const [source,edit]=useState('')
 const [items,show]=useState(null)
 const [busy,wait]=useState(false)
 const [status,report]=useState(0)
 const reset=()=>{show(null);report(0)}
 const clear=()=>{reset();edit('')}
 async function act(action){
   if(busy)return
   reset();wait(true)
   try{
     if(action==='sign'){
       const result=await auth.loginPopup({scopes,prompt:'select_account'})
       setAccount(result.account)
       return
     }
     if(action==='clear'){
       clear();setAccount(null)
       await auth.clearCache({account})
       return
     }
     const token=await auth.acquireTokenSilent({scopes,account})
     const response=await fetch('/review',{method:'POST',redirect:'error',cache:'no-store',
       credentials:'omit',signal:AbortSignal.timeout(60000),
       headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.accessToken},
       body:JSON.stringify({task,source})})
     if(!response.ok){report(response.status);return}
     const result=await response.json()
     if(result.reviewRequired!==true||!Array.isArray(result.items))throw Error()
     show(result.items)
   }catch{report(1)}finally{wait(false)}
 }
 const msg=status===403?t('Ask IT to check your assigned role and license.','Lūdziet IT pārbaudīt piešķirto lomu un licenci.'):
   [400,422].includes(status)?t('Input blocked. Ask IT for a review.','Ievade bloķēta. Lūdziet IT veikt pārbaudi.'):
   t('Request failed. Clear the session and sign in again or contact IT.','Pieprasījums neizdevās. Notīriet sesiju un piesakieties vēlreiz vai sazinieties ar IT.')
 const button=(label,fn,primary=false,disabled=false)=>h(Button,{appearance:primary?'primary':'secondary',disabled:busy||disabled,onClick:fn},label)
 return h(FluentProvider,{theme:webLightTheme,lang:lv?'lv':'en'},
   h('main',{style:{maxWidth:760,margin:'4vh auto',padding:16}},
    h(Card,{style:{padding:24,gap:16}},
     h('div',null,button(lv?'English':'Latviski',()=>language(!lv))),
     h(Title1,{as:'h1'},t('Document review','Dokumentu pārbaude')),
     h('p',null,t('Pilot · Use fictional data only. Azure checks and processes the text. Verify every finding against the original.','Izmēģinājums · Izmantojiet tikai izdomātus datus. Azure pārbauda un apstrādā tekstu. Salīdziniet katru rezultātu ar oriģinālu.')),
     !account?button(t('Sign in with Microsoft','Pieteikties ar Microsoft'),()=>act('sign'),true):
     h(React.Fragment,null,
       h('div',null,account.username,' ',button(t('Clear local session','Notīrīt vietējo sesiju'),()=>act('clear'))),
       h('label',{htmlFor:'task'},t('1. Choose a review','1. Izvēlieties pārbaudi')),
       h(Select,{id:'task',disabled:busy,value:task,onChange:e=>{clear();choose(e.target.value)}},
         ...choices.map(([id,en,la])=>h('option',{key:id,value:id},t(en,la)))),
       h('label',{htmlFor:'source'},t('2. Paste text, one fact per line','2. Ielīmējiet tekstu, katru faktu savā rindā')),
       h(Textarea,{id:'source',disabled:busy,rows:9,maxLength:4000,spellCheck:false,autoComplete:'off',value:source,onChange:e=>{reset();edit(e.target.value)}}),
       h('div',null,source.length+' / 4000'),
       button(t('Review text','Pārbaudīt tekstu'),()=>act('review'),true,!source.trim()),
       button(t('Clear text and findings','Dzēst tekstu un rezultātus'),clear)),
     h('div',{'aria-live':'polite'},busy?t('Working…','Apstrādā…'):status?msg:items?
       t('Suggested matches','Iespējamās atbilstības')+' · '+items.length:''),
     ...(items||[]).map(({line,label,evidence},i)=>h('section',{key:i},
       h('strong',null,t('Line ','Rinda ')+line+' · '+t(label,translations[labels.indexOf(label)]||label)),
       h('p',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}},evidence)))
    )))
}

async function start(){
 const r=await fetch('/config.json',{cache:'no-store',redirect:'error'})
 if(!r.ok||location.protocol!=='https:')throw Error()
 const {tenantId,clientId,apiId}=await r.json()
 if(![tenantId,clientId,apiId].every(v=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)))throw Error()
 scopes=['api://'+apiId+'/MI.Run']
 auth=new PublicClientApplication({auth:{clientId,authority:'https://login.microsoftonline.com/'+tenantId,
   redirectUri:location.origin+'/redirect.html'},cache:{cacheLocation:'memoryStorage'}})
 await auth.initialize()
 createRoot(document.getElementById('root')).render(h(App))
}
start().catch(()=>{document.getElementById('root').textContent='Contact IT · Sazinieties ar IT'})
