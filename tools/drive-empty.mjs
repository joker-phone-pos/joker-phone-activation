/* empty-state check: no shop documents on the server */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 9336, URL_APP = 'http://127.0.0.1:8787/';
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--remote-debugging-port='+PORT,'--user-data-dir=/tmp/cdpprof4','--window-size=440,900',URL_APP], { stdio: ['ignore','ignore','ignore'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let page = null;
for (let i = 0; i < 60 && !page; i++) { try { const j = await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); page = j.find(t=>t.type==='page'&&t.webSocketDebuggerUrl); } catch(e){} if(!page) await wait(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res)=>{ws.onopen=res;});
let id=0; const pend=new Map();
ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const cmd=(method,params={})=>{const i=++id; ws.send(JSON.stringify({id:i,method,params})); return new Promise(r=>pend.set(i,r));};
const ev=async(x)=>(await cmd('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true})).result?.result?.value;
await cmd('Runtime.enable'); await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await wait(900);
await ev(`(function(){document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value='secret1';document.querySelector('#login-go').click();return 1})()`);
await wait(2500);
for (let i=0;i<40;i++){ if(await ev(`document.querySelector('#toast').hidden`)) break; await wait(120); }
const r = await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:390,height:844,scale:1}});
writeFileSync('/downloads/activation/shots/07-empty.png', Buffer.from(r.result.data,'base64'));
console.log('empty rows', await ev(`document.querySelectorAll('#acc-body .acc').length`));
console.log('empty text', await ev(`document.querySelector('#acc-body .empty') ? document.querySelector('#acc-body .empty').innerText.replace(/\\n/g,' | ') : 'NO EMPTY BLOCK'`));
console.log('refresh btn', await ev(`!!document.querySelector('#acc-body .empty [data-act="refresh"]')`));
ws.close(); chrome.kill('SIGKILL'); process.exit(0);
