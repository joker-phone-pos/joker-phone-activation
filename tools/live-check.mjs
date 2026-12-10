/* live check: the built app, no mock, real Firebase project (read-only) */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const HTML = readFileSync('/downloads/activation/dist/index.html');
const srv = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(HTML);
});
await new Promise((r) => srv.listen(8788, '127.0.0.1', r));

const PORT = 9337;
const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=' + PORT, '--user-data-dir=/tmp/cdpprof5',
  '--window-size=440,900', 'http://127.0.0.1:8788/',
], { stdio: ['ignore', 'ignore', 'ignore'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let page = null;
for (let i = 0; i < 60 && !page; i++) {
  try { const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); page = j.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); } catch (e) { }
  if (!page) await wait(250);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
  if (m.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (m.params.exceptionDetails.exception?.description || '').slice(0, 200));
};
const cmd = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r) => pend.set(i, r)); };
const ev = async (x) => (await cmd('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;

await cmd('Runtime.enable');
await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await wait(1000);
const PW = process.env.PW || '';
await ev(`(function(){document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value=${JSON.stringify(PW)};document.querySelector('#login-go').click();return 1})()`);
await wait(4000);
console.log('login error shown:', await ev(`document.querySelector('#login-err').hidden ? 'no' : document.querySelector('#login-err').textContent`));
console.log('accounts visible:', await ev(`!document.querySelector('#scr-accounts').hidden`));
console.log('rows:', await ev(`document.querySelectorAll('#acc-body .acc').length`));
console.log('banner:', await ev(`(function(){var b=document.querySelector('#acc-body .banner');return b?b.innerText.replace(/\\n/g,' '):'none'})()`));
console.log('first row:', await ev(`(function(){var r=document.querySelector('#acc-body .acc');return r?r.innerText.replace(/\\n/g,' | '):'none'})()`));
console.log('kpis:', await ev(`(function(){var k=[...document.querySelectorAll('#acc-body .kpi')];return k.map(x=>x.innerText.replace(/\\n/g,' ')).join(' ; ')})()`));
console.log('console errors:', errs.length ? errs.join(' ;; ') : 'none');
for (let i = 0; i < 40; i++) { if (await ev(`document.querySelector('#toast').hidden`)) break; await wait(120); }
const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
const { writeFileSync } = await import('node:fs');
writeFileSync('/downloads/activation/shots/08-live.png', Buffer.from(r.result.data, 'base64'));
ws.close(); chrome.kill('SIGKILL'); srv.close(); process.exit(0);
