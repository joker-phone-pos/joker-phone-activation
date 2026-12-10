/* Pending-device screen tests: mock server + real app build. */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PORT = 9341;
const URL_APP = 'http://127.0.0.1:8787/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } };

const mock = spawn('node', ['/downloads/activation/tools/mockfb.mjs'], { stdio: ['ignore', 'pipe', 'pipe'] });
await wait(700);
const state = async () => (await (await fetch('http://127.0.0.1:8787/__state')).json()).shops;
const shopOf = async (uid) => (await state()).find((s) => s.uid === uid);

const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--user-data-dir=/tmp/cdppd', '--window-size=440,900', URL_APP], { stdio: ['ignore', 'ignore', 'ignore'] });
let page = null;
for (let i = 0; i < 60 && !page; i++) { try { const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); page = j.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); } catch (e) { } if (!page) await wait(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('ERR ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
};
const cmd = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r) => pend.set(i, r)); };
const ev = async (x) => (await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async (name) => { const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } }); writeFileSync('/downloads/activation/shots/' + name, Buffer.from(r.result.data, 'base64')); };
const quiet = async () => { for (let i = 0; i < 40; i++) { if (await ev(`document.querySelector('#toast').hidden`)) return; await wait(120); } };

await cmd('Runtime.enable'); await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await wait(900);
await ev(`(function(){document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value='secret1';document.querySelector('#login-go').click();return 1})()`);
await wait(2500); await quiet();

console.log('requests screen');
await ev(`document.querySelector('#nav-requests').click();1`);
await wait(700);
const rows = await ev(`document.querySelectorAll('#req-body .card.pd').length`);
ok('three waiting devices listed', rows === 3, 'got ' + rows);
const badge = await ev(`document.querySelector('#nav-badge').hidden ? '' : document.querySelector('#nav-badge').textContent`);
ok('nav badge counts waiting devices', Number(badge) >= 3, 'badge=' + badge);
const hasCodeChip = await ev(`/كود صالح/.test(document.querySelector('#req-body').innerText)`);
ok('existing valid code shows as a chip', hasCodeChip);
const platTxt = await ev(`document.querySelector('#req-body').innerText`);
ok('windows device shows platform + screen', /ويندوز/.test(platTxt) && /1920×1080/.test(platTxt));
await shot('pd-1-requests.png');

console.log('approve without code');
await ev(`document.querySelector('[data-act="pd-approve"][data-dev="d77ab1c2"]').click();1`);
await wait(500);
ok('confirm sheet appears', await ev(`!document.querySelector('#mask').hidden`));
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1800); await quiet();
let s1 = await shopOf('u_elsalam');
ok('pending key removed', !(s1.pendingDevices || {}).d77ab1c2, JSON.stringify(s1.pendingDevices));
const added = (s1.devices || []).find((e) => e.startsWith('d77ab1c2|'));
ok('device entry written in the POS format', !!added && /^d77ab1c2\|أندرويد\|\d{4}-\d{2}-\d{2}\|393×851$/.test(added), added);

console.log('generate code');
await ev(`document.querySelector('#nav-requests').click();1`); await wait(500);
await ev(`document.querySelector('[data-act="pd-code"][data-dev="d11aa22b"]').click();1`);
await wait(2500);
ok('code sheet is open', await ev(`!document.querySelector('#codemask').hidden`));
const digits = await ev(`document.querySelector('#code-digits').textContent.replace(/\\s/g,'')`);
ok('six digits shown', /^\d{6}$/.test(digits), digits);
const s2 = await shopOf('u_masry');
const code = ((s2.pendingDevices || {}).d11aa22b || {}).code || {};
ok('salt + hash stored', !!code.salt && !!code.hash, JSON.stringify(code).slice(0, 90));
ok('iter is 120000', Number(code.iter) === 120000, String(code.iter));
const mins = (new Date(code.exp) - new Date(code.at)) / 60000;
ok('code lives 10 minutes', Math.round(mins) === 10, String(mins));
ok('plain digits never stored', JSON.stringify(s2).indexOf(digits) < 0);
ok('countdown text present', /باقي/.test(await ev(`document.querySelector('#code-exp').textContent`)));
await shot('pd-2-code.png');
await ev(`document.querySelector('[data-act="code-close"]').click();1`);
await wait(300);
ok('code sheet closes', await ev(`document.querySelector('#codemask').hidden`));

console.log('reject');
await ev(`document.querySelector('#nav-requests').click();1`); await wait(500);
const before = Object.keys((await shopOf('u_smart9')).pendingDevices || {}).length;
await ev(`document.querySelector('[data-act="pd-reject"][data-dev="d55ee9a1"]').click();1`);
await wait(400);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1800); await quiet();
const s3 = await shopOf('u_smart9');
ok('reject removes the pending key only', Object.keys(s3.pendingDevices || {}).length === before - 1 && (s3.devices || []).length === 3, JSON.stringify(s3.pendingDevices));
ok('reject leaves devices untouched', (s3.devices || []).length === 3);

console.log('account detail shows its waiting devices');
await ev(`document.querySelector('#nav-accounts').click();1`); await wait(600);
await ev(`(function(){var r=[...document.querySelectorAll('#acc-body .acc')].find(x=>x.textContent.includes('201001234567'));if(r)r.click();return !!r})()`);
await wait(700);
ok('account page lists the waiting device', /مستني موافقتك/.test(await ev(`document.querySelector('#scr-account').innerText`)));
await shot('pd-3-account.png');

console.log('console errors:', errs.length ? errs.join(' ;; ') : 'none');
ok('no console errors', errs.length === 0, errs.join(' ;; '));
console.log(`\n${pass} passed, ${fail} failed`);
ws.close(); chrome.kill('SIGKILL'); mock.kill('SIGKILL');
process.exit(fail ? 1 : 0);
