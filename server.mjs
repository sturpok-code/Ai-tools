import {ManagedIdentityCredential} from '@azure/identity'
import {createRemoteJWKSet,jwtVerify} from 'jose'
import {createServer} from 'node:http'
import {buildHandler} from './handler.mjs'

const handle=buildHandler({ManagedIdentityCredential,createRemoteJWKSet,jwtVerify,fetch})
// Bind only behind a same-host authenticated HTTPS gateway.
createServer({requestTimeout:15000,headersTimeout:10000},handle).listen(8080,'127.0.0.1')
