/* In-memory Firebase 8 (compat) mock for offline testing. Served in place of gstatic scripts. */
(function(){
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  let _mode = 'online';
  const state = window.__fb = {
    tree: {}, rules: false, denied: [], latency: 0, denyPaths: [], log: [], listeners: [], auth: { user: null, accounts: {} },
    authListeners: [], failGoogleCredential: false
  };
  Object.defineProperty(state, 'mode', { get(){ return _mode; }, set(v){ _mode = v; setTimeout(()=>notify(),0); }, enumerable: true });
  const seg = p => String(p||'').split('/').filter(Boolean);
  function getAt(path){ if (path === '.info/connected') return state.mode !== 'offline'; let n = state.tree; for (const k of seg(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
  function setAt(path, val){
    const ks = seg(path);
    if (!ks.length) { state.tree = val == null ? {} : clone(val); return; }
    let n = state.tree;
    for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {}; n = n[ks[i]]; }
    const last = ks[ks.length-1];
    if (val == null) delete n[last]; else n[last] = clone(val);
    prune(state.tree);
  }
  function prune(n){ if (n && typeof n === 'object') { for (const k of Object.keys(n)) { prune(n[k]); if (n[k] && typeof n[k]==='object' && !Object.keys(n[k]).length) delete n[k]; } } }
  function normalize(v){ // arrays -> objects (like RTDB storage)
    if (Array.isArray(v)) { const o = {}; v.forEach((x,i)=>{ if (x != null) o[i] = normalize(x); }); return o; }
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (v[k] != null) o[k] = normalize(v[k]); return o; }
    return v;
  }
  function toVal(n){ // objects with dense int keys -> arrays (like RTDB)
    if (n && typeof n === 'object') {
      const keys = Object.keys(n); const out = {};
      keys.forEach(k => out[k] = toVal(n[k]));
      if (keys.length && keys.every(k => /^\d+$/.test(k))) {
        const max = Math.max(...keys.map(Number));
        if (max < keys.length * 2) { const arr = []; for (let i = 0; i <= max; i++) arr.push(out[i] === undefined ? null : out[i]); return arr; }
      }
      return out;
    }
    return n;
  }
  function Snap(path, raw){ this._path = path; this._raw = raw; this.key = seg(path).pop() || null; }
  Snap.prototype.exists = function(){ return this._raw != null; };
  Snap.prototype.val = function(){ return this._raw == null ? null : clone(toVal(this._raw)); };
  Snap.prototype.child = function(p){ return new Snap(this._path + '/' + p, (function(r,ks){ for (const k of ks){ if (r==null||typeof r!=='object') return null; r = r[k]; } return r===undefined?null:r; })(this._raw, seg(p))); };
  Snap.prototype.forEach = function(cb){ if (this._raw && typeof this._raw === 'object') { for (const k of Object.keys(this._raw)) { if (cb(new Snap(this._path+'/'+k, this._raw[k])) === true) break; } } return false; };
  Snap.prototype.numChildren = function(){ return this._raw && typeof this._raw==='object' ? Object.keys(this._raw).length : 0; };
  const delay = ms => new Promise(r => setTimeout(r, ms));
  function denied(path){ return state.denyPaths.some(d => path === d || path.startsWith(d + '/') || d.startsWith(path + '/')); }
  function authInfo(){ const u = state.auth.user; return u ? { uid: u.uid, token: Object.assign({ email: u.email, email_verified: u.emailVerified !== false }, (state.auth.claims || {})[u.email] || {}) } : null; }
  async function ruleWrite(updates){
    if (!state.rules || !window.__rsWrite) return;
    const err = await window.__rsWrite(JSON.stringify(state.tree), JSON.stringify(updates), JSON.stringify(authInfo()));
    if (err) { state.denied.push(err); const e = new Error('PERMISSION_DENIED: ' + err); e.code = 'PERMISSION_DENIED'; throw e; }
  }
  async function ruleRead(path, query){
    if (!state.rules || !window.__rsRead || path.startsWith('.info')) return null;
    const err = await window.__rsRead(JSON.stringify(state.tree), path, JSON.stringify(authInfo()), JSON.stringify(query || {}));
    if (err) { state.denied.push(err); return err; } return null;
  }
  async function gate(kind, paths){
    state.log.push({ kind, paths: clone(paths), t: Date.now() });
    if (state.latency) await delay(state.latency);
    if (state.hang) { await new Promise(res => { const iv = setInterval(()=>{ if (!state.hang) { clearInterval(iv); res(); } }, 50); }); }
    if (state.mode === 'offline') { await new Promise(res => { const iv = setInterval(()=>{ if (state.mode !== 'offline') { clearInterval(iv); res(); } }, 50); }); }
    if (state.mode === 'deny' || paths.some(denied)) { const e = new Error('PERMISSION_DENIED: Permission denied'); e.code = 'PERMISSION_DENIED'; throw e; }
  }
  function listenerRaw(l){ const raw = getAt(l.path); return l.filter ? l.filter(raw) : raw; }
  function notify(){
    state.listeners.slice().forEach(l => {
      const raw = listenerRaw(l); const s = JSON.stringify(raw);
      if (s !== l.last) { l.last = s; setTimeout(() => { try { l.cb(new Snap(l.path, clone(raw))); } catch(e){ console.error(e); } }, 0); }
    });
  }
  function Ref(path){ this.path = seg(path).join('/'); this.key = seg(path).pop() || null; }
  Ref.prototype.child = function(p){ return new Ref(this.path + '/' + p); };
  Object.defineProperty(Ref.prototype, 'parent', { get(){ const s = seg(this.path); s.pop(); return new Ref(s.join('/')); } });
  Ref.prototype.once = function(ev){ const self = this; return (async()=>{ if (state.latency) await delay(state.latency); if (state.mode==='offline') await new Promise(()=>{}); const re = await ruleRead(self.path); if (re) { const e = new Error('PERMISSION_DENIED: ' + re); e.code = 'PERMISSION_DENIED'; throw e; } return new Snap(self.path, clone(getAt(self.path))); })(); };
  Ref.prototype.on = function(ev, cb, errCb){ if (state.rules && window.__rsRead && !this.path.startsWith('.info')) { const self = this; ruleRead(this.path).then(re => { if (re) { if (errCb) errCb(Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' })); } else Ref.prototype.__on.call(self, ev, cb, errCb); }); return cb; } return Ref.prototype.__on.call(this, ev, cb, errCb); };
  Ref.prototype.__on = function(ev, cb, errCb){ const l = { path: this.path, cb, last: null }; if (denied(this.path) && state.mode !== 'offline') { if (errCb) setTimeout(()=>errCb(Object.assign(new Error('PERMISSION_DENIED'),{code:'PERMISSION_DENIED'})),0); return cb; } l.last = JSON.stringify(listenerRaw(l)); state.listeners.push(l); setTimeout(()=>cb(new Snap(this.path, clone(listenerRaw(l)))), 0); return cb; };
  Ref.prototype.orderByChild = function(c){ return new Query(this.path, c); };
  function Query(path, child, eq){ this.path = path; this.child = child; this.eq = eq; this.hasEq = arguments.length > 2; }
  Query.prototype.equalTo = function(v){ return new Query(this.path, this.child, v); };
  Query.prototype._f = function(){ const c = this.child, e = this.eq, h = this.hasEq; return raw => { if (raw == null || typeof raw !== 'object') return null; const o = {}; for (const k of Object.keys(raw)) { const v = raw[k] && raw[k][c]; if (!h || v === e) o[k] = raw[k]; } return Object.keys(o).length ? o : null; }; };
  Query.prototype.once = async function(){ if (state.latency) await delay(state.latency); { const re = await ruleRead(this.path, { orderByChild: this.child, equalTo: this.eq }); if (re) { const e = new Error('PERMISSION_DENIED: ' + re); e.code = 'PERMISSION_DENIED'; throw e; } } if (denied(this.path)) throw Object.assign(new Error('PERMISSION_DENIED'),{code:'PERMISSION_DENIED'}); return new Snap(this.path, clone(this._f()(getAt(this.path)))); };
  Query.prototype.on = function(ev, cb, errCb){ if (state.rules && window.__rsRead) { const self = this; ruleRead(this.path, { orderByChild: this.child, equalTo: this.eq }).then(re => { if (re) { if (errCb) errCb(Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' })); } else Query.prototype.__on.call(self, ev, cb, errCb); }); return cb; } return Query.prototype.__on.call(this, ev, cb, errCb); };
  Query.prototype.__on = function(ev, cb, errCb){ const f = this._f(); const l = { path: this.path, cb, filter: f, last: null, q: this }; if (denied(this.path)) { if (errCb) setTimeout(()=>errCb(Object.assign(new Error('PERMISSION_DENIED'),{code:'PERMISSION_DENIED'})),0); return cb; } l.last = JSON.stringify(listenerRaw(l)); state.listeners.push(l); setTimeout(()=>cb(new Snap(this.path, clone(listenerRaw(l)))), 0); return cb; };
  Query.prototype.off = function(ev, cb){ state.listeners = state.listeners.filter(l => !(l.q === this && (!cb || l.cb === cb))); };
  Ref.prototype.off = function(ev, cb){ state.listeners = state.listeners.filter(l => !(l.path === this.path && !l.q && (!cb || l.cb === cb))); };
  Ref.prototype.set = async function(v){ await gate('set', [this.path]); await ruleWrite({ [this.path]: normalize(v) === undefined ? null : normalize(v) }); setAt(this.path, normalize(v)); notify(); };
  Ref.prototype.remove = async function(){ await gate('remove', [this.path]); await ruleWrite({ [this.path]: null }); setAt(this.path, null); notify(); };
  Ref.prototype.update = async function(obj){
    const full = {}; for (const k of Object.keys(obj)) full[seg(this.path + '/' + k).join('/')] = obj[k];
    await gate('update', Object.keys(full));
    { const u = {}; for (const p of Object.keys(full)) u[p] = full[p] === undefined ? null : normalize(full[p]); await ruleWrite(u); }
    if (state.ruleHook) { const r = state.ruleHook(full, state.auth.user); if (r) { const e = new Error('PERMISSION_DENIED: ' + r); e.code='PERMISSION_DENIED'; throw e; } }
    for (const p of Object.keys(full)) setAt(p, normalize(full[p]));
    notify();
  };
  Ref.prototype.push = function(v){ const id = '-M' + Date.now().toString(36) + Math.random().toString(36).slice(2,7); const r = new Ref(this.path + '/' + id); const p = v === undefined ? Promise.resolve(r) : r.set(v).then(()=>r); r.then = undefined; const out = r; out.__p = p; out.then = (a,b)=>p.then(()=>a(r),b); out.catch = b=>p.catch(b); return out; };
  Ref.prototype.transaction = async function(fn){
    await gate('transaction', [this.path]);
    const cur = clone(toVal(getAt(this.path)));
    const next = fn(cur);
    if (next === undefined) return { committed: false, snapshot: new Snap(this.path, clone(getAt(this.path))) };
    await ruleWrite({ [this.path]: normalize(next) });
    setAt(this.path, normalize(next)); notify();
    return { committed: true, snapshot: new Snap(this.path, clone(getAt(this.path))) };
  };
  const db = { ref: p => new Ref(p || '') };
  const dbFn = () => db; dbFn.ServerValue = { TIMESTAMP: { '.sv': 'timestamp' } };
  /* Auth mock */
  function mkUser(email, name, uid){ return { uid: uid || ('uid_' + email.replace(/[^a-z0-9]/gi,'_')), email, displayName: name || null, emailVerified: true,
    getIdToken: async()=> 'tok_'+email, getIdTokenResult: async()=> ({ token:'tok_'+email, claims: Object.assign({ email, email_verified: true }, (state.auth.claims||{})[email] || {}) }),
    updateProfile: async(p)=>{ if (p.displayName) this.displayName = p.displayName; } }; }
  function setUser(u){ state.auth.user = u; state.authListeners.slice().forEach(cb => setTimeout(()=>cb(u),0)); }
  const authObj = {
    get currentUser(){ return state.auth.user; },
    onAuthStateChanged(cb){ state.authListeners.push(cb); setTimeout(()=>cb(state.auth.user),0); return ()=>{ state.authListeners = state.authListeners.filter(x=>x!==cb); }; },
    async signInWithCredential(cred){ if (state.failGoogleCredential) { const e = new Error('audience mismatch'); e.code='auth/invalid-credential'; throw e; }
      let payload = {}; try { payload = JSON.parse(atob(cred.idToken.split('.')[1])); } catch(e) { payload = { email: String(cred.idToken).replace(/^tok_/,''), name: 'Test' }; }
      const u = mkUser(payload.email, payload.name); setUser(u); return { user: u }; },
    async createUserWithEmailAndPassword(email, pass){ if (state.auth.accounts[email]) { const e=new Error('exists'); e.code='auth/email-already-in-use'; throw e; } state.auth.accounts[email] = pass; const u = mkUser(email); setUser(u); return { user: u }; },
    async signInWithEmailAndPassword(email, pass){ if (!(email in state.auth.accounts)) { const e=new Error('nf'); e.code='auth/user-not-found'; throw e; } if (state.auth.accounts[email] !== pass) { const e=new Error('wp'); e.code='auth/wrong-password'; throw e; } const u = mkUser(email); setUser(u); return { user: u }; },
    async signOut(){ setUser(null); },
    async sendPasswordResetEmail(email){ state.log.push({kind:'resetEmail', email}); }
  };
  const authFn = () => authObj; authFn.GoogleAuthProvider = { credential: (idToken) => ({ idToken, providerId:'google.com' }) };
  state.uploads = []; state.storageFail = false;
  const storageFn = () => ({ ref: p => ({ put: async (blob) => { if (state.storageFail) { const e = new Error('unauthorized'); e.code = 'storage/unauthorized'; throw e; } state.uploads.push({ path: p, size: blob.size, type: blob.type }); return {}; }, getDownloadURL: async () => 'https://firebasestorage.googleapis.com/v0/b/mock/o/' + encodeURIComponent(p) + '?alt=media' }) });
  window.firebase = { initializeApp(){ return {}; }, database: dbFn, auth: authFn, storage: storageFn, apps: [{}], SDK_VERSION: 'mock' };
  state.reset = (tree) => { state.tree = normalize(tree || {}); state.log = []; state.listeners = []; notify(); };
  state.seed = (path, v) => { setAt(path, normalize(v)); notify(); };
  state.get = (path) => clone(toVal(getAt(path)));
  state.raw = (path) => clone(getAt(path));
  state.signInAs = (email, name) => setUser(mkUser(email, name));
  state.asObjects = normalize;
  if (window.__RULES_ON) state.rules = true;
  if (window.__SEED_TREE) state.tree = normalize(window.__SEED_TREE);
  if (window.__SEED_AUTH) { const a = window.__SEED_AUTH; state.auth.accounts = a.accounts || {}; state.auth.claims = a.claims || {}; if (a.user) state.auth.user = mkUser(a.user.email, a.user.name); }
})();
