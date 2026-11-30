/* =====================================================================
   MR Store — mr-core.js
   طبقة مشتركة بين index.html و login.html:
   - إعدادات (MR.config)
   - أدوات منع حقن HTML/JS (MR.esc / MR.safeUrl / MR.jsArg)
   - حالة المزامنة والاتصال (MR.sync)
   - طابور إعادة الإرسال بعد انقطاع النت (MR.outbox)
   - Firebase Authentication + الأدوار والصلاحيات (MR.auth / MR.can)
   مهم: إخفاء أزرار الأدمن في الواجهة مش حماية. الحماية الحقيقية في
   firebase/database.rules.json (الخادم بيرفض أي كتابة غير مصرح بها).
   ===================================================================== */
(function () {
  'use strict';
  var MR = (window.MR = window.MR || {});

  /* ---------------- إعدادات ---------------- */
  MR.config = {
    /* false = مرحلة الانتقال: لو Firebase Auth فشل، العميل يقدر يكمل بالوضع القديم.
       غيّرها لـ true بعد ما تنشر قواعد الأمان وتتأكد إن الدخول شغال. */
    requireFirebaseAuth: false,
    /* مرحلة الانتقال: لو Firebase Auth ما اكتملش لحساب المالك (مثلاً لسه ما ضفتش الـ Client ID في Safelist)،
       لوحة التحكم بتفضل شغالة زي زمان بإيميل المالك. ده تحكم في الواجهة بس — مش حماية.
       الحماية الحقيقية = قواعد قاعدة البيانات + Firebase Auth. بيتقفل تلقائياً لما requireFirebaseAuth = true. */
    legacyAdminFallback: true,
    /* ملاحظة: الإيميلات دي مش سر. بتُستخدم لتحديد صلاحية المالك في الواجهة،
       ونفس الإيميلات مكتوبة في القواعد (الخادم هو اللي بيحكم). */
    ownerEmails: ['mrstore010011@gmail.com', 'mohandalamary806@gmail.com'],
    writeTimeoutMs: 12000,
    readTimeoutMs: 8000,
    outboxKey: 'mrstore_outbox_v1'
  };

  /* ---------------- منع حقن HTML ---------------- */
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
  MR.esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) { return ESC[c]; });
  };
  /* رابط صورة/صفحة آمن: https أو data:image أو مسار نسبي فقط */
  MR.safeUrl = function (u, fallback) {
    var s = String(u == null ? '' : u).trim();
    if (/^https:\/\//i.test(s)) return s;
    if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[a-z0-9+/=\s]+$/i.test(s)) return s;
    if (/^(\.\/|\/)?[\w\-./%]+$/.test(s) && !/^(javascript|data|vbscript):/i.test(s)) return s;
    return fallback == null ? '' : fallback;
  };
  /* لون آمن (hex فقط) للـ style */
  MR.hex = function (v, fb) { var s = String(v == null ? '' : v).trim(); return /^#[0-9a-f]{3,8}$/i.test(s) ? s : (fb || '#999999'); };
  /* قيمة آمنة لتوضع كـ argument داخل onclick="fn('...')" */
  MR.jsArg = function (v) {
    return MR.esc(JSON.stringify(String(v == null ? '' : v)));
  };
  /* رقم آمن (للمعرفات اللي المفروض تبقى أرقام) */
  MR.num = function (v, d) { var n = Number(v); return isFinite(n) ? n : (d == null ? 0 : d); };

  /* فك Payload التوكن للعرض فقط (الاسم/الصورة). مش دليل هوية ولا صلاحية.
     بيدعم العربي (UTF-8) بدل atob المجرد اللي بيبوّظ الحروف. */
  MR.decodeJwt = function (jwt) {
    var b = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    var bin = atob(b), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder('utf-8').decode(bytes));
  };

  /* ---------------- أدوات عامة ---------------- */
  MR.withTimeout = function (p, ms, label) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () {
        var e = new Error((label || 'operation') + ' timed out');
        e.code = 'mr/timeout';
        reject(e);
      }, ms || MR.config.writeTimeoutMs);
      Promise.resolve(p).then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  };
  MR.uuid = function () {
    var a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  };
  MR.emailKey = function (email) {
    return String(email || '').replace(/\./g, '_').replace(/@/g, '__at__');
  };
  var listeners = {};
  MR.on = function (ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); };
  MR.emit = function (ev, data) { (listeners[ev] || []).slice().forEach(function (cb) { try { cb(data); } catch (e) { console.error(e); } }); };

  /* نافذة بسيطة قابلة لإعادة الاستخدام (حفظ/إلغاء) */
  MR.modal = function (title, bodyHTML, onSave, saveLabel) {
    var old = document.getElementById('mrAdmModal'); if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'mrAdmModal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:14px;';
    wrap.innerHTML = '<div style="background:var(--paper,#fff);color:var(--ink,#222);border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.35);">' +
      '<h3 style="margin:0 0 12px;font-weight:800;">' + MR.esc(title) + '</h3><div id="mrAdmBody">' + bodyHTML + '</div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;"><button class="btn btn-outline btn-sm" id="mrAdmCancel">إلغاء</button>' +
      (onSave ? '<button class="btn btn-primary btn-sm" id="mrAdmSave">' + MR.esc(saveLabel || 'حفظ') + '</button>' : '') + '</div></div>';
    document.body.appendChild(wrap);
    document.getElementById('mrAdmCancel').onclick = function () { wrap.remove(); };
    wrap.addEventListener('click', function (e) { if (e.target === wrap) wrap.remove(); });
    if (onSave) document.getElementById('mrAdmSave').onclick = async function () { var b = document.getElementById('mrAdmSave'); b.disabled = true; var ok = false; try { ok = await onSave(wrap); } catch (e) { console.error(e); } b.disabled = false; if (ok !== false) wrap.remove(); };
    return wrap;
  };

  /* ---------------- حالة المزامنة ---------------- */
  var sync = (MR.sync = { state: 'idle', pending: 0, online: true, lastError: null, lastDataAt: null, _t: null });
  function pill() {
    var el = document.getElementById('mrSyncPill');
    if (el) return el;
    if (!document.body) return null;
    el = document.createElement('div');
    el.id = 'mrSyncPill';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:99999;' +
      'padding:6px 14px;border-radius:999px;font:700 12px/1.4 Tajawal,system-ui,sans-serif;color:#fff;display:none;max-width:90vw;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:auto;cursor:default;text-align:center;';
    document.body.appendChild(el);
    return el;
  }
  var LABELS = {
    saving: { ar: 'جاري الحفظ…', en: 'Saving…', bg: '#5366DF' },
    saved: { ar: 'تم الحفظ ✓', en: 'Saved ✓', bg: '#2E7D4F' },
    failed: { ar: 'تعذر الحفظ — اضغط لإعادة المحاولة', en: 'Save failed — tap to retry', bg: '#B3261E' },
    offline: { ar: 'أنت غير متصل بالإنترنت', en: 'You are offline', bg: '#6B5B2E' }
  };
  function lang() { return (window.MR && MR.lang) ? MR.lang() : (localStorage.getItem('mrstore_language') || 'ar'); }
  function renderSync() {
    var el = pill(); if (!el) return;
    var st = sync.state;
    if (!sync.online && st !== 'failed') st = 'offline';
    if (st === 'idle') { el.style.display = 'none'; return; }
    var L = LABELS[st]; if (!L) { el.style.display = 'none'; return; }
    el.textContent = L[lang()] || L.ar;
    el.style.background = L.bg;
    el.style.display = 'block';
    el.onclick = st === 'failed' ? function () { MR.emit('sync:retry'); } : null;
    el.style.cursor = st === 'failed' ? 'pointer' : 'default';
  }
  sync.set = function (s) {
    sync.state = s; renderSync();
    clearTimeout(sync._t);
    if (s === 'saved') sync._t = setTimeout(function () { if (sync.state === 'saved') { sync.state = 'idle'; renderSync(); } }, 2000);
  };
  sync.touch = function () { sync.lastDataAt = Date.now(); MR.emit('sync:data', sync.lastDataAt); };
  /* اتبع أي كتابة: بتحدّث الحالة وتعيد رمي الخطأ (مفيش خطأ بيتبلع) */
  MR.track = function (promise, label) {
    sync.pending++; sync.set('saving');
    return Promise.resolve(promise).then(function (v) {
      sync.pending = Math.max(0, sync.pending - 1);
      if (sync.pending === 0) sync.set('saved');
      return v;
    }, function (e) {
      sync.pending = Math.max(0, sync.pending - 1);
      sync.lastError = { label: label || '', code: e && e.code, message: e && e.message, at: Date.now() };
      sync.set('failed');
      throw e;
    });
  };
  /* استنى لحد ما الاتصال يرجع (أو ينتهي الوقت) — بترجع true لو متصل */
  MR.waitOnline = function (ms) {
    return new Promise(function (resolve) {
      if (sync.online) return resolve(true);
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(false); } }, ms || 2500);
      MR.on('net:online', function () { if (!done) { done = true; clearTimeout(t); resolve(true); } });
    });
  };
  MR.watchConnection = function () {
    try {
      firebase.database().ref('.info/connected').on('value', function (s) {
        sync.online = s.val() !== false;
        renderSync();
        MR.emit(sync.online ? 'net:online' : 'net:offline');
      });
    } catch (e) { /* no-op */ }
    window.addEventListener('online', function () { sync.online = true; renderSync(); MR.emit('net:online'); });
    window.addEventListener('offline', function () { sync.online = false; renderSync(); MR.emit('net:offline'); });
  };

  /* ---------------- طابور إعادة الإرسال (Outbox) ----------------
     بيحفظ العمليات الحساسة (زي الطلب) على الجهاز لحد ما يتأكد حفظها فعلاً.
     كل عملية ليها معرّف ثابت، فإعادة الإرسال مبتعملش طلب مكرر. */
  var outbox = (MR.outbox = {});
  function readBox() { try { return JSON.parse(localStorage.getItem(MR.config.outboxKey)) || []; } catch (e) { return []; } }
  function writeBox(a) { try { localStorage.setItem(MR.config.outboxKey, JSON.stringify(a)); } catch (e) { /* ممتلئ */ } }
  outbox.list = readBox;
  outbox.add = function (kind, id, payload) {
    var a = readBox().filter(function (x) { return !(x.kind === kind && x.id === id); });
    a.push({ kind: kind, id: id, payload: payload, at: Date.now(), attempts: 0 });
    writeBox(a);
  };
  outbox.remove = function (kind, id) { writeBox(readBox().filter(function (x) { return !(x.kind === kind && x.id === id); })); };
  outbox.has = function (kind, id) { return readBox().some(function (x) { return x.kind === kind && x.id === id; }); };
  outbox.bump = function (kind, id) { var a = readBox(); a.forEach(function (x) { if (x.kind === kind && x.id === id) x.attempts++; }); writeBox(a); };

  /* ---------------- Firebase Authentication + الصلاحيات ---------------- */
  /* الأدوار: owner > manager > (orders | inventory | support) */
  var PERMS = {
    owner: ['*'],
    manager: ['orders', 'inventory', 'products', 'coupons', 'reviews', 'support', 'reports', 'shipping', 'campaigns', 'content'],
    orders: ['orders', 'support'],
    inventory: ['inventory'],
    support: ['support', 'reviews', 'orders.read']
  };
  var auth = (MR.auth = { user: null, uid: null, email: null, role: null, claims: {}, ready: null, enabled: false });
  var readyResolve;
  auth.ready = new Promise(function (r) { readyResolve = r; });

  /* ---- وضع الانتقال (بدون Firebase Auth): المالك بإيميله زي النسخة القديمة ---- */
  function localUser() { try { return JSON.parse(localStorage.getItem('mrstore_user_data')); } catch (e) { return null; } }
  function legacyRole() {
    if (!MR.config.legacyAdminFallback || MR.config.requireFirebaseAuth || auth.uid) return null;
    var u = localUser(), em = u && String(u.email || '').toLowerCase();
    return em && MR.config.ownerEmails.indexOf(em) > -1 ? 'owner' : null;
  }
  MR.legacyAdminFor = function (email, hasFirebaseUser) {
    return !!(MR.config.legacyAdminFallback && !MR.config.requireFirebaseAuth && !hasFirebaseUser && MR.config.ownerEmails.indexOf(String(email || '').toLowerCase()) > -1);
  };
  MR.role = function () { return auth.role || legacyRole(); };
  MR.isLegacyAdmin = function () { return !auth.role && !!legacyRole(); };
  MR.who = function () { var u = localUser(); return auth.email || (u && u.email) || null; };   /* لحقول "by" في السجلات */
  MR.adminEmail = function () { return MR.isAdmin() ? MR.who() : null; };
  MR.can = function (perm) {
    var r = MR.role(); if (!r) return false;
    var list = PERMS[r] || [];
    return list.indexOf('*') > -1 || list.indexOf(perm) > -1;
  };
  MR.isAdmin = function () { return !!MR.role(); };
  MR.userKey = function (email) { return auth.uid || MR.emailKey(email); };

  async function resolveRole(user) {
    var role = null, claims = {};
    try {
      var tr = await user.getIdTokenResult();
      claims = tr.claims || {};
      var em = String(claims.email || user.email || '').toLowerCase();
      var verified = claims.email_verified === true || user.emailVerified === true;
      if (claims.role && PERMS[claims.role]) role = claims.role;
      else if (claims.admin === true) role = 'manager';
      if (!role && verified && MR.config.ownerEmails.indexOf(em) > -1) role = 'owner';
      if (!role) {
        try {
          var snap = await firebase.database().ref('staff/' + user.uid + '/role').once('value');
          var v = snap.val(); if (v && PERMS[v]) role = v;
        } catch (e) { /* مفيش صلاحية قراءة = مش موظف */ }
      }
    } catch (e) { console.warn('MR role check failed', e && e.code); }
    auth.claims = claims;
    return role;
  }

  async function onUser(user) {
    auth.user = user || null;
    auth.uid = user ? user.uid : null;
    auth.email = user ? (user.email || null) : null;
    auth.role = user ? await resolveRole(user) : null;
    readyResolve();
    MR.emit('auth:changed', { uid: auth.uid, email: auth.email, role: auth.role });
  }

  auth.init = function () {
    if (!window.firebase || !firebase.auth) { auth.enabled = false; readyResolve(); return; }
    auth.enabled = true;
    firebase.auth().onAuthStateChanged(function (u) { onUser(u); });
  };

  auth.signInWithGoogleIdToken = async function (idToken) {
    if (!auth.enabled) return null;
    try {
      var cred = firebase.auth.GoogleAuthProvider.credential(idToken);
      var res = await firebase.auth().signInWithCredential(cred);
      try { localStorage.removeItem('mrstore_fbauth_err'); } catch (e2) { /* no-op */ }
      await onUser(res.user);
      return res.user;
    } catch (e) {
      console.warn('MR: Firebase Auth (Google) failed:', e && e.code, e && e.message);
      auth.lastError = e;
      try { localStorage.setItem('mrstore_fbauth_err', String((e && e.code) || 'unknown')); } catch (e2) { /* no-op */ }
      return null;
    }
  };
  auth.signUpEmail = async function (email, password, name) {
    var res = await firebase.auth().createUserWithEmailAndPassword(email, password);
    try { if (name) await res.user.updateProfile({ displayName: name }); } catch (e) { /* no-op */ }
    await onUser(res.user);
    return res.user;
  };
  auth.signInEmail = async function (email, password) {
    var res = await firebase.auth().signInWithEmailAndPassword(email, password);
    await onUser(res.user);
    return res.user;
  };
  auth.resetPassword = function (email) { return firebase.auth().sendPasswordResetEmail(email); };
  auth.signOut = async function () {
    try { if (auth.enabled) await firebase.auth().signOut(); } catch (e) { /* no-op */ }
    auth.user = null; auth.uid = null; auth.email = null; auth.role = null;
  };
  /* ---------------- سجل نشاط الإدارة (append-only، الموظف العادي مينفعش يعدّله) ---------------- */
  MR.activity = function (action, target, detail) {
    try {
      if (!MR.isAdmin() || !window.firebase) return;
      var ref = firebase.database().ref('activityLog').push();
      ref.set({ ts: Date.now(), by: MR.who(), uid: auth.uid || null, role: MR.role() || null, action: String(action), target: target == null ? null : String(target).slice(0, 120), detail: detail || null }).catch(function () {});
    } catch (e) { /* السجل مش لازم يوقف العملية الأصلية */ }
  };

  /* ---------------- رفع الصور على Firebase Storage (بدل Base64 في قاعدة البيانات) ----------------
     بنضغط الصورة، نرفعها، ونخزّن الرابط بس. لو Storage مش مفعّل/مش مسموح → بنرجع للطريقة القديمة (Base64) من غير ما نكسر حاجة. */
  var images = (MR.images = {});
  images.enabled = function () { try { return !!(window.firebase && firebase.storage && auth.uid); } catch (e) { return false; } };
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  images.toBlob = async function (src, maxDim, quality) {
    var img = await loadImg(src), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, maxDim / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('toBlob failed')); }, 'image/jpeg', quality || 0.82); });
  };
  images.uploadBlob = async function (blob, path) {
    var ref = firebase.storage().ref(path);
    await ref.put(blob, { contentType: 'image/jpeg', cacheControl: 'public,max-age=31536000' });
    return ref.getDownloadURL();
  };
  images.uploadDataUrl = async function (dataUrl, path, maxDim, q) { return images.uploadBlob(await images.toBlob(dataUrl, maxDim || 1200, q), path); };
  images.uploadFile = async function (file, path, maxDim, q) { var u = URL.createObjectURL(file); try { return await images.uploadBlob(await images.toBlob(u, maxDim || 1200, q), path); } finally { URL.revokeObjectURL(u); } };
  var isData = function (s) { return typeof s === 'string' && /^data:image\//i.test(s); };
  /* بيجهّز صور منتج: الرئيسية + الإضافية + thumbnail للكروت. بيرجع نفس الشكل لكن بروابط. */
  images.prepareProduct = async function (pid, p) {
    var out = { img: p.img, thumb: p.thumb || null, images: (p.images || []).slice(), uploaded: false, failed: false };
    if (!images.enabled()) { out.failed = !!(isData(p.img) || out.images.some(isData)); return out; }
    try {
      var base = 'products/' + pid + '/' + Date.now().toString(36);
      if (isData(p.img)) { out.img = await images.uploadDataUrl(p.img, base + '_main.jpg', 1200, 0.82); out.thumb = await images.uploadDataUrl(p.img, base + '_thumb.jpg', 400, 0.75); out.uploaded = true; }
      for (var i = 0; i < out.images.length; i++) if (isData(out.images[i])) { out.images[i] = await images.uploadDataUrl(out.images[i], base + '_x' + i + '.jpg', 1200, 0.82); out.uploaded = true; }
    } catch (e) { console.warn('MR.images: upload failed, keeping inline images', e && e.code); out = { img: p.img, thumb: p.thumb || null, images: (p.images || []).slice(), uploaded: false, failed: true }; }
    return out;
  };

  /* ---------------- بروفايل المستخدم (مفتاحه uid، مع ترحيل تلقائي من القديم) ----------------
     القديم كان بالإيميل: userProfiles/{emailKey}. الجديد: userProfiles/{uid}.
     أول مرة بعد تفعيل Firebase Auth بننسخ بيانات المستخدم القديمة (من غير passwordHash). */
  var profile = (MR.profile = {});
  function rdb() { return firebase.database(); }
  profile.load = async function (email) {
    var k = MR.userKey(email), lk = MR.emailKey(email), out = null;
    try { var s = await rdb().ref('userProfiles/' + k).once('value'); if (s.exists()) out = s.val(); } catch (e) { /* no-op */ }
    if (!out) { try { var u = await rdb().ref('users/' + k).once('value'); if (u.exists()) out = u.val(); } catch (e) { /* no-op */ } }
    if (!out && k !== lk) {
      var legacy = {};
      try { var a = await rdb().ref('users/' + lk).once('value'); if (a.exists()) legacy = Object.assign(legacy, a.val()); } catch (e) { /* no-op */ }
      try { var b = await rdb().ref('userProfiles/' + lk).once('value'); if (b.exists()) legacy = Object.assign(legacy, b.val()); } catch (e) { /* no-op */ }
      delete legacy.passwordHash;
      if (Object.keys(legacy).length) {
        out = legacy;
        legacy.uid = k;
        rdb().ref('userProfiles/' + k).update(legacy).catch(function () {});
        rdb().ref('users/' + k).update({ name: legacy.name || null, email: email, picture: legacy.picture || null, frame: legacy.frame || null, createdAt: legacy.createdAt || Date.now(), uid: k }).catch(function () {});
      }
    }
    return out;
  };

  /* رسائل أخطاء Firebase Auth بالعربي */
  auth.explain = function (e) {
    var c = (e && e.code) || '';
    var m = {
      'auth/email-already-in-use': 'البريد ده مسجل قبل كده، سجّل دخولك.',
      'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
      'auth/weak-password': 'كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل.',
      'auth/wrong-password': 'كلمة المرور غلط، جرّب تاني.',
      'auth/user-not-found': 'البريد الإلكتروني غير مسجل. أنشئ حساباً جديداً أولاً.',
      'auth/too-many-requests': 'محاولات كتير. استنى شوية وجرّب تاني.',
      'auth/network-request-failed': 'مفيش اتصال بالإنترنت.',
      'auth/operation-not-allowed': 'تسجيل الدخول بالبريد غير مفعّل في Firebase.'
    };
    return m[c] || 'حدث خطأ، تحقق من الاتصال وحاول مرة تانية.';
  };
})();
