/* MR Store — Cloud Functions (اختيارية — تحتاج خطة Blaze). غير مجرّبة في بيئة التطوير هنا: اختبرها على الـ Emulator/مشروع تجريبي الأول.
   1) verifyOrder     : بتعيد حساب إجمالي كل طلب جديد على الخادم (الأسعار/الكوبون/الشحن/النقاط) وبتسجّل serverTotal + علامة تلاعب.
   2) notifyStatus    : إشعار Push للعميل لما حالة طلبه تتغير.
   3) notifyWatchers  : إشعار لما سعر منتج ينزل أو يرجع المخزون (للمتابعين).
   4) abandonedCart   : تذكير بالسلة المتروكة (مرة واحدة لكل تغيير في السلة) بعد 24 ساعة.
   الإشعارات بتشتغل لمستخدمي نسخة الأندرويد اللي فيها إضافة Capacitor Push (راجع الدليل). */
const { onValueCreated, onValueUpdated } = require('firebase-functions/v2/database');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.database();

const REGION = 'us-central1';
const val = async p => (await db.ref(p).once('value')).val();

/* ---------- 1) إعادة حساب الطلب ---------- */
exports.verifyOrder = onValueCreated({ ref: '/orders/{key}', region: REGION }, async event => {
  const o = event.data.val(); if (!o) return;
  const notes = [];
  const productsRaw = (await val('products')) || {};
  const products = {}; Object.values(productsRaw).forEach(p => { if (p && p.id != null) products[String(p.id)] = p; });
  let subtotal = 0;
  Object.values(o.items || {}).forEach(it => {
    const p = products[String(it.id)];
    if (!p) { notes.push(`منتج غير موجود: ${it.id}`); return; }
    if (Number(it.price) !== Number(p.price)) notes.push(`سعر "${p.name}" في الطلب ${it.price} ≠ ${p.price}`);
    subtotal += Number(p.price) * Number(it.qty || 0);
  });
  /* كوبون */
  let discount = 0;
  if (o.coupon && o.coupon.code) {
    const cs = (await val('coupons')) || {};
    const c = cs[o.coupon.code] || Object.values(cs).find(x => x && x.code === o.coupon.code);
    if (!c) notes.push(`كوبون غير موجود: ${o.coupon.code}`);
    else {
      if (c.expiry && new Date(c.expiry).getTime() < Number(o.createdAt || o.id)) notes.push('كوبون منتهي');
      if (c.minOrder && subtotal < Number(c.minOrder)) notes.push('أقل من الحد الأدنى للكوبون');
      else discount = c.type === 'fixed' ? Math.min(subtotal, Number(c.amount) || 0) : subtotal * (Number(c.discount) || 0) / 100;
    }
  }
  /* نقاط */
  const pts = (await val('settings/points')) || { redeemValue: 0.5 };
  const pointsDiscount = Math.min(Number(o.pointsUsed || 0) * Number(pts.redeemValue || 0.5), Math.max(0, subtotal - discount));
  /* شحن */
  const sh = await val('settings/shipping'); let shipping = 0;
  if (sh && sh.enabled && !(Number(sh.freeOver) > 0 && subtotal - discount >= Number(sh.freeOver))) {
    const gov = Object.keys(sh.rates || {}).find(g => String(o.city || '').includes(g));
    shipping = gov ? Number(sh.rates[gov]) : Number(sh.defaultPrice || 0);
  }
  const serverTotal = Math.max(0, Math.round((subtotal - discount - pointsDiscount + shipping) * 100) / 100);
  const mismatch = Math.abs(serverTotal - Number(o.total)) > 1;
  if (mismatch) notes.push(`الإجمالي في الطلب ${o.total} ≠ المحسوب ${serverTotal}`);
  await event.data.ref.update({ serverTotal, serverVerified: !mismatch && !notes.length, serverNotes: notes.length ? notes : null, flagged: mismatch || null });
});

/* ---------- أدوات الإشعارات ---------- */
async function tokensOf(uid) { const t = (await val(`fcmTokens/${uid}`)) || {}; return Object.keys(t); }
async function push(uid, title, body) {
  const tokens = await tokensOf(uid); if (!tokens.length) return;
  const res = await admin.messaging().sendEachForMulticast({ tokens, notification: { title, body } });
  res.responses.forEach((r, i) => { if (!r.success && /registration-token-not-registered|invalid-argument/.test(r.error && r.error.code)) db.ref(`fcmTokens/${uid}/${tokens[i]}`).remove(); });
}
const STATUS_AR = { confirming: 'جاري تأكيد طلبك', preparing: 'طلبك قيد التجهيز', shipped: 'تم شحن طلبك 🚚', in_transit: 'تم شحن طلبك 🚚', out_for_delivery: 'طلبك خرج للتوصيل 🛵', delivered: 'تم توصيل طلبك ✅ شكراً لثقتك', cancelled: 'تم إلغاء طلبك' };

/* ---------- 2) إشعار حالة الطلب ---------- */
exports.notifyStatus = onValueUpdated({ ref: '/orders/{key}/status', region: REGION }, async event => {
  const after = event.data.after.val(); if (after === event.data.before.val() || !STATUS_AR[after]) return;
  const uid = await val(`orders/${event.params.key}/uid`); const id = await val(`orders/${event.params.key}/id`);
  if (uid) await push(uid, `طلب #${id}`, STATUS_AR[after]);
});

/* ---------- 3) متابعو السعر/المخزون ---------- */
async function notifyWatchers(pid, title, body) { const w = (await val(`watchers/${pid}`)) || {}; await Promise.all(Object.keys(w).map(uid => push(uid, title, body))); }
exports.priceDrop = onValueUpdated({ ref: '/products/{pid}/price', region: REGION }, async event => {
  const b = Number(event.data.before.val()), a = Number(event.data.after.val()); if (!(a < b)) return;
  const id = await val(`products/${event.params.pid}/id`); const name = await val(`products/${event.params.pid}/name`);
  await notifyWatchers(id ?? event.params.pid, 'نزل السعر 🔔', `${name} بقى ${a} ج.م بدل ${b}`);
});
exports.backInStock = onValueUpdated({ ref: '/inventory/{pid}/total', region: REGION }, async event => {
  if (!(Number(event.data.before.val()) <= 0 && Number(event.data.after.val()) > 0)) return;
  const raw = (await val('products')) || {}; const p = Object.values(raw).find(x => x && String(x.id) === event.params.pid);
  await notifyWatchers(event.params.pid, 'رجع متوفر 🔔', `${p ? p.name : 'منتج'} رجع متوفر دلوقتي`);
});

/* ---------- 4) السلة المتروكة ---------- */
exports.abandonedCart = onSchedule({ schedule: 'every 6 hours', region: REGION }, async () => {
  const metas = (await val('cartMeta')) || {}, now = Date.now();
  for (const uid of Object.keys(metas)) {
    const m = metas[uid]; if (!m || !m.count) continue;
    const age = now - Number(m.updatedAt); if (age < 24 * 3600e3 || age > 72 * 3600e3) continue;
    const last = Number(await val(`cartReminders/${uid}/forCart`)) || 0; if (last === Number(m.updatedAt)) continue;   // مرة واحدة لكل تغيير
    await push(uid, 'عربتك مستنياك 🛍️', `عندك ${m.count} قطعة في العربة — كمّل طلبك قبل ما تخلص الكمية`);
    await db.ref(`cartReminders/${uid}`).set({ forCart: m.updatedAt, sentAt: now });
  }
});
