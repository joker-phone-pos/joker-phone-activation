import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const APP = '/downloads/activation/dist/index.html';
const OWNER = 'rtn8S0mqujQia4nYvtSHCLxEJGE2';
const OTHER = '1A2rDlgwXYGBr1AigWGlmyeWB3';
const PREFIX = 'projects/joker-phone/databases/(default)/documents';

const iso = (s) => ({ timestampValue: new Date(s).toISOString() });
const strv = (s) => ({ stringValue: s });
const boolv = (b) => ({ booleanValue: !!b });
const intv = (n) => ({ integerValue: String(n) });
const arrv = (a) => ({ arrayValue: { values: a.map((x) => ({ stringValue: x })) } });

function seed() {
  const now = Date.now();
  const d = (days) => new Date(now + days * 864e5).toISOString();
  const list = [
    { uid: OWNER, shopName: 'الجوكر فون', username: 'eljoker', status: 'active', devices: ['d7f2a91c|أندرويد|2026-12-08|412×915', 'd3b8e01a|ويندوز|2026-11-30|1920×1080'], unlimited: true, extraDevices: 0, createdAt: '2025-11-20T09:12:00Z', trialEndsAt: '2025-11-27T09:12:00Z', expiresAt: '2027-11-20T09:12:00Z', activatedAt: '2025-11-20T09:40:00Z', lastSeen: d(-0.05) },
    { uid: 'u_nour001', shopName: 'محل النور', username: 'nour123', status: 'active', devices: ['d91c02fe|أندرويد|2026-10-02|412×915', 'd2a7bc33|ويندوز|2026-10-02|1366×768'], unlimited: false, extraDevices: 1, createdAt: '2026-10-01T18:20:00Z', trialEndsAt: '2026-10-08T18:20:00Z', expiresAt: d(6), activatedAt: '2026-10-02T11:05:00Z', lastSeen: d(-0.2) },
    { uid: 'u_elsalam', shopName: 'موبايلات السلام', username: 'elsalam', status: 'pending', devices: ['d55aa190|أندرويد|2026-12-05|393×851'], unlimited: false, extraDevices: 0, createdAt: '2026-12-05T13:44:00Z', trialEndsAt: d(2.4), expiresAt: null, activatedAt: null, lastSeen: d(-1.1) },
    { uid: 'u_future1', shopName: 'تليفونات المستقبل', username: 'future1', status: 'pending', devices: ['d0c1b2a3|أندرويد|2026-11-29|360×800'], unlimited: false, extraDevices: 0, createdAt: '2026-11-29T10:02:00Z', trialEndsAt: d(-4), expiresAt: null, activatedAt: null, lastSeen: d(-4.2) },
    { uid: 'u_souq', shopName: 'سوق الموبايل', username: 'souq', status: 'active', devices: ['dab77e10|أندرويد|2026-09-14|412×915'], unlimited: false, extraDevices: 0, createdAt: '2026-09-14T08:30:00Z', trialEndsAt: '2026-09-21T08:30:00Z', expiresAt: d(-3), activatedAt: '2026-09-15T09:00:00Z', lastSeen: d(-9) },
    { uid: 'u_amana', shopName: 'محل الأمانة', username: 'amana', status: 'blocked', devices: ['d1e2f3a4|ويندوز|2026-08-11|1440×900'], unlimited: false, extraDevices: 0, createdAt: '2026-08-11T12:00:00Z', trialEndsAt: '2026-08-18T12:00:00Z', expiresAt: d(120), activatedAt: '2026-08-12T10:00:00Z', lastSeen: d(-30) },
    { uid: 'u_smart9', shopName: 'سمارت فون', username: 'smart9', status: 'active', devices: ['d8888aaa|أندرويد|2026-07-03|412×915', 'd9999bbb|أندرويد|2026-07-19|360×800', 'd7777ccc|ويندوز|2026-07-20|1600×900'], unlimited: false, extraDevices: 2, createdAt: '2026-07-01T15:00:00Z', trialEndsAt: '2026-07-08T15:00:00Z', expiresAt: d(19), activatedAt: '2026-07-02T09:10:00Z', lastSeen: d(-2.4) },
    { uid: 'u_masry', shopName: 'محمود المصري', username: '201001234567', status: 'active', devices: ['d1234abc|أندرويد|2026-06-11|393×851'], unlimited: false, extraDevices: 0, createdAt: '2026-06-11T19:22:00Z', trialEndsAt: '2026-06-18T19:22:00Z', expiresAt: d(40), activatedAt: '2026-06-12T12:00:00Z', lastSeen: d(-0.5) },
  ];
  // extra filler for paging / scroll
  for (let i = 1; i <= 14; i++) {
    list.push({
      uid: 'u_fill' + i, shopName: 'محل تجريبي ' + i, username: 'shop' + i, status: i % 3 === 0 ? 'pending' : 'trial',
      devices: ['dfill' + i + '|أندرويد|2026-11-' + String(10 + i).padStart(2, '0') + '|412×915'],
      unlimited: false, extraDevices: 0, createdAt: new Date(now - (i + 3) * 864e5).toISOString(),
      trialEndsAt: new Date(now + (i % 5 === 0 ? -1 : 5) * 864e5).toISOString(),
      expiresAt: null, activatedAt: null, lastSeen: new Date(now - i * 3600e3).toISOString(),
    });
  }
  const pdAt = new Date(now - 4 * 60000).toISOString();
  const pdAt2 = new Date(now - 40 * 60000).toISOString();
  const codeExp = new Date(now + 7 * 60000).toISOString();
  list.find((x) => x.uid === 'u_elsalam').pendingDevices = {
    d77ab1c2: { platform: 'أندرويد', screen: '393×851', at: pdAt, code: null },
  };
  list.find((x) => x.uid === 'u_smart9').pendingDevices = {
    d55ee9a1: { platform: 'ويندوز', screen: '1920×1080', at: pdAt2, code: { salt: 'c2FsdA==', hash: 'aGFzaA==', iter: 120000, at: pdAt2, exp: codeExp } },
  };
  list.find((x) => x.uid === 'u_masry').pendingDevices = {
    d11aa22b: { platform: 'متصفح', screen: '1280×720', at: pdAt, code: null },
  };
  list.forEach((x) => { x._ut = new Date(now - 3600e3).toISOString(); });
  return list;
}

const shops = seed();
if (process.env.MOCK_EMPTY === '1') shops.length = 0;

function toDoc(s) {
  const f = {
    shopName: strv(s.shopName || ''), username: strv(s.username || ''), status: strv(s.status || 'pending'),
    devices: arrv(s.devices || []), unlimited: boolv(s.unlimited), extraDevices: intv(s.extraDevices || 0),
    createdAt: iso(s.createdAt), trialEndsAt: iso(s.trialEndsAt || s.createdAt), lastSeen: strv(s.lastSeen || ''),
  };
  if (s.expiresAt) f.expiresAt = iso(s.expiresAt);
  if (s.activatedAt) f.activatedAt = iso(s.activatedAt);
  if (s.release) f.release = strv(s.release);
  const pd = {};
  for (const k in (s.pendingDevices || {})) {
    const d = s.pendingDevices[k];
    const df = { platform: strv(d.platform || ''), screen: strv(d.screen || ''), at: strv(d.at || '') };
    df.code = d.code
      ? { mapValue: { fields: { salt: strv(d.code.salt), hash: strv(d.code.hash), iter: intv(d.code.iter), at: strv(d.code.at), exp: strv(d.code.exp) } } }
      : { nullValue: null };
    pd[k] = { mapValue: { fields: df } };
  }
  f.pendingDevices = { mapValue: { fields: pd } };
  return { name: PREFIX + '/shops/' + s.uid, fields: f, updateTime: s._ut };
}

function readBody(req) {
  return new Promise((res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => res(b));
  });
}

const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1:8787');
  const p = u.pathname;
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const body = req.method === 'GET' || req.method === 'DELETE' ? '' : await readBody(req);

  if (p === '/' || p === '/index.html') {
    const init = '<script>window.__FB_AUTH="http://127.0.0.1:8787/auth/";window.__FB_TOKEN="http://127.0.0.1:8787/token";window.__FB_DOCS="http://127.0.0.1:8787/docs";</script>';
    const html = readFileSync(APP, 'utf8').replace('<head>', '<head>' + init);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  // ---- auth ----
  if (p.startsWith('/auth/accounts:signInWithPassword')) {
    let j = {};
    try { j = JSON.parse(body); } catch (e) { }
    const email = String(j.email || '');
    if (String(j.password || '') !== 'secret1') return send(400, { error: { message: 'INVALID_LOGIN_CREDENTIALS' } });
    const isOwner = email === 'eljoker@joker-phone.app';
    if (email === 'notowner@joker-phone.app') {
      return send(200, { localId: OTHER, idToken: 'tok-other', refreshToken: 'ref-other', expiresIn: '3600', email });
    }
    if (!isOwner) return send(400, { error: { message: 'EMAIL_NOT_FOUND' } });
    return send(200, { localId: OWNER, idToken: 'tok-owner', refreshToken: 'ref-owner', expiresIn: '3600', email });
  }
  if (p.startsWith('/token')) {
    return send(200, { id_token: 'tok-owner-2', refresh_token: 'ref-owner', expires_in: '3600', user_id: OWNER });
  }

  if (p === '/__state') return send(200, { shops });

  // ---- firestore ----
  if (p.startsWith('/docs/shops')) {
    const auth = String(req.headers.authorization || '');
    if (auth !== 'Bearer tok-owner' && auth !== 'Bearer tok-owner-2') {
      return send(403, { error: { message: 'Missing or insufficient permissions.' } });
    }
    const rest = p.slice('/docs/shops'.length);
    if (req.method === 'GET' && rest === '') {
      const pageSize = Math.min(Number(u.searchParams.get('pageSize') || 300), 10);
      const start = Number(u.searchParams.get('pageToken') || 0);
      const slice = shops.slice(start, start + pageSize);
      const out = { documents: slice.map(toDoc) };
      if (start + pageSize < shops.length) out.nextPageToken = String(start + pageSize);
      return send(200, out);
    }
    const id = decodeURIComponent(rest.replace(/^\//, ''));
    const s = shops.find((x) => x.uid === id);
    if (!s) return send(404, { error: { message: 'NOT_FOUND' } });
    if (req.method === 'GET') return send(200, toDoc(s));
    if (req.method === 'DELETE') {
      shops.splice(shops.indexOf(s), 1);
      return send(200, {});
    }
    if (req.method === 'PATCH') {
      let j = {};
      try { j = JSON.parse(body); } catch (e) { }
      const f = j.fields || {};
      const mask = u.searchParams.getAll('updateMask.fieldPaths');
      const keys = mask.length ? mask : Object.keys(f);
      for (const k of keys) {
        const v = f[k] || {};
        if (k === 'status') s.status = v.stringValue;
        else if (k === 'shopName') s.shopName = v.stringValue;
        else if (k === 'username') s.username = v.stringValue;
        else if (k === 'unlimited') s.unlimited = !!v.booleanValue;
        else if (k === 'extraDevices') s.extraDevices = Number(v.integerValue || 0);
        else if (k === 'devices') s.devices = ((v.arrayValue || {}).values || []).map((x) => x.stringValue);
        else if (k === 'expiresAt') s.expiresAt = v.timestampValue;
        else if (k === 'activatedAt') s.activatedAt = v.timestampValue;
        else if (k === 'trialEndsAt') s.trialEndsAt = v.timestampValue;
        else if (k === 'lastSeen') s.lastSeen = v.stringValue;
        else throw new Error('mock: unhandled field ' + k);
      }
      return send(200, toDoc(s));
    }
  }

  if (p === '/docs:commit') {
    const auth = String(req.headers.authorization || '');
    if (auth !== 'Bearer tok-owner' && auth !== 'Bearer tok-owner-2') {
      return send(403, { error: { message: 'Missing or insufficient permissions.' } });
    }
    let j = {};
    try { j = JSON.parse(body); } catch (e) { }
    const w = (j.writes || [])[0] || {};
    const name = (w.update || {}).name || '';
    const id = name.split('/shops/')[1];
    const s = shops.find((x) => x.uid === id);
    if (!s) return send(404, { error: { message: 'NOT_FOUND' } });
    if (w.currentDocument && w.currentDocument.updateTime && w.currentDocument.updateTime !== s._ut) {
      return send(400, { error: { status: 'FAILED_PRECONDITION', message: 'the stored version does not match the required base version' } });
    }
    const f = (w.update || {}).fields || {};
    const keys = ((w.updateMask || {}).fieldPaths) || Object.keys(f);
    for (const k of keys) {
      const v = f[k] || {};
      if (k === 'devices') s.devices = ((v.arrayValue || {}).values || []).map((x) => x.stringValue);
      else if (k === 'release') s.release = v.stringValue;
      else if (k === 'pendingDevices') {
        const out = {};
        const mf = ((v.mapValue || {}).fields) || {};
        for (const did in mf) {
          const df = ((mf[did].mapValue || {}).fields) || {};
          const cf = ((df.code || {}).mapValue || {}).fields;
          out[did] = {
            platform: (df.platform || {}).stringValue || '',
            screen: (df.screen || {}).stringValue || '',
            at: (df.at || {}).stringValue || '',
            code: cf ? { salt: cf.salt.stringValue, hash: cf.hash.stringValue, iter: Number(cf.iter.integerValue), at: cf.at.stringValue, exp: cf.exp.stringValue } : null,
          };
        }
        s.pendingDevices = out;
      } else if (k === 'status') s.status = v.stringValue;
      else if (k === 'expiresAt') s.expiresAt = v.timestampValue;
      else if (k === 'activatedAt') s.activatedAt = v.timestampValue;
      else throw new Error('mock commit: unhandled field ' + k);
    }
    s._ut = new Date().toISOString();
    return send(200, { writeResults: [{}] });
  }

  send(404, { error: { message: 'no route ' + p } });
});

server.listen(8787, '127.0.0.1', () => console.log('mock firebase on http://127.0.0.1:8787'));
