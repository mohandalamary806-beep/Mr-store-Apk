/* تحويل المصفوفات القديمة (products/orders/reviews/coupons بمفاتيح 0,1,2…) لسجل لكل عنصر بمفتاح ثابت.
   نفس زر "ترحيل البيانات" في لوحة الأدمن. خد backup.js الأول!   node migrate-records.js [--apply] */
const { db, APPLY } = require('./_init');
(async () => {
  const plan = { products: 'id', orders: 'id', reviews: 'id', coupons: 'code' }; const upd = {}; let n = 0;
  for (const path of Object.keys(plan)) {
    const snap = await db.ref(path).once('value'); const ex = snap.val() || {};
    snap.forEach(c => { const v = c.val(); if (!v || typeof v !== 'object') return; const nk = String(v[plan[path]] ?? ''); if (!nk || nk === c.key || !/^\d+$/.test(c.key) || ex[nk] !== undefined) return; upd[`${path}/${c.key}`] = null; upd[`${path}/${nk}`] = v; n++; });
  }
  console.log({ APPLY, recordsToMove: n });
  if (APPLY && n) { const keys = Object.keys(upd); for (let i = 0; i < keys.length; i += 200) { const chunk = {}; keys.slice(i, i + 200).forEach(k => chunk[k] = upd[k]); await db.ref().update(chunk); } console.log('تم'); }
  process.exit(0);
})();
