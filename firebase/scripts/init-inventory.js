/* إنشاء inventory/{id}/total من مخزون المنتجات القديم (للي مالوش inventory بس).   node init-inventory.js [--apply] */
const { db, APPLY } = require('./_init');
(async () => {
  const prods = (await db.ref('products').once('value')).val() || {}; const inv = (await db.ref('inventory').once('value')).val() || {}; const upd = {}; let n = 0;
  for (const k of Object.keys(prods)) { const p = prods[k]; if (!p || p.id == null) continue; const id = String(p.id); if (!inv[id]) { upd[`inventory/${id}/total`] = Math.max(0, Number(p.stock) || 0); n++; } }
  console.log({ APPLY, toCreate: n }); if (APPLY && n) await db.ref().update(upd); process.exit(0);
})();
