import {broadcastResponseToMainFrame} from '@azure/msal-browser/redirect-bridge'
broadcastResponseToMainFrame().catch(()=>{
 document.getElementById('root').textContent='Sign-in failed · Neizdevās pieteikties'
})
