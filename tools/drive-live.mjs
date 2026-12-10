/* live screenshots only: real project, read-only navigation, no actions clicked */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';

const HTML = readFileSync('/downloads/activation/dist/index.html');
const srv = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(HTML); });
await new Promise((r) => srv.listen(8789, '127.0.0.1', r));

rmSync('/tmp/cdpprof6', { recursive: true, force: true });
const PORT = 9338;
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--remote-debugging-port='+PORT,'--user-data-dir=/tmp/cdpprof6','--window-size=440,900','http://127.0.0.1:8789/'], { stdio: ['ignore','ignore','ignore'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let page = null;
for (let i = 0; i < 60 && !page; i++) { try { const j = await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); page = j.find(t=>t.type==='page'&&t.webSocketDebuggerUrl); } catch(e){} if(!page) await wait(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res)=>{ws.onopen=res;});
let id=0; const pend=new Map(); const errs=[];
ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);return;}
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error') errs.push(m.params.args.map(a=>a.value??a.description??'').join(' ').slice(0,160));};
const cmd=(method,params={})=>{const i=++id; ws.send(JSON.stringify({id:i,method,params})); return new Promise(r=>pend.set(i,r));};
const ev=async(x)=>(await cmd('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true})).result?.result?.value;
async function quiet(){ for(let i=0;i<40;i++){ if(await ev(`document.querySelector('#toast').hidden`)) return; await wait(120);} }
async function shot(name){ await quiet(); const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:390,height:844,scale:1}}); writeFileSync('/downloads/activation/shots/'+name, Buffer.from(r.result.data,'base64')); console.log('shot',name); }

await cmd('Runtime.enable'); await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await wait(1000);
await shot('live-1-login.png');
const PW = process.env.PW || '';
await ev(`(function(){document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value=${JSON.stringify(PW)};document.querySelector('#login-go').click();return 1})()`);
await wait(4000);
await shot('live-2-accounts.png');
console.log('rows', await ev(`document.querySelectorAll('#acc-body .acc').length`));
await ev(`document.querySelector('#nav-requests').click();1`);
await wait(700); await shot('live-3-requests.png');
console.log('requests text', await ev(`document.querySelector('#req-body').innerText.replace(/\\n/g,' | ')`));
await ev(`document.querySelector('#nav-accounts').click();1`);
await wait(600);
await ev(`(function(){var r=[...document.querySelectorAll('#acc-body .acc')].find(x=>x.textContent.includes('@eljoker'));if(r)r.click();return !!r})()`);
await wait(800); await shot('live-4-account.png');
console.log('detail', await ev(`document.querySelector('#scr-account').innerText.replace(/\\n/g,' | ').slice(0,400)`));
await ev(`document.querySelector('#nav-settings').click();1`);
await wait(600); await shot('live-5-settings.png');
console.log('console errors:', errs.length?errs.join(' ;; '):'none');
ws.close(); chrome.kill('SIGKILL'); srv.close(); process.exit(0);
