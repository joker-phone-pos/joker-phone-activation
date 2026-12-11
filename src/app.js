/* ===== الجوكر فون — التفعيل =====
   لوحة المالك: الحسابات، الأجهزة، التراخيص. مفيش أي حاجة تانية.
   نفس مشروع Firebase ونفس حساب المالك اللي برنامج الكاشير بيستخدمه. */
(function () {
  'use strict';

  /* ---------------- config ---------------- */
  var FB = {
    apiKey: 'AIzaSyCL5SRKdS_A-aPnO6bxQPsrJxNxQBjfNEk',
    authDomain: 'joker-phone.firebaseapp.com',
    projectId: 'joker-phone',
    appId: '1:1034173584642:web:96c7ac976d5080e1e35e1b'
  };
  var FB_AUTH = (window.__FB_AUTH || 'https://identitytoolkit.googleapis.com/v1/');
  var FB_TOKEN = (window.__FB_TOKEN || 'https://securetoken.googleapis.com/v1/token');
  var FB_DOCS = (window.__FB_DOCS || ('https://firestore.googleapis.com/v1/projects/' + FB.projectId + '/databases/(default)/documents'));

  var OWNER_UIDS = ['rtn8S0mqujQia4nYvtSHCLxEJGE2'];
  var DEF_DEVICES = 2;      /* جهازين لكل حساب */
  var DEV_PRICE = 200;      /* سعر الجهاز الإضافي في السنة — ج.م */
  var TRIAL_DAYS = 7;
  var WARN_DAYS = 14;
  var VERSION = '1.0.5';

  var TZ = 'Africa/Cairo';
  var SK_SESSION = 'jka.session';
  var SK_CACHE = 'jka.cache';
  var SK_THEME = 'jka.theme';

  /* ---------------- tiny helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function str(f) { return (f && f.stringValue) || ''; }
  function ts(f) { var v = f && f.timestampValue; return v || ''; }
  function nowISO() { return new Date().toISOString(); }

  /* ---------------- dates: تاريخ + وقت بتوقيت القاهرة ---------------- */
  var dtf = null, dfmt = null;
  function fmtDT(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    try {
      if (!dtf) dtf = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit'
      });
      return dtf.format(d);
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function fmtD(ymd) {
    if (!ymd) return '—';
    var d = new Date(String(ymd) + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    try {
      if (!dfmt) dfmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
      return dfmt.format(d);
    } catch (e) { return String(ymd); }
  }
  function daysUntil(iso) {
    if (!iso) return null;
    var t = Date.parse(iso);
    if (isNaN(t)) return null;
    return Math.ceil((t - Date.now()) / 864e5);
  }
  /* 1.0.5: مدد التفعيل — شهر / 3 شهور / 6 شهور / سنة / مدى الحياة */
  var LIFE_ISO = '2099-12-31T23:59:59.000Z';
  function addMonths(iso, m) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var x = new Date(d.getTime());
    var day = x.getDate();
    x.setMonth(x.getMonth() + m);
    if (x.getDate() < day) x.setDate(0);
    return x.toISOString();
  }
  function termFor() {
    var el = $('#years');
    var v = String(el ? el.value : '12');
    if (v === 'life') return { months: 0, life: true, label: 'مدى الحياة' };
    var m = parseInt(v, 10);
    if (!(m > 0)) m = 12;
    var label = m === 1 ? 'شهر' : (m === 3 ? '3 شهور' : (m === 6 ? '6 شهور' : 'سنة'));
    return { months: m, life: false, label: label };
  }
  function isLife(s) {
    try {
      if (!s) return false;
      if (s.lifetime || String(s.lastTerm || '') === 'life') return true;
      var e = s.expiresAt ? Date.parse(s.expiresAt) : 0;
      return !!e && e > Date.parse('2090-01-01T00:00:00Z');
    } catch (e) { return false; }
  }
  function termLabelOf(s) {
    try {
      if (s && s.lifetime) return 'مدى الحياة';
      var t = String((s && s.lastTerm) || '');
      if (t === 'life') return 'مدى الحياة';
      if (t === '1') return 'شهر';
      if (t === '3') return '3 شهور';
      if (t === '6') return '6 شهور';
      if (t === '12') return 'سنة';
      return '';
    } catch (e) { return ''; }
  }
  function addYears(iso, n) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var x = new Date(d.getTime());
    x.setFullYear(x.getFullYear() + n);
    return x.toISOString();
  }

  /* ---------------- storage ---------------- */
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }

  /* ---------------- state ---------------- */
  var S = {
    areqs: [],
    session: lsGet(SK_SESSION) || null,
    shops: [],
    cacheAt: '',
    stale: false,
    err: '',
    view: 'login',
    q: '',
    filter: 'all',
    openId: '',
    busy: false,
    loading: false
  };

  /* ---------------- firebase REST ---------------- */
  function fbErrText(e) {
    var m = String((e && e.message) || e || '');
    if (/EMAIL_NOT_FOUND|INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS|INVALID_EMAIL/i.test(m)) return 'اسم المستخدم أو كلمة السر غلط';
    if (/TOO_MANY_ATTEMPTS/i.test(m)) return 'محاولات كتير — استنى شوية وجرب تاني';
    if (/WEAK_PASSWORD/i.test(m)) return 'كلمة السر قصيرة';
    if (/USER_DISABLED/i.test(m)) return 'الحساب ده متوقف';
    if (/PERMISSION_DENIED|insufficient permissions|403/i.test(m)) return 'السيرفر رفض القراءة — اتأكد إنك داخل بحساب المالك';
    if (/QUOTA|RESOURCE_EXHAUSTED/i.test(m)) return 'الحد المجاني للسيرفر خلص — جرب بعد شوية';
    if (/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND/i.test(m)) return 'الجلسة انتهت — ادخل تاني';
    if (/Failed to fetch|NetworkError|ERR_|load failed|aborted|timeout/i.test(m)) return 'مفيش اتصال بالسيرفر — اتأكد من النت';
    return m || 'حصل خطأ';
  }
  async function fbReq(url, opt) {
    var r, txt;
    try { r = await fetch(url, opt || {}); }
    catch (e) { var ne = new Error('Failed to fetch'); ne.net = true; throw ne; }
    txt = await r.text();
    var j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
    if (!r.ok) {
      var msg = (j && j.error && (j.error.message || j.error.status)) || ('HTTP ' + r.status);
      var err = new Error(msg);
      err.http = r.status;
      throw err;
    }
    return j;
  }
  async function sha256Hex(s) {
    var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    var out = '', a = new Uint8Array(b);
    for (var i = 0; i < a.length; i++) out += ('0' + a[i].toString(16)).slice(-2);
    return out;
  }
  function normPhone(v) {
    var d = String(v || '').replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.indexOf('20') === 0 && d.length >= 12) d = d.slice(2);
    return d.replace(/^0+/, '');
  }
  function phoneIntl(v) { var d = normPhone(v); return d ? '20' + d : ''; }
  /* نفس قاعدة برنامج الكاشير: الاسم اللاتيني زي ما هو، والعربي بيتحول لبصمة ثابتة */
  async function emailFor(raw) {
    var u = String(raw || '').trim().toLowerCase();
    if (!u) return '';
    if (/^[\d\s+()\-]+$/.test(u)) { var p = phoneIntl(u); if (p) u = p; }
    if (/^[a-z0-9][a-z0-9._-]{2,31}$/.test(u)) return u + '@joker-phone.app';
    var h = await sha256Hex('jk-user:' + u);
    return 'u' + h.slice(0, 20) + '@joker-phone.app';
  }
  function saveSession() { if (S.session) lsSet(SK_SESSION, S.session); else lsDel(SK_SESSION); }
  function signedIn() { return !!(S.session && S.session.refreshToken && S.session.uid); }
  async function ensureToken() {
    if (!S.session || !S.session.refreshToken) throw new Error('INVALID_REFRESH_TOKEN');
    if (S.session.idToken && Date.now() < (S.session.exp - 60000)) return S.session.idToken;
    var j = await fbReq(FB_TOKEN + '?key=' + FB.apiKey, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.session.refreshToken)
    });
    S.session.idToken = j.id_token;
    S.session.refreshToken = j.refresh_token || S.session.refreshToken;
    S.session.exp = Date.now() + (Number(j.expires_in) || 3600) * 1000;
    saveSession();
    return S.session.idToken;
  }
  async function signIn(rawUser, pass) {
    var email = await emailFor(rawUser);
    var j = await fbReq(FB_AUTH + 'accounts:signInWithPassword?key=' + FB.apiKey, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: pass, returnSecureToken: true })
    });
    if (OWNER_UIDS.indexOf(j.localId) < 0) {
      var e = new Error('NOT_OWNER'); e.notOwner = true; throw e;
    }
    S.session = {
      username: String(rawUser || '').trim().toLowerCase(), email: email, uid: j.localId,
      idToken: j.idToken, refreshToken: j.refreshToken,
      exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000
    };
    saveSession();
  }
  function signOut() {
    S.session = null; saveSession();
    S.shops = []; S.openId = ''; S.q = ''; S.filter = 'all';
    go('login');
  }

  /* ---------------- licence model ---------------- */
  /* ---- أجهزة مستنية (pendingDevices) — الشكل من نسخة 1.25 ----
     pendingDevices: map<deviceId, { platform, screen, at, code: null | { salt, hash, iter, at, exp } }> */
  function pdDecode(f) {
    var m = (f && f.mapValue && f.mapValue.fields) || {};
    var out = {};
    Object.keys(m).forEach(function (k) {
      var v = (m[k] && m[k].mapValue && m[k].mapValue.fields) || {};
      var c = (v.code && v.code.mapValue && v.code.mapValue.fields) || null;
      out[k] = {
        platform: str(v.platform),
        screen: str(v.screen),
        at: str(v.at),
        code: c ? {
          salt: str(c.salt), hash: str(c.hash), iter: Number((c.iter || {}).integerValue || 0) || 0,
          at: str(c.at), exp: str(c.exp)
        } : null
      };
    });
    return out;
  }
  function pdEncode(map) {
    var fields = {};
    Object.keys(map || {}).forEach(function (k) {
      var d = map[k] || {};
      var f = {
        platform: { stringValue: d.platform || '' },
        screen: { stringValue: d.screen || '' },
        at: { stringValue: d.at || nowISO() }
      };
      f.code = d.code ? {
        mapValue: {
          fields: {
            salt: { stringValue: d.code.salt || '' },
            hash: { stringValue: d.code.hash || '' },
            iter: { integerValue: String(d.code.iter || 120000) },
            at: { stringValue: d.code.at || '' },
            exp: { stringValue: d.code.exp || '' }
          }
        }
      } : { nullValue: null };
      fields[k] = { mapValue: { fields: f } };
    });
    return { mapValue: { fields: fields } };
  }

  function parseDoc(d) {
    var f = (d && d.fields) || {};
    var arr = ((f.devices || {}).arrayValue || {}).values || [];
    return {
      id: String((d && d.name) || '').split('/').pop(),
      shopName: str(f.shopName),
      username: str(f.username),
      status: str(f.status) || 'pending',
      devices: arr.map(function (v) { return v.stringValue || ''; }),
      unlimited: !!((f.unlimited || {}).booleanValue),
      extraDevices: Number((f.extraDevices || {}).integerValue || 0) || 0,
      createdAt: ts(f.createdAt),
      trialEndsAt: ts(f.trialEndsAt),
      expiresAt: ts(f.expiresAt),
      activatedAt: ts(f.activatedAt),
      lastSeen: str(f.lastSeen),
      release: str(f.release),
      lifetime: !!((f.lifetime || {}).booleanValue),
      lastTerm: str(f.lastTerm),
      lastTermAt: ts(f.lastTermAt),
      pendingDevices: pdDecode(f.pendingDevices)
    };
  }
  function parseReq(d) {
    var f = (d && d.fields) || {};
    return {
      id: String((d && d.name) || '').split('/').pop(),
      uid: str(f.uid),
      username: str(f.username),
      shopName: str(f.shopName),
      deviceId: str(f.deviceId),
      deviceName: str(f.deviceName),
      platform: str(f.platform),
      screen: str(f.screen),
      os: str(f.os),
      city: str(f.city),
      country: str(f.country),
      ipHash: str(f.ipHash),
      tz: str(f.tz),
      lang: str(f.lang),
      status: str(f.status) || 'pending',
      createdAt: ts(f.createdAt),
      lastSeen: ts(f.lastSeen),
      decidedAt: ts(f.decidedAt)
    };
  }
  function stateOf(s) {
    if (s.status === 'blocked') return { mode: 'blocked' };
    if (s.status === 'limit') return { mode: 'limit' };
    if (s.status === 'active') {
      var left = daysUntil(s.expiresAt);
      if (left !== null && left < 0) return { mode: 'expired', left: left };
      return { mode: 'active', left: left };
    }
    /* حساب لسه ما اتفعّلش: بيفضل "مستني تفعيل" مهما كان تاريخ التجربة.
       التجربة بتبدأ من التفعيل، مش من لحظة إنشاء الحساب. */
    if (s.status === 'pending') return { mode: 'pending', trialLeft: daysUntil(s.trialEndsAt) };
    var t = daysUntil(s.trialEndsAt);
    if (t !== null && t >= 0) return { mode: 'trial', left: t };
    return { mode: 'pending', left: t };
  }
  function allowance(s) { return DEF_DEVICES + Math.max(0, Number(s.extraDevices || 0)); }
  function devKey(e) { return String(e || '').split('|')[0]; }
  function devParts(e) {
    var p = String(e || '').split('|');
    return { id: p[0] || '', platform: p[1] || '', date: p[2] || '', screen: p[3] || '',
      name: p[4] || '', city: p[5] || '', country: p[6] || '', lastSeen: p[7] || '' };
  }
  function statusChip(s) {
    var st = stateOf(s);
    if (st.mode === 'active') {
      if (isLife(s)) return '<span class="chip green">مفعّل · مدى الحياة</span>';
      var warn = st.left !== null && st.left <= WARN_DAYS;
      return '<span class="chip ' + (warn ? 'amber' : 'green') + '">مفعّل · باقي ' + st.left + ' يوم</span>';
    }
    if (st.mode === 'expired') return '<span class="chip red">انتهى</span>';
    if (st.mode === 'blocked') return '<span class="chip red">موقوف</span>';
    if (st.mode === 'limit') return '<span class="chip red">الأجهزة كاملة</span>';
    if (st.mode === 'trial') return '<span class="chip amber">تجربة · باقي ' + st.left + ' يوم</span>';
    var pend = '<span class="chip amber">مستني تفعيل</span>';
    if (s.trialEndsAt && daysUntil(s.trialEndsAt) >= 0) {
      pend += '<span class="tiny muted" style="display:block;margin-top:4px">التجربة بتخلص ' + esc(fmtDT(s.trialEndsAt)) + '</span>';
    }
    return pend;
  }
  function accName(s) {
    if (s.shopName) return s.shopName;
    if (s.username) return '@' + s.username;
    return 'حساب بدون اسم';
  }
  function ltrTxt(t) { return '<span class="ltr">' + esc(t) + '</span>'; }
  function accSub(s) { return (s.shopName && s.username) ? ('@' + s.username) : ''; }
  function devWord(n) { return n === 1 ? 'جهاز' : n === 2 ? 'جهازين' : (n >= 3 && n <= 10) ? 'أجهزة' : 'جهاز'; }
  function needsDecision(s) { var m = stateOf(s).mode; return m === 'pending' || m === 'expired'; }

  /* طلبات الأجهزة: بتتقرا من pendingDevices جوه مستند كل حساب. */
  function deviceRequests() {
    var out = [];
    S.shops.forEach(function (s) {
      var map = s.pendingDevices || {};
      Object.keys(map).forEach(function (id) {
        out.push({ shop: s, deviceId: id, d: map[id], at: map[id].at || '', html: pdRowHTML(s, id, map[id]) });
      });
    });
    out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return out;
  }
  function platIcon(p) {
    return /أندرويد/.test(p) ? ICON.phone : (/ويندوز/.test(p) ? ICON.desktop : ICON.globe);
  }
  function codeLeft(d) {
    if (!d || !d.code || !d.code.exp) return null;
    var ms = new Date(d.code.exp).getTime() - Date.now();
    return isNaN(ms) ? null : Math.max(0, Math.round(ms / 1000));
  }
  function pdRowHTML(s, id, d) {
    d = d || {};
    var left = codeLeft(d);
    var chip = left === null ? '' : (left > 0
      ? '<span class="chip green">كود صالح · باقي ' + Math.ceil(left / 60) + ' د</span>'
      : '<span class="chip red">الكود انتهى</span>');
    return '<div class="card pd">' +
      '<div class="dev"><div class="plat">' + platIcon(d.platform).replace('width="24"', 'width="16"') + '</div>' +
      '<div class="dm"><b>' + esc(d.platform || 'جهاز') + (d.screen ? (' · ' + esc(d.screen)) : '') + '</b>' +
      '<span>' + esc(accName(s)) + (s.username ? (' · @' + esc(s.username)) : '') + '</span>' +
      '<span>' + esc(d.at ? ('طلب ' + fmtDT(d.at)) : 'مفيش وقت مسجل') + '</span></div>' + chip + '</div>' +
      '<div class="tiny muted ltr" style="opacity:.5;margin:2px 0 9px">' + esc(id) + '</div>' +
      '<div class="acts" style="margin:0">' +
      '<button class="btn primary sm" data-act="pd-approve" data-id="' + esc(s.id) + '" data-dev="' + esc(id) + '">موافقة</button>' +
      '<button class="btn sm" data-act="pd-code" data-id="' + esc(s.id) + '" data-dev="' + esc(id) + '">كود للعميل</button>' +
      '<button class="btn sm danger" data-act="pd-reject" data-id="' + esc(s.id) + '" data-dev="' + esc(id) + '">رفض</button>' +
      '</div></div>';
  }

  /* ---------------- api ---------------- */
  async function listShops() {
    var token = await ensureToken();
    var out = [], pageToken = '', guard = 0;
    while (guard++ < 40) {
      var url = FB_DOCS + '/shops?pageSize=300' + (pageToken ? ('&pageToken=' + encodeURIComponent(pageToken)) : '');
      var j = await fbReq(url, { headers: { Authorization: 'Bearer ' + token } });
      (j && j.documents ? j.documents : []).forEach(function (d) { out.push(parseDoc(d)); });
      pageToken = (j && j.nextPageToken) || '';
      if (!pageToken) break;
    }
    return out;
  }
  async function listAccountRequests() {
    var token = await ensureToken();
    var body = {
      structuredQuery: {
        from: [{ collectionId: 'account_requests' }],
        where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'pending' } } },
        limit: 200
      }
    };
    var j = await fbReq(FB_DOCS + ':runQuery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body)
    });
    var rows = Array.isArray(j) ? j : [j];
    var out = [];
    rows.forEach(function (r) { if (r && r.document) out.push(parseReq(r.document)); });
    return out;
  }
  async function decideRequest(r, decision) {
    var token = await ensureToken();
    var nowIso = new Date().toISOString();
    var errs = [];
    var url = FB_DOCS + '/account_requests/' + r.id + '?updateMask.fieldPaths=status&updateMask.fieldPaths=decidedAt&updateMask.fieldPaths=decidedBy';
    /* 1.0.3: الحاجتين بيتحدّثوا كل واحد لوحده، ولو واحدة فشلت التانية بتكمّل،
       وفي الآخر بنقرا الطلب من السيرفر نتأكد إنه اتسجل فعلاً. */
    try {
      await fbReq(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ fields: {
          status: { stringValue: decision },
          decidedAt: { timestampValue: nowIso },
          decidedBy: { stringValue: (S.session && S.session.username) || 'owner' }
        } })
      });
    } catch (e) { errs.push('الطلب: ' + fbErrText(e)); }
    if (decision === 'approved') {
      try {
        var y = new Date(Date.now() + 365 * 864e5).toISOString();
        await patchShop(r.id, {
          status: { stringValue: 'active' },
          activatedAt: { timestampValue: nowIso },
          expiresAt: { timestampValue: y }
        }, ['status', 'activatedAt', 'expiresAt']);
      } catch (e) { errs.push('المحل: ' + fbErrText(e)); }
    }
    try {
      var chk = await getReqRaw(r.id);
      var st = (chk && chk.fields && chk.fields.status) ? chk.fields.status.stringValue : '';
      if (String(st || '') !== String(decision)) errs.push('الطلب على السيرفر لسه "' + (st || '—') + '"');
    } catch (e) { errs.push('مش قادرين نتأكد من الطلب: ' + fbErrText(e)); }
    if (errs.length) throw new Error(errs.join(' · '));
  }
  async function getReqRaw(id) {
    var token = await ensureToken();
    return fbReq(FB_DOCS + '/account_requests/' + id, { headers: { Authorization: 'Bearer ' + token } });
  }
  async function patchShop(id, fields, mask) {
    var token = await ensureToken();
    var url = FB_DOCS + '/shops/' + id + (mask && mask.length ? ('?' + mask.map(function (m) { return 'updateMask.fieldPaths=' + m; }).join('&')) : '');
    return fbReq(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ fields: fields })
    });
  }
  function shopDocName(id) { return 'projects/' + FB.projectId + '/databases/(default)/documents/shops/' + id; }
  async function getShopRaw(id) {
    var token = await ensureToken();
    return fbReq(FB_DOCS + '/shops/' + id, { headers: { Authorization: 'Bearer ' + token } });
  }
  /* كتابة واحدة بماسك وشرط نسخة: لو حد عدّل المستند في نفس اللحظة، الكتابة بترفض بدل ما تمسح شغله. */
  async function commitShop(id, fields, mask, updateTime) {
    var token = await ensureToken();
    var w = { update: { name: shopDocName(id), fields: fields }, updateMask: { fieldPaths: mask } };
    if (updateTime) w.currentDocument = { updateTime: updateTime };
    return fbReq(FB_DOCS + ':commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ writes: [w] })
    });
  }
  function isPrecondition(e) { return /FAILED_PRECONDITION|stored version|version does not match/i.test(String((e && e.message) || '')); }

  async function deleteShop(id) {
    var token = await ensureToken();
    return fbReq(FB_DOCS + '/shops/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
  }

  async function load(opts) {
    if (!signedIn()) { go('login'); return; }
    if (S.loading) return;
    S.loading = true;
    S.err = '';
    renderTop();
    try {
      S.shops = await listShops();
      try { S.areqs = await listAccountRequests(); } catch (e2) { S.areqs = S.areqs || []; }
      S.cacheAt = nowISO();
      S.stale = false;
      lsSet(SK_CACHE, { shops: S.shops, at: S.cacheAt });
    } catch (e) {
      if (e && e.notOwner) { }
      var cached = lsGet(SK_CACHE);
      if (cached && cached.shops && cached.shops.length) {
        S.shops = cached.shops; S.cacheAt = cached.at || ''; S.stale = true;
      }
      S.err = fbErrText(e);
      if (e && (e.http === 401 || /TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND/.test(String(e.message || '')))) {
        S.session = null; saveSession();
        S.loading = false;
        toast('الجلسة انتهت — ادخل تاني', 'err');
        go('login');
        return;
      }
    }
    S.loading = false;
    render();
  }

  /* ---------------- ui: toast / dialog ---------------- */
  var toastT = null;
  function toast(msg, kind) {
    var w = $('#toast'), t = $('#toast-t');
    t.textContent = msg;
    t.className = 't' + (kind ? ' ' + kind : '');
    w.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { w.hidden = true; }, 2600);
  }
  var askResolve = null;
  function ask(title, body, okLabel, danger) {
    $('#ask-title').textContent = title;
    $('#ask-body').textContent = body;
    var ok = $('#ask-ok');
    ok.textContent = okLabel || 'تمام';
    ok.className = 'btn ' + (danger ? 'danger' : 'primary');
    $('#mask').hidden = false;
    return new Promise(function (res) { askResolve = res; });
  }
  function askClose(v) {
    $('#mask').hidden = true;
    var r = askResolve; askResolve = null;
    if (r) r(!!v);
  }

  /* ---------------- ui: chrome ---------------- */
  function setBusy(b) {
    S.busy = !!b;
    var rb = $('#tb-refresh');
    if (rb) rb.classList.toggle('spin', !!b);
  }
  var ICON = {
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15v-4a6 6 0 1 0-12 0v4l-2 3h16z"/><path d="M10 21h4"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 19l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 13.6H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.7 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10.3 3V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>',
    desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.6-6c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.1-.2 0-.4.1-.5l.5-.6c.1-.1.1-.3 0-.5l-.7-1.6c-.1-.3-.3-.3-.5-.3h-.4c-.2 0-.5.1-.7.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.7 2.7 4.2 3.7 1.6.6 2.2.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.4-.3z"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M17 3h4v4"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>'
  };

  function renderTop() {
    var top = $('#top');
    if (S.view === 'login') { top.hidden = true; return; }
    top.hidden = false;
    var back = $('#tb-back');
    back.hidden = (S.view !== 'account');
    back.innerHTML = ICON.back;
    var t = 'الجوكر فون · التفعيل', sub = '';
    if (S.view === 'account') {
      var s = shopById(S.openId);
      t = s ? accName(s) : 'حساب';
      sub = s ? ltrTxt(accSub(s) || ('@' + (s.username || '—'))) : '';
    } else if (S.view === 'requests') {
      t = 'الطلبات'; sub = S.cacheAt ? ('آخر تحديث ' + fmtDT(S.cacheAt)) : '';
    } else if (S.view === 'accounts') {
      t = 'الحسابات'; sub = S.cacheAt ? ('آخر تحديث ' + fmtDT(S.cacheAt)) : '';
    } else if (S.view === 'settings') {
      t = 'الإعدادات'; sub = (S.session && S.session.username) ? ltrTxt(S.session.username) : '';
    }
    $('#tb-title').innerHTML = (String(t).charAt(0) === '@') ? ltrTxt(t) : esc(t);
    $('#tb-sub').innerHTML = sub || '';
    $('#tb-refresh').innerHTML = ICON.refresh;
  }

  function renderNav() {
    var nav = $('#nav');
    nav.hidden = (S.view === 'login');
    if (nav.hidden) return;
    var n = S.shops.filter(needsDecision).length + deviceRequests().length;
    $('#nav-requests').className = S.view === 'requests' ? 'on' : '';
    $('#nav-accounts').className = S.view === 'accounts' || S.view === 'account' ? 'on' : '';
    $('#nav-settings').className = S.view === 'settings' ? 'on' : '';
    var b = $('#nav-badge');
    if (n > 0) { b.hidden = false; b.textContent = String(n); } else { b.hidden = true; }
  }

  function go(view) {
    S.view = view;
    ['login', 'requests', 'accounts', 'account', 'settings'].forEach(function (v) {
      var el = $('#scr-' + v);
      if (el) el.hidden = (v !== view);
    });
    renderTop();
    renderNav();
    if (view === 'login') renderLogin();
    if (view === 'requests') renderRequests();
    if (view === 'accounts') renderAccounts();
    if (view === 'account') renderAccount();
    if (view === 'settings') renderSettings();
    var scr = $('#scr-' + view);
    if (scr) scr.scrollTop = 0;
  }

  function render() {
    if (!signedIn()) { go('login'); return; }
    renderNav();
    if (S.view === 'login') { go('accounts'); return; }
    renderTop();
    if (S.view === 'requests') renderRequests();
    if (S.view === 'accounts') renderAccounts();
    if (S.view === 'account') renderAccount();
    if (S.view === 'settings') renderSettings();
  }

  function shopById(id) { for (var i = 0; i < S.shops.length; i++) if (S.shops[i].id === id) return S.shops[i]; return null; }

  /* ---------------- screens ---------------- */
  function renderLogin() {
    var err = $('#login-err');
    err.hidden = !S.err;
    err.textContent = S.err || '';
    var u = $('#login-u');
    if (!u.value && S.session && S.session.username) u.value = S.session.username;
  }

  function bannerHTML() {
    if (S.stale) return '<div class="banner">' + ICON.warn + '<span>نسخة محفوظة من ' + esc(fmtDT(S.cacheAt)) + ' — محتاج نت للتحديث</span></div>';
    if (S.err) return '<div class="banner">' + ICON.warn + '<span>' + esc(S.err) + '</span></div>';
    return '';
  }

  function accRowHTML(s, opts) {
    var st = stateOf(s);
    var pend = needsDecision(s);
    var devs = (s.devices || []).length;
    var devChip = s.unlimited ? (devs + ' ' + devWord(devs)) : (devs + ' / ' + allowance(s));
    var last = s.lastSeen ? ('آخر اتصال ' + fmtDT(s.lastSeen)) : 'مفيش اتصال مسجل';
    var sub = accSub(s);
    var btn = '';
    if (opts && opts.approve) {
      btn = '<button class="btn primary sm" data-act="activate" data-id="' + esc(s.id) + '">' + ICON.check + ' تفعيل سنة</button>';
    }
    return '<div class="acc' + (pend ? ' pend' : '') + '" data-act="open" data-id="' + esc(s.id) + '">' +
      '<div class="n"><b' + (String(accName(s)).charAt(0) === '@' ? ' dir="ltr"' : '') + '>' + esc(accName(s)) + '</b>' + (s.unlimited ? '<span class="chip blue">غير محدود</span>' : '') + '</div>' +
      (sub ? '<div class="u ltr">' + esc(sub) + '</div>' : '') +
      '<div class="meta">' + statusChip(s) +
      '<span class="chip">' + ICON.phone.replace('width="24"', 'width="12"') + ' ' + esc(devChip) + '</span>' +
      '<span class="tiny muted">' + esc(last) + '</span></div>' +
      (btn ? '<div class="act-row">' + btn + '</div>' : '') +
      '</div>';
  }

  function sortShops(list) {
    var pri = { pending: 0, expired: 1, trial: 2, blocked: 3, limit: 4, active: 5 };
    return list.slice().sort(function (a, b) {
      var pa = pri[stateOf(a).mode], pb = pri[stateOf(b).mode];
      if (pa !== pb) return pa - pb;
      var ca = a.createdAt ? Date.parse(a.createdAt) : 0, cb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return cb - ca;
    });
  }

  function renderRequests() {
    var box = $('#req-body');
    var reqs = deviceRequests();
    var pend = sortShops(S.shops.filter(needsDecision));
    var areqs = (S.areqs || []);
    var html = bannerHTML();
    html += '<div class="sec-t">حسابات جديدة مستنية موافقتك · ' + areqs.length + '</div>';
    if (!areqs.length) {
      html += '<div class="card empty" style="padding:16px 12px"><b>مفيش حسابات جديدة</b>أول ما عميل يعمل حساب جديد هيظهر هنا، والبرنامج عنده هيفضل مقفول لحد ما توافق.</div>';
    } else {
      html += areqs.map(function (r) {
        var when = r.createdAt ? fmtDT(r.createdAt) : '—';
        var place = (r.city && r.country) ? (r.city + '، ' + r.country) : (r.city || r.country || (r.tz ? ('غير معروف (توقيت ' + r.tz + ')') : 'غير معروف'));
        var dev = r.deviceName || r.platform || 'غير معروف';
        return '<div class="card"><div class="acc-top"><div><b>' + esc(r.shopName || r.username || r.id) + '</b>' +
          '<div class="tiny muted ltr">@' + esc(r.username || r.id) + '</div></div><span class="pill warn">مستني موافقة</span></div>' +
          '<div class="tiny" style="margin:10px 0 4px;line-height:1.9">' +
          '<div><span class="muted">الجهاز:</span> <b>' + esc(dev) + '</b></div>' +
          '<div><span class="muted">المكان:</span> <b>' + esc(place) + '</b></div>' +
          '<div><span class="muted">التاريخ:</span> <b>' + esc(when) + '</b></div>' +
          '</div>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' +
          '<button class="btn primary sm" data-act="acc-approve" data-id="' + esc(r.id) + '">موافقة</button>' +
          '<button class="btn sm danger" data-act="acc-reject" data-id="' + esc(r.id) + '">رفض</button>' +
          '</div></div>';
      }).join('');
    }
    html += '<div class="sec-t">أجهزة مستنية موافقتك · ' + reqs.length + '</div>';
    html += reqs.length
      ? reqs.map(function (r) { return r.html; }).join('')
      : '<div class="card empty" style="padding:18px 12px"><b>مفيش أجهزة مستنية</b>أول ما جهاز جديد يطلب التفعيل هيظهر هنا على طول.</div>';
    html += '<div class="sec-t">حسابات محتاجة قرار · ' + pend.length + '</div>';
    if (!pend.length) {
      html += '<div class="card empty"><b>مفيش حاجة مستنية</b>كل الحسابات مفعّلة أو لسه في التجربة.' +
        '<div style="margin-top:13px"><button class="btn" data-act="refresh">تحديث</button></div></div>';
    } else {
      html += pend.map(function (s) { return accRowHTML(s, { approve: true }); }).join('');
    }
    html += '<div class="note">الطلبات بتظهر هنا أول ما تفتح البرنامج. تفعيل الحساب بيديله سنة كاملة من دلوقتي.</div>';
    box.innerHTML = html;
  }

  function renderAccounts() {
    var q = S.q.trim().toLowerCase();
    var list = S.shops.filter(function (s) {
      if (q) {
        var hay = (s.shopName + ' ' + s.username + ' ' + s.id).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (S.filter === 'all') return true;
      var m = stateOf(s).mode;
      if (S.filter === 'decide') return m === 'pending' || m === 'expired';
      if (S.filter === 'active') return m === 'active';
      if (S.filter === 'trial') return m === 'trial';
      if (S.filter === 'blocked') return m === 'blocked';
      return true;
    });
    var all = S.shops;
    var n = {
      total: all.length,
      decide: all.filter(needsDecision).length,
      active: all.filter(function (s) { return stateOf(s).mode === 'active'; }).length,
      trial: all.filter(function (s) { return stateOf(s).mode === 'trial'; }).length,
      blocked: all.filter(function (s) { return stateOf(s).mode === 'blocked'; }).length,
      devs: all.reduce(function (a, s) { return a + (s.devices || []).length; }, 0)
    };
    var fchip = function (k, label) {
      return '<button data-act="filter" data-f="' + k + '" class="' + (S.filter === k ? 'on' : '') + '">' + label + '</button>';
    };
    var html = bannerHTML() +
      '<div class="kpis">' +
      '<div class="kpi"><b class="num">' + n.total + '</b><span>حساب</span></div>' +
      '<div class="kpi ' + (n.decide ? 'warn' : '') + '"><b class="num">' + n.decide + '</b><span>محتاج قرار</span></div>' +
      '<div class="kpi ok"><b class="num">' + n.active + '</b><span>مفعّل</span></div>' +
      '<div class="kpi"><b class="num">' + n.trial + '</b><span>تجريبي</span></div>' +
      '<div class="kpi ' + (n.blocked ? 'bad' : '') + '"><b class="num">' + n.blocked + '</b><span>موقوف</span></div>' +
      '<div class="kpi"><b class="num">' + n.devs + '</b><span>جهاز مستخدم</span></div>' +
      '</div>' +
      '<div class="search">' + ICON.search + '<input class="inp" id="q" placeholder="دوّر باسم المحل أو المستخدم" value="' + esc(S.q) + '"></div>' +
      '<div class="filters">' + fchip('all', 'الكل') + fchip('decide', 'محتاج قرار') + fchip('active', 'مفعّل') + fchip('trial', 'تجريبي') + fchip('blocked', 'موقوف') + '</div>';
    if (!all.length) {
      var me = (S.session && S.session.username) ? ('@' + S.session.username) : '';
      html += '<div class="card empty"><b>مفيش حسابات لسه</b>' +
        'مفيش أي حساب عميل على السيرفر لحد دلوقتي. أول ما عميل يعمل حساب في برنامج الكاشير هيظهر هنا على طول.' +
        (me ? '<div class="tiny muted" style="margin-top:9px">الحساب المسجل: <b class="ltr">' + esc(me) + '</b></div>' : '') +
        '<div style="margin-top:13px"><button class="btn primary" data-act="refresh">تحديث القائمة</button></div>' +
        '</div>';
    } else if (!list.length) {
      html += '<div class="card empty"><b>مفيش نتايج</b>جرب كلمة تانية أو غيّر الفلتر.</div>';
    } else {
      html += sortShops(list).map(function (s) { return accRowHTML(s); }).join('');
    }
    $('#acc-body').innerHTML = html;
    var qi = $('#q');
    if (qi) {
      qi.oninput = function () {
        S.q = qi.value;
        var pos = qi.selectionStart;
        renderAccounts();
        var n2 = $('#q');
        if (n2) { n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (e) { } }
      };
    }
  }

  function devRow(s, e) {
    var p = devParts(e);
    var ic = /أندرويد/.test(p.platform) ? ICON.phone : (/ويندوز/.test(p.platform) ? ICON.desktop : ICON.globe);
    var title = p.name || p.platform || 'غير معروف';
    var place = (p.city && p.country) ? (p.city + '، ' + p.country) : (p.city || p.country || 'غير معروف');
    var seen = p.lastSeen ? fmtDT(p.lastSeen) : (p.date ? ('اتسجل ' + fmtD(p.date)) : 'غير معروف');
    return '<div class="dev">' +
      '<div class="plat">' + ic.replace('width="24"', 'width="15"') + '</div>' +
      '<div class="dm"><b>' + esc(title) + '</b>' +
      '<span>المكان: ' + esc(place) + ' · آخر ظهور: ' + esc(seen) + '</span>' +
      '<span class="ltr tiny" style="opacity:.65">' + esc(p.id || '—') + (p.screen ? (' · ' + esc(p.screen)) : '') + '</span></div>' +
      '<button class="btn sm danger" data-act="release" data-id="' + esc(s.id) + '" data-dev="' + esc(e) + '">تحرير</button>' +
      '</div>';
  }

  function renderAccount() {
    var s = shopById(S.openId);
    var box = $('#scr-account');
    if (!s) { box.innerHTML = '<div class="card empty"><b>الحساب مش موجود</b>يمكن اتحذف.</div>'; return; }
    var st = stateOf(s);
    var devs = s.devices || [];
    var wa = waLink(s);
    var years = '<select class="years" id="years">' +
      '<option value="1">شهر</option><option value="3">3 شهور</option><option value="6">6 شهور</option>' +
      '<option value="12" selected>سنة</option><option value="life">مدى الحياة</option></select>';
    var primary = (st.mode === 'active')
      ? years + '<button class="btn primary" data-act="renew" data-id="' + esc(s.id) + '">تجديد</button>'
      : years + '<button class="btn primary" data-act="activate" data-id="' + esc(s.id) + '">تفعيل</button>';
    var html = bannerHTML() +
      '<div class="dt-head">' +
      '<div class="av">' + esc((String(accName(s)).replace('@', '').trim().charAt(0) || '؟').toUpperCase()) + '</div>' +
      '<div style="min-width:0"><b style="font-size:16px"' + (String(accName(s)).charAt(0) === '@' ? ' dir="ltr"' : '') + '>' + esc(accName(s)) + '</b>' +
      (accSub(s) ? '<div class="small muted ltr">' + esc(accSub(s)) + '</div>' : '') +
      '<div class="tiny muted ltr" style="opacity:.6">' + esc(s.id) + '</div></div>' +
      '<div class="sp"></div><div>' + statusChip(s) + '</div></div>' +

      '<div class="dt-grid">' +
      '<div><span>حالة الحساب</span><b>' + (st.mode === 'active' ? 'مفعّل' : st.mode === 'trial' ? 'تجربة' : st.mode === 'blocked' ? 'موقوف' : st.mode === 'expired' ? 'منتهي' : 'مستني تفعيل') + '</b></div>' +
      '<div><span>آخر اتصال بالسيرفر</span><b class="small">' + esc(s.lastSeen ? fmtDT(s.lastSeen) : 'مفيش اتصال مسجل') + '</b></div>' +
      '<div><span>اتعمل في</span><b class="small">' + esc(fmtDT(s.createdAt)) + '</b></div>' +
      '<div><span>اتفعّل في</span><b class="small">' + esc(s.activatedAt ? fmtDT(s.activatedAt) : 'لسه') + '</b></div>' +
      '<div><span>نهاية التجربة</span><b class="small">' + esc(fmtDT(s.trialEndsAt)) + '</b></div>' +
      '<div><span>المدة المتفعّلة</span><b class="small">' + esc(termLabelOf(s) || '—') + (s.lastTermAt ? (' · ' + esc(fmtDT(s.lastTermAt))) : '') + '</b></div>' +
      '<div><span>نهاية الاشتراك</span><b class="small">' + esc(isLife(s) ? 'مدى الحياة' : fmtDT(s.expiresAt)) + '</b></div>' +
      '<div><span>الأجهزة</span><b class="num">' + devs.length + ' من ' + (s.unlimited ? 'غير محدود' : allowance(s)) + '</b></div>' +
      '<div><span>أجهزة مدفوعة</span><b class="num">' + Number(s.extraDevices || 0) + ' × ' + DEV_PRICE + ' ج</b></div>' +
      '</div>' +

      '<div class="acts">' + primary +
      (st.mode === 'blocked'
        ? '<button class="btn soft" data-act="unblock" data-id="' + esc(s.id) + '">إلغاء الإيقاف</button>'
        : '<button class="btn" data-act="block" data-id="' + esc(s.id) + '">إيقاف</button>') +
      (s.unlimited
        ? '<button class="btn" data-act="limited" data-id="' + esc(s.id) + '">إلغاء غير المحدود</button>'
        : '<button class="btn" data-act="unlimited" data-id="' + esc(s.id) + '">أجهزة غير محدودة</button>') +
      '<button class="btn" data-act="dev-add" data-id="' + esc(s.id) + '">+ جهاز (' + DEV_PRICE + ' ج/سنة)</button>' +
      (Number(s.extraDevices || 0) > 0 ? '<button class="btn" data-act="dev-sub" data-id="' + esc(s.id) + '">- جهاز</button>' : '') +
      (wa ? '<button class="btn soft" data-act="wa" data-id="' + esc(s.id) + '">' + ICON.wa + ' واتساب العميل</button>' : '') +
      '<button class="btn" data-act="copy" data-id="' + esc(s.id) + '">' + ICON.copy + ' نسخ اسم المستخدم</button>' +
      '<button class="btn danger" data-act="delete" data-id="' + esc(s.id) + '">حذف الحساب</button>' +
      '</div>' +

      (function () {
        var pds = s.pendingDevices || {}, keys = Object.keys(pds);
        if (!keys.length) return '';
        return '<div class="sec-t">مستني موافقتك · ' + keys.length + '</div>' + keys.map(function (k) { return pdRowHTML(s, k, pds[k]); }).join('');
      })() +
      '<div class="sec-t">الأجهزة · ' + devs.length + '</div>' +
      '<div class="card" style="padding:4px 12px">' + (devs.length ? devs.map(function (e) { return devRow(s, e); }).join('') : '<div class="empty" style="padding:18px 0">مفيش أجهزة مسجلة على الحساب ده</div>') + '</div>' +
      '<div class="note">كل جهاز بيبعت اسمه ومكانه التقريبي (مدينة وبلد من الشبكة) ومعرّفه أول ما يفتح البرنامج. الأجهزة القديمة اللي اتسجلت قبل التحديث هتظهر «غير معروف» لحد ما تفتح البرنامج الجديد.</div>';
    box.innerHTML = html;
  }

  function waLink(s) {
    var d = String(s.username || '').replace(/\D/g, '');
    if (d.length < 10) return '';
    var msg = 'السلام عليكم، بخصوص اشتراك برنامج الجوكر فون — حساب: ' + (s.username || '');
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(msg);
  }

  function renderSettings() {
    var s = S.session || {};
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var html = bannerHTML() +
      '<div class="card" style="padding:13px">' +
      '<div class="row"><b>الحساب المسجل</b><div class="sp"></div><span class="chip green">مالك</span></div>' +
      '<div class="small muted ltr" style="margin-top:5px">@' + esc(s.username || '—') + '</div>' +
      '<div class="tiny muted ltr" style="opacity:.65">' + esc(s.uid || '') + '</div>' +
      '</div>' +
      '<div class="sec-t">التحديث</div>' +
      '<div class="card" style="padding:13px">' +
      '<div class="row"><div class="small">آخر تحديث للقائمة</div><div class="sp"></div><b class="small">' + esc(S.cacheAt ? fmtDT(S.cacheAt) : 'لسه') + '</b></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn primary block" data-act="refresh">' + ICON.refresh + ' تحديث دلوقتي</button></div>' +
      '</div>' +
      '<div class="sec-t">المظهر</div>' +
      '<div class="card" style="padding:13px">' +
      '<div class="row"><div class="small">الوضع الليلي</div><div class="sp"></div>' +
      '<button class="btn sm" data-act="theme">' + (dark ? 'مفتوح' : 'مقفول') + '</button></div>' +
      '</div>' +
      '<div class="sec-t">البرنامج</div>' +
      '<div class="card" style="padding:13px">' +
      '<div class="row"><div class="small">الإصدار</div><div class="sp"></div><b class="small ltr">' + VERSION + '</b></div>' +
      '<div class="row" style="margin-top:8px"><div class="small">برنامج التفعيل — الجوكر فون</div></div>' +
      '<div class="tiny muted" style="margin-top:4px">لوحة المالك بس: الحسابات والأجهزة والتراخيص. مش فيه أي شاشات بيع أو مخزن.</div>' +
      '</div>' +
      '<div class="acts"><button class="btn danger block" data-act="signout">تسجيل الخروج</button></div>';
    $('#set-body').innerHTML = html;
  }

  /* ---------------- actions ---------------- */
  function yearsFor() {
    var el = $('#years');
    var n = parseInt(el ? el.value : '1', 10);
    return (n === 2 || n === 3) ? n : 1;
  }
  async function afterWrite(msg) {
    await load();
    if (S.view === 'account') renderAccount();
    if (msg) toast(msg, 'ok');
  }

  var ACT = {};

  ACT['acc-approve'] = async function (el) {
    var id = el.dataset.id;
    var r = (S.areqs || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (!await ask('موافقة على ' + (r.shopName || r.username || id) + '؟', 'الحساب هيتفتح للعميل على طول، والبرنامج عنده هيفتح لوحده. وهيتفتح له سنة كاملة من دلوقتي.', 'موافقة', false)) return;
    setBusy(true);
    try {
      await decideRequest(r, 'approved');
      toast('اتوافق على الحساب');
      await load();
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
    renderRequests();
  };
  ACT['acc-reject'] = async function (el) {
    var id = el.dataset.id;
    var r = (S.areqs || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (!await ask('رفض ' + (r.shopName || r.username || id) + '؟', 'العميل هيشوف رسالة إن الحساب مرفوض، ومش هيفتح.', 'رفض', true)) return;
    setBusy(true);
    try {
      await decideRequest(r, 'rejected');
      toast('اترفض الحساب');
      await load();
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
    renderRequests();
  };
  ACT['open'] = function (el) { S.openId = el.dataset.id; go('account'); };
  ACT['filter'] = function (el) { S.filter = el.dataset.f; renderAccounts(); };
  ACT['refresh'] = async function () { setBusy(true); await load(); setBusy(false); toast('اتحدثت'); };
  ACT['theme'] = function () {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    lsSet(SK_THEME, cur);
    renderSettings();
  };
  ACT['signout'] = async function () {
    if (!await ask('تسجيل الخروج؟', 'هترجع لشاشة الدخول. مفيش أي بيانات بتتمسح من السيرفر.', 'خروج', true)) return;
    signOut();
  };
  ACT['copy'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    try { await navigator.clipboard.writeText(s.username || ''); toast('اتنسخ اسم المستخدم', 'ok'); }
    catch (e) { toast('مش قادر أنسخ — ' + (s.username || '')); }
  };
  ACT['wa'] = function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var u = waLink(s); if (!u) return;
    try { window.open(u, '_blank'); } catch (e) { location.href = u; }
  };

  ACT['activate'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var t = termFor();
    var end = t.life ? LIFE_ISO : addMonths(nowISO(), t.months);
    var msg = t.life
      ? 'الحساب هيتفتح مدى الحياة من غير تاريخ نهاية.'
      : ('الحساب هيتفتح لمدة ' + t.label + ' من دلوقتي، لحد ' + fmtDT(end) + '.');
    if (!await ask('تفعيل ' + (s.shopName || s.username) + '؟', msg, 'تفعيل', false)) return;
    setBusy(true);
    try {
      var f = {
        status: { stringValue: 'active' },
        activatedAt: { timestampValue: nowISO() },
        expiresAt: { timestampValue: end },
        lastTerm: { stringValue: t.life ? 'life' : String(t.months) },
        lastTermAt: { timestampValue: nowISO() }
      };
      if (t.life) f.lifetime = { booleanValue: true };
      await patchShop(s.id, f, ['status', 'activatedAt', 'expiresAt', 'lastTerm', 'lastTermAt'].concat(t.life ? ['lifetime'] : []));
      if (t.life) { try { await patchShop(s.id, { unlimited: { booleanValue: true } }, ['unlimited']); } catch (e) { } }
      await afterWrite('اتفعّل ✔');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['renew'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var t = termFor();
    var base = (s.expiresAt && Date.parse(s.expiresAt) > Date.now()) ? s.expiresAt : nowISO();
    var end = t.life ? LIFE_ISO : addMonths(base, t.months);
    var msg = t.life
      ? 'الاشتراك هيتحول لمدى الحياة من غير تاريخ نهاية.'
      : ('هيزود ' + t.label + ' على الاشتراك الحالي، لحد ' + fmtDT(end) + '.');
    if (!await ask('تجديد ' + (s.shopName || s.username) + '؟', msg, 'تجديد', false)) return;
    setBusy(true);
    try {
      var f2 = {
        status: { stringValue: 'active' },
        expiresAt: { timestampValue: end },
        lastTerm: { stringValue: t.life ? 'life' : String(t.months) },
        lastTermAt: { timestampValue: nowISO() }
      };
      if (t.life) f2.lifetime = { booleanValue: true };
      await patchShop(s.id, f2, ['status', 'expiresAt', 'lastTerm', 'lastTermAt'].concat(t.life ? ['lifetime'] : []));
      if (t.life) { try { await patchShop(s.id, { unlimited: { booleanValue: true } }, ['unlimited']); } catch (e) { } }
      await afterWrite('اتجدد ✔');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['block'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    if (!await ask('إيقاف الحساب؟', 'البرنامج هيقفل عند العميل أول ما يفتح النت. بياناته بتفضل زي ما هي.', 'إيقاف', true)) return;
    setBusy(true);
    try { await patchShop(s.id, { status: { stringValue: 'blocked' } }, ['status']); await afterWrite('اتوقف'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['unblock'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    setBusy(true);
    try { await patchShop(s.id, { status: { stringValue: 'active' } }, ['status']); await afterWrite('اتلغى الإيقاف'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['unlimited'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    if (!await ask('أجهزة غير محدودة؟', 'الحساب ده هيفتح على أي عدد أجهزة من غير عد.', 'تمام', false)) return;
    setBusy(true);
    try { await patchShop(s.id, { unlimited: { booleanValue: true } }, ['unlimited']); await afterWrite('بقى غير محدود ✔'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['limited'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    if (!await ask('إلغاء غير المحدود؟', 'الحساب هيرجع للعدد المسموح: ' + allowance(s) + ' جهاز.', 'تمام', true)) return;
    setBusy(true);
    try { await patchShop(s.id, { unlimited: { booleanValue: false } }, ['unlimited']); await afterWrite('رجع لعدد الأجهزة'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['dev-add'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var n = Math.max(0, Number(s.extraDevices || 0)) + 1;
    if (!await ask('تزوّد جهاز؟', 'الحساب هيبقى ' + (DEF_DEVICES + n) + ' جهاز. الجهاز الإضافي ' + DEV_PRICE + ' ج في السنة.', 'تمام', false)) return;
    setBusy(true);
    try { await patchShop(s.id, { extraDevices: { integerValue: String(n) } }, ['extraDevices']); await afterWrite('بقى ' + (DEF_DEVICES + n) + ' جهاز ✔'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['dev-sub'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var n = Math.max(0, Number(s.extraDevices || 0) - 1);
    if (!await ask('تنزّل جهاز مدفوع؟', 'الحساب هيرجع ' + (DEF_DEVICES + n) + ' جهاز.', 'تمام', true)) return;
    setBusy(true);
    try { await patchShop(s.id, { extraDevices: { integerValue: String(n) } }, ['extraDevices']); await afterWrite('بقى ' + (DEF_DEVICES + n) + ' جهاز'); }
    catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  ACT['release'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    var dev = el.dataset.dev;
    var p = devParts(dev);
    if (!await ask('تحرير الجهاز؟', 'الجهاز ده هيتشال من الحساب (' + (p.platform || 'جهاز') + (p.date ? (' · ' + fmtD(p.date)) : '') + ') وهيبقى العميل يقدر يسجل جهاز تاني مكانه.', 'تحرير', true)) return;
    setBusy(true);
    try {
      var list = (s.devices || []).filter(function (e) { return e !== dev; });
      var raw = await getShopRaw(s.id);
      await commitShop(s.id, {
        devices: { arrayValue: { values: list.map(function (v) { return { stringValue: v }; }) } },
        release: { stringValue: nowISO() }
      }, ['devices', 'release'], raw.updateTime);
      await afterWrite('اتحرر الجهاز');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  /* ---- أجهزة مستنية: موافقة / كود / رفض ---- */
  function devEntry(dev, d) {
    var ymd = new Date().toISOString().slice(0, 10);
    return dev + '|' + (d.platform || 'جهاز') + '|' + ymd + '|' + (d.screen || '');
  }
  async function pdWrite(id, mutate) {
    for (var attempt = 0; attempt < 2; attempt++) {
      var raw = await getShopRaw(id);
      var cur = parseDoc(raw);
      var fields = mutate(cur);
      if (!fields) return false;
      try {
        await commitShop(id, fields.fields, fields.mask, raw.updateTime);
        return true;
      } catch (e) {
        if (attempt === 0 && isPrecondition(e)) continue;
        throw e;
      }
    }
    return false;
  }
  ACT['pd-approve'] = async function (el) {
    var id = el.dataset.id, dev = el.dataset.dev;
    var s = shopById(id); if (!s) return;
    var d = (s.pendingDevices || {})[dev] || {};
    if (!await ask('موافقة على الجهاز؟', (d.platform || 'جهاز') + (d.screen ? (' · ' + d.screen) : '') + ' على حساب ' + accName(s) + ' — هيتسجل من غير كود.', 'موافقة')) return;
    setBusy(true);
    try {
      var ok = await pdWrite(id, function (cur) {
        var map = cur.pendingDevices || {};
        if (!map[dev]) return null;
        var dd = map[dev];
        delete map[dev];
        var list = (cur.devices || []).slice();
        if (!list.some(function (x) { return devKey(x) === dev; })) list.push(devEntry(dev, dd));
        return {
          fields: {
            devices: { arrayValue: { values: list.map(function (v) { return { stringValue: v }; }) } },
            pendingDevices: pdEncode(map)
          }, mask: ['devices', 'pendingDevices']
        };
      });
      if (!ok) toast('الجهاز مش مستني خلاص');
      else await afterWrite('اتوافق على الجهاز ✔');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };
  ACT['pd-reject'] = async function (el) {
    var id = el.dataset.id, dev = el.dataset.dev;
    var s = shopById(id); if (!s) return;
    var d = (s.pendingDevices || {})[dev] || {};
    if (!await ask('رفض الجهاز؟', (d.platform || 'جهاز') + (d.screen ? (' · ' + d.screen) : '') + ' هيتشال من الطلبات. العميل يقدر يطلب تاني بعدين.', 'رفض', true)) return;
    setBusy(true);
    try {
      var ok = await pdWrite(id, function (cur) {
        var map = cur.pendingDevices || {};
        if (!map[dev]) return null;
        delete map[dev];
        return { fields: { pendingDevices: pdEncode(map) }, mask: ['pendingDevices'] };
      });
      if (!ok) toast('الجهاز مش مستني خلاص');
      else await afterWrite('اترفض');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };
  function b64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  async function makeCode() {
    var a = new Uint32Array(1), digits = '';
    while (digits.length < 6) { crypto.getRandomValues(a); digits += String(a[0] % 10); }
    var salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(digits), { name: 'PBKDF2' }, false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
    return { digits: digits, salt: salt, hash: b64(bits), iter: 120000 };
  }
  ACT['pd-code'] = async function (el) {
    var id = el.dataset.id, dev = el.dataset.dev;
    var s = shopById(id); if (!s) return;
    setBusy(true);
    try {
      var c = await makeCode();
      var at = nowISO(), exp = new Date(Date.now() + 10 * 60000).toISOString();
      var ok = await pdWrite(id, function (cur) {
        var map = cur.pendingDevices || {};
        if (!map[dev]) return null;
        map[dev].code = { salt: c.salt, hash: c.hash, iter: c.iter, at: at, exp: exp };
        return { fields: { pendingDevices: pdEncode(map) }, mask: ['pendingDevices'] };
      });
      if (!ok) { toast('الجهاز مش مستني خلاص'); setBusy(false); return; }
      showCode(c.digits, exp, dev);
      await afterWrite();
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };
  var codeTimer = null;
  function showCode(digits, exp, dev) {
    var m = $('#codemask'); if (!m) return;
    $('#code-digits').textContent = digits.slice(0, 3) + ' ' + digits.slice(3);
    $('#code-sub').textContent = 'اقرا الأرقام دي للعميل وهو بيكتبها في برنامج الكاشير.';
    m.hidden = false;
    if (codeTimer) clearInterval(codeTimer);
    var tick = function () {
      var left = Math.max(0, Math.round((new Date(exp).getTime() - Date.now()) / 1000));
      var mm = Math.floor(left / 60), ss = String(left % 60);
      if (ss.length < 2) ss = '0' + ss;
      $('#code-exp').textContent = left > 0 ? ('باقي ' + mm + ':' + ss + ' — الكود بيتقفل لوحده') : 'الكود انتهى — اعمل واحد جديد';
      if (left <= 0 && codeTimer) { clearInterval(codeTimer); codeTimer = null; }
    };
    tick();
    codeTimer = setInterval(tick, 1000);
  }
  ACT['code-close'] = function () {
    var m = $('#codemask'); if (m) m.hidden = true;
    if (codeTimer) { clearInterval(codeTimer); codeTimer = null; }
  };

  ACT['delete'] = async function (el) {
    var s = shopById(el.dataset.id); if (!s) return;
    if (!await ask('حذف الحساب نهائي؟', (s.shopName || s.username) + ' — الحساب هيتشال من السيرفر. ده مش هينفع ترجعه.', 'متابعة', true)) return;
    if (!await ask('أكّد الحذف', 'آخر تأكيد. بيانات العميل على السيرفر هتتمسح خلاص.', 'حذف نهائي', true)) return;
    setBusy(true);
    try {
      await deleteShop(s.id);
      S.openId = '';
      await load();
      go('accounts');
      toast('اتحذف');
    } catch (e) { toast(fbErrText(e), 'err'); }
    setBusy(false);
  };

  /* ---------------- events ---------------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var name = el.dataset.act;
    if (name === 'ask-ok') { askClose(true); return; }
    if (name === 'ask-cancel') { askClose(false); return; }
    var fn = ACT[name];
    if (!fn) return;
    ev.preventDefault();
    if (S.busy && name !== 'theme' && name !== 'filter') return;
    try { fn(el); } catch (e) { toast(fbErrText(e), 'err'); }
  });

  $('#tb-back').addEventListener('click', function () { go('accounts'); });
  $('#tb-refresh').addEventListener('click', function () { ACT['refresh'](); });
  $('#nav-requests').addEventListener('click', function () { go('requests'); });
  $('#nav-accounts').addEventListener('click', function () { go('accounts'); });
  $('#nav-settings').addEventListener('click', function () { go('settings'); });

  $('#login-eye').addEventListener('click', function () {
    var p = $('#login-p');
    p.type = p.type === 'password' ? 'text' : 'password';
    $('#login-eye').innerHTML = p.type === 'password'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 6.2A9.6 9.6 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.6M6.5 7.6C3.7 9.4 2 12 2 12s3.5 6 10 6c1.3 0 2.4-.2 3.4-.6"/></svg>';
  });

  async function doLogin() {
    var u = String($('#login-u').value || '').trim();
    var p = String($('#login-p').value || '');
    var err = $('#login-err');
    err.hidden = true;
    if (!u) { err.hidden = false; err.textContent = 'اكتب اسم المستخدم'; return; }
    if (p.length < 6) { err.hidden = false; err.textContent = 'كلمة السر 6 حروف على الأقل'; return; }
    var btn = $('#login-go');
    btn.disabled = true;
    btn.textContent = 'بندخل…';
    try {
      await signIn(u, p);
      $('#login-p').value = '';
      S.err = '';
      S.shops = [];
      go('accounts');
      await load();
      if (S.shops.length) toast('أهلاً بيك', 'ok');
    } catch (e) {
      err.hidden = false;
      err.textContent = (e && e.notOwner)
        ? 'البرنامج ده للمالك بس — الحساب ده مش حساب المالك.'
        : fbErrText(e);
    }
    btn.disabled = false;
    btn.textContent = 'دخول';
  }
  $('#login-go').addEventListener('click', doLogin);
  $('#login-p').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
  $('#login-u').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#login-p').focus(); });

  /* ---------------- boot ---------------- */
  function boot() {
    var th = lsGet(SK_THEME);
    if (th === 'dark' || th === 'light') document.documentElement.setAttribute('data-theme', th);
    var cached = lsGet(SK_CACHE);
    if (cached && cached.shops) { S.shops = cached.shops; S.cacheAt = cached.at || ''; }
    if (signedIn()) {
      go('accounts');
      render();
      load();
    } else {
      go('login');
    }
  }
  boot();
})();
