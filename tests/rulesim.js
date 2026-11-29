/* محاكي مبسّط لقواعد Firebase Realtime Database (للتحقق المحلي فقط).
   بينفّذ: .read/.write/.validate مع التسلسل (cascade) والمتغيرات $x و data/newData/root/auth/query/now.
   مش بديل عن Emulator الرسمي، لكنه بيمسك أخطاء المنطق في قواعدنا. */
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const seg = p => String(p || '').split('/').filter(Boolean);
function getAt(tree, path) { let n = tree; for (const k of seg(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
function setAt(tree, path, val) {
  const ks = seg(path); if (!ks.length) return val == null ? {} : clone(val);
  let n = tree; for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {}; n = n[ks[i]]; }
  if (val == null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = clone(val);
  return tree;
}
function prune(n) { if (n && typeof n === 'object') for (const k of Object.keys(n)) { prune(n[k]); if (n[k] && typeof n[k] === 'object' && !Object.keys(n[k]).length) delete n[k]; } return n; }
class RS {  // RuleDataSnapshot
  constructor(tree, path) { this.t = tree; this.p = seg(path); }
  get raw() { return getAt(this.t, this.p.join('/')); }
  val() { const r = this.raw; return r === null || r === undefined ? null : (typeof r === 'object' ? r : r); }
  exists() { return this.raw != null; }
  child(c) { if (typeof c !== 'string') throw new Error('RULES TYPE ERROR: child() needs a string, got ' + typeof c); return new RS(this.t, this.p.concat(seg(c)).join('/')); }
  parent() { if (!this.p.length) throw new Error('RULES ERROR: parent() of root'); return new RS(this.t, this.p.slice(0, -1).join('/')); }
  hasChild(c) { return this.child(c).exists(); }
  hasChildren(a) { const r = this.raw; if (!r || typeof r !== 'object') return false; return (a || Object.keys(r)).every(k => r[k] != null); }
  isNumber() { return typeof this.raw === 'number'; } isString() { return typeof this.raw === 'string'; } isBoolean() { return typeof this.raw === 'boolean'; }
  getPriority() { return null; }
}
// string helpers RTDB supports
function patchString() {
  const proto = String.prototype;
  if (!proto.__rtdb) { Object.defineProperty(proto, '__rtdb', { value: true });
    const origReplace = proto.replace; Object.defineProperty(proto, 'replace', { value: function (a, b) { return typeof a === 'string' ? this.split(a).join(b) : origReplace.call(this, a, b); }, configurable: true, writable: true }); }
}
function evalExpr(expr, env) {
  if (typeof expr === 'boolean') return expr;
  const names = Object.keys(env);
  const code = String(expr).replace(/\$([A-Za-z_]\w*)/g, '__w_$1');
  try { return !!new Function(...names, '"use strict"; return (' + code + ');')(...names.map(n => env[n])); }
  catch (e) { if (/RULES/.test(e.message)) throw e; (global.__ruleErrors = global.__ruleErrors || []).push(e.message + ' :: ' + code.slice(0, 90)); return false; }   // RTDB: a runtime error in an expression = false
}
function makeSim(rules) {
  const R = rules.rules || rules;
  function base(authInfo, oldTree, newTree, vars, path, query) {
    const auth = authInfo ? { uid: authInfo.uid, token: Object.assign({}, authInfo.token) } : null;
    const env = { auth, root: new RS(oldTree, ''), data: new RS(oldTree, path), newData: new RS(newTree, path), now: Date.now(), query: query || {} };
    Object.keys(vars).forEach(k => { env['__w_' + k] = vars[k]; });
    return env;
  }
  // collect rule nodes along path; returns [{node, vars, path}] from root downward
  function chain(pathSegs) {
    const out = []; let node = R, vars = {}, cur = [];
    out.push({ node, vars: { ...vars }, path: '' });
    for (const s of pathSegs) {
      let next = node && node[s];
      if (next === undefined || typeof next !== 'object') { const w = node && Object.keys(node).find(k => k.startsWith('$')); if (w) { vars[w.slice(1)] = s; next = node[w]; } else next = null; }
      cur.push(s); node = next; if (!node) { out.push(null); break; }
      out.push({ node, vars: { ...vars }, path: cur.join('/') });
    }
    return out;
  }
  function checkRule(kind, pathSegs, auth, oldTree, newTree, query) {
    const ch = chain(pathSegs);
    for (const c of ch) { if (!c) break; const r = c.node['.' + kind]; if (r === undefined) continue; if (evalExpr(r, base(auth, oldTree, newTree, c.vars, c.path, query))) return true; }
    return false;
  }
  function validateDown(ruleNode, vars, path, auth, oldTree, newTree) {
    const nv = getAt(newTree, path); if (nv == null) return null;
    if (ruleNode['.validate'] !== undefined && !evalExpr(ruleNode['.validate'], base(auth, oldTree, newTree, vars, path))) return 'validate failed at /' + path;
    if (typeof nv === 'object') for (const k of Object.keys(nv)) {
      let child = ruleNode[k], v2 = vars;
      if (!child || typeof child !== 'object') { const w = Object.keys(ruleNode).find(x => x.startsWith('$')); if (w) { child = ruleNode[w]; v2 = { ...vars, [w.slice(1)]: k }; } else child = null; }
      if (child) { const r = validateDown(child, v2, path ? path + '/' + k : k, auth, oldTree, newTree); if (r) return r; }
    }
    return null;
  }
  function validateAt(path, auth, oldTree, newTree) {
    // validate rules apply at the written path and its descendants
    const ch = chain(seg(path)); const last = ch[ch.length - 1]; if (!last) return null;
    return validateDown(last.node, last.vars, path, auth, oldTree, newTree);
  }
  return {
    checkWrite(tree, updates, auth) {
      patchString();
      let nt = clone(tree) || {};
      for (const p of Object.keys(updates)) nt = setAt(nt, p, updates[p]); prune(nt);
      for (const p of Object.keys(updates)) {
        if (!checkRule('write', seg(p), auth, tree, nt)) return 'write denied at /' + p;
        const v = validateAt(p, auth, tree, nt); if (v) return v;
      }
      return null;
    },
    checkRead(tree, path, auth, query) { patchString(); return checkRule('read', seg(path), auth, tree, tree, query) ? null : 'read denied at /' + path; }
  };
}
module.exports = { makeSim };
