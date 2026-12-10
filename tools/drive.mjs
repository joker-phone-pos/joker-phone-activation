/* CDP driver: walks the five screens at phone width and screenshots each one. */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';

const PORT = 9333;
const URL_APP = 'http://127.0.0.1:8787/';
const SHOTS = '/downloads/activation/shots';
mkdirSync(SHOTS, { recursive: true });
rmSync('/tmp/cdpprof', { recursive: true, force: true });

const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=' + PORT, '--user-data-dir=/tmp/cdpprof',
  '--window-size=440,900', URL_APP,
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeErr = '';
chrome.stderr.on('data', (d) => { chromeErr += d.toString(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const j = await r.json();
      const page = j.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch (e) { }
    await wait(250);
  }
  throw new Error('chrome did not start: ' + chromeErr.slice(-800));
}

const page = await targets();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push('ERR ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
};
function cmd(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res) => pending.set(mid, res));
}
async function ev(expr) {
  const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}
async function quiet() {
  for (let i = 0; i < 40; i++) {
    if (await ev(`document.querySelector('#toast').hidden`)) return;
    await wait(120);
  }
}
async function shot(name) {
  await quiet();
  const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
  writeFileSync(SHOTS + '/' + name, Buffer.from(r.result.data, 'base64'));
  console.log('shot ' + name);
}

const R = [];
const ok = (n, c, x) => { R.push((c ? 'PASS' : 'FAIL') + ' | ' + n + (x ? ' | ' + x : '')); };

await cmd('Runtime.enable');
await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
await cmd('Page.navigate', { url: URL_APP });
await wait(1200);

/* ---------- 1. login ---------- */
await shot('01-login.png');
ok('login screen visible', await ev(`!document.querySelector('#scr-login').hidden`));
ok('nav hidden on login', await ev(`document.querySelector('#nav').hidden`));

/* wrong password */
await ev(`document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value='wrongpass';document.querySelector('#login-go').click();1`);
await wait(900);
ok('wrong password shows Arabic error', await ev(`document.querySelector('#login-err').textContent.includes('غلط')`), await ev(`document.querySelector('#login-err').textContent`));
await shot('01b-login-error.png');

/* non-owner account is refused */
await ev(`document.querySelector('#login-u').value='notowner';document.querySelector('#login-p').value='secret1';document.querySelector('#login-go').click();1`);
await wait(900);
ok('non-owner refused, owner-only line', await ev(`document.querySelector('#login-err').textContent.includes('للمالك بس')`), await ev(`document.querySelector('#login-err').textContent`));

/* ---------- 2. accounts ---------- */
await ev(`document.querySelector('#login-u').value='eljoker';document.querySelector('#login-p').value='secret1';document.querySelector('#login-go').click();1`);
await wait(1600);
ok('accounts screen shown', await ev(`!document.querySelector('#scr-accounts').hidden`));
ok('all 22 accounts loaded (paging)', await ev(`document.querySelectorAll('#acc-body .acc').length`) === 22, 'rows=' + await ev(`document.querySelectorAll('#acc-body .acc').length`));
ok('kpi shows 22', await ev(`document.querySelector('#acc-body .kpi b').textContent`) === '22');
ok('requests badge present', await ev(`!document.querySelector('#nav-badge').hidden`), 'badge=' + await ev(`document.querySelector('#nav-badge').textContent`));
await shot('02-accounts.png');

/* search */
await ev(`(function(){var q=document.querySelector('#q');q.value='النور';q.dispatchEvent(new Event('input'));return 1})()`);
await wait(400);
ok('search filters to 1', await ev(`document.querySelectorAll('#acc-body .acc').length`) === 1);
await shot('02b-search.png');
await ev(`(function(){var q=document.querySelector('#q');q.value='';q.dispatchEvent(new Event('input'));return 1})()`);
await wait(300);

/* filter chip */
await ev(`document.querySelector('[data-act="filter"][data-f="decide"]').click();1`);
await wait(300);
const decideRows = await ev(`document.querySelectorAll('#acc-body .acc').length`);
ok('filter "needs decision" matches count', decideRows === (await ev(`Number(document.querySelectorAll('#acc-body .kpi b')[1].textContent)`)), 'rows=' + decideRows);
await shot('02c-filter.png');
await ev(`document.querySelector('[data-act="filter"][data-f="all"]').click();1`);
await wait(250);

/* ---------- 3. requests ---------- */
await ev(`document.querySelector('#nav-requests').click();1`);
await wait(500);
await shot('03-requests.png');
ok('requests lists pending accounts', (await ev(`document.querySelectorAll('#req-body .acc').length`)) >= 2);
ok('approve button on request row', await ev(`!!document.querySelector('#req-body [data-act="activate"]')`));

/* approve from the requests screen */
const before = await ev(`document.querySelectorAll('#req-body .acc').length`);
await ev(`document.querySelector('#req-body [data-act="activate"]').click();1`);
await wait(400);
await shot('03b-request-confirm.png');
ok('confirm dialog shown', await ev(`!document.querySelector('#mask').hidden`));
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1400);
const after = await ev(`document.querySelectorAll('#req-body .acc').length`);
ok('approving removes the row', after === before - 1, before + ' -> ' + after);

/* ---------- 4. account detail ---------- */
await ev(`document.querySelector('#nav-accounts').click();1`);
await wait(400);
await ev(`document.querySelector('#acc-body .acc').click();1`);
await wait(600);
await shot('04-account.png');
ok('detail shows devices', (await ev(`document.querySelectorAll('#scr-account .dev').length`)) >= 1);
ok('detail shows date+time on last contact', await ev(`document.querySelector('#scr-account').textContent.includes('آخر اتصال')`));
ok('detail shows date-only note for device', await ev(`document.querySelector('#scr-account').textContent.includes('تاريخ بس')`));

/* add device on the pending account */
const extraBefore = await ev(`document.querySelector('#scr-account').textContent.match(/أجهزة مدفوعة[\\s\\S]{0,40}/)[0]`);
await ev(`document.querySelector('[data-act="dev-add"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1300);
const extraAfter = await ev(`document.querySelector('#scr-account').textContent.match(/أجهزة مدفوعة[\\s\\S]{0,40}/)[0]`);
ok('add device raises paid devices', extraBefore !== extraAfter, extraBefore + ' -> ' + extraAfter);

/* activate from the detail screen */
ok('pending account offers activate', await ev(`!!document.querySelector('[data-act="activate"]')`));
await ev(`document.querySelector('[data-act="activate"]').click();1`);
await wait(300);
await shot('04b-account-confirm.png');
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1400);
ok('activate makes it active', await ev(`document.querySelector('#scr-account').textContent.includes('مفعّل')`));
const expBefore = await ev(`document.querySelector('#scr-account').textContent.match(/نهاية الاشتراك[\\s\\S]{0,40}/)[0]`);
ok('activation sets a date and time', !/—/.test(expBefore), expBefore.replace(/\s+/g,' '));
await shot('04c-account-active.png');

/* renew */
await ev(`document.querySelector('[data-act="renew"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1400);
const expAfter = await ev(`document.querySelector('#scr-account').textContent.match(/نهاية الاشتراك[\\s\\S]{0,40}/)[0]`);
ok('renew moves expiry forward', expBefore !== expAfter, expBefore.replace(/\s+/g,' ') + ' -> ' + expAfter.replace(/\s+/g,' '));

/* release a device */
const devBefore = await ev(`document.querySelectorAll('#scr-account .dev').length`);
await ev(`document.querySelector('[data-act="release"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1400);
const devAfter = await ev(`document.querySelectorAll('#scr-account .dev').length`);
ok('release removes one device', devAfter === devBefore - 1, devBefore + ' -> ' + devAfter);

/* block then unblock */
await ev(`document.querySelector('[data-act="block"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1400);
ok('blocked state shown', await ev(`document.querySelector('#scr-account').textContent.includes('موقوف')`));
await shot('04d-account-blocked.png');
await ev(`document.querySelector('[data-act="unblock"]').click();1`);
await wait(1400);
ok('unblock clears state', await ev(`!document.querySelector('[data-act="unblock"]')`));

/* ---------- 5. settings ---------- */
await ev(`document.querySelector('#nav-settings').click();1`);
await wait(500);
await shot('05-settings.png');
ok('settings shows owner uid', await ev(`document.querySelector('#set-body').textContent.includes('rtn8S0mqujQia4nYvtSHCLxEJGE2')`));

/* dark mode */
await ev(`document.querySelector('[data-act="theme"]').click();1`);
await wait(400);
await shot('05b-settings-dark.png');
ok('dark theme applied', await ev(`document.documentElement.getAttribute('data-theme')`) === 'dark');
await ev(`document.querySelector('[data-act="theme"]').click();1`);
await wait(300);

/* delete flow (two confirms) on a filler account */
await ev(`document.querySelector('#nav-accounts').click();1`);
await wait(400);
await ev(`(function(){const rows=[...document.querySelectorAll('#acc-body .acc')];const r=rows.find(x=>x.textContent.includes('محل تجريبي 1'));r.click();})()`);
await wait(500);
await ev(`document.querySelector('[data-act="delete"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(400);
const secondAsk = await ev(`!document.querySelector('#mask').hidden`);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(1500);
ok('delete needs two confirms and removes account', secondAsk && (await ev(`document.querySelectorAll('#acc-body .acc').length`)) === 21, 'rows=' + await ev(`document.querySelectorAll('#acc-body .acc').length`));

/* sign out */
await ev(`document.querySelector('#nav-settings').click();1`);
await wait(400);
await ev(`document.querySelector('[data-act="signout"]').click();1`);
await wait(300);
await ev(`document.querySelector('#ask-ok').click();1`);
await wait(600);
ok('sign out returns to login', await ev(`!document.querySelector('#scr-login').hidden`));
await shot('06-signed-out.png');

ok('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' ;; '));

console.log('\n' + R.join('\n'));
console.log('\n' + R.filter((x) => x.startsWith('PASS')).length + ' pass, ' + R.filter((x) => x.startsWith('FAIL')).length + ' fail');
ws.close();
chrome.kill('SIGKILL');
process.exit(0);
