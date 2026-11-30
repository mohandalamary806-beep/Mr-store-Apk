/* =====================================================================
   MR Store — mr-customer.js  (تجربة العميل: المرحلة 3 + 5)
   الشحن حسب المحافظة • العناوين المحفوظة • الفاتورة • الاستبدال/الاسترجاع • الدعم •
   النقاط • تنبيهات السعر/المخزون • بحث وفلترة • صفوف الصفحة الرئيسية • دليل المقاسات •
   منتجات مشابهة • السياسات • تحسينات الاستخدام.
   ===================================================================== */
(function () {
  'use strict';
  var MRC = (window.MRC = {});
  var esc = MR.esc;
  var $ = function (id) { return document.getElementById(id); };
  var db = function () { return firebase.database(); };
  var uidOr = function () { var u = getUserData(); return MR.auth.uid || (u && u.email ? MR.emailKey(u.email) : null); };
  /* مفتاح العميل: uid لو Firebase Auth شغال، وإلا مفتاح الإيميل (وضع الانتقال) — عشان النقاط والتذاكر تشتغل في الحالتين */
  MRC.myKey = function () { var u = getUserData(); return u && u.email ? MR.userKey(u.email) : (MR.auth.uid || null); };
  MRC.ptKey = function (order) { return order.uid || (order.customerAuthId && /@/.test(order.customerAuthId) ? MR.emailKey(order.customerAuthId) : null); };
  var fmtT = function (ts) { return typeof fmtTs === 'function' ? fmtTs(ts) : new Date(Number(ts)).toLocaleString('ar-EG'); };

  /* ---------------------------------------------------------------
     1) الشحن حسب المحافظة
     --------------------------------------------------------------- */
  var normAr = function (s) { return String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(); };
  MR.shippingFor = function (city, baseAmount) {
    var cfg = MR.shipping;
    if (!cfg || !cfg.enabled) return 0;
    if (Number(cfg.freeOver) > 0 && baseAmount >= Number(cfg.freeOver)) return 0;
    var c = normAr(city), gov = null;
    (window.MRAdmin ? MRAdmin.GOVS : []).forEach(function (g) { if (!gov && c && (c === normAr(g) || c.indexOf(normAr(g)) > -1)) gov = g; });
    var rate = gov && cfg.rates && typeof cfg.rates[gov] === 'number' ? cfg.rates[gov] : Number(cfg.defaultPrice) || 0;
    return rate;
  };

  /* ---------------------------------------------------------------
     2) النقاط والمكافآت (الإدارة هي اللي بتمنح النقاط — العميل بيستبدلها بس)
     --------------------------------------------------------------- */
  var PT_DEFAULT = { enabled: true, earnPerEgp: 10, redeemValue: 0.5, minRedeem: 20 };
  MRC.pointsCfg = function () { return Object.assign({}, PT_DEFAULT, MR.pointsSettings || {}); };
  MRC.balance = 0;
  MRC.usePoints = false;
  MRC.pointsFor = function (amount) { var c = MRC.pointsCfg(); return c.enabled ? Math.floor(Math.max(0, amount) / c.earnPerEgp) : 0; };
  MRC.startPointsListeners = function () {
    var k = MRC.myKey();
    if (!k || MRC._ptRef === k) return;
    if (MRC._ptRef) { try { db().ref('points/' + MRC._ptRef + '/balance').off(); } catch (e) { /* no-op */ } }
    MRC._ptRef = k; MRC.balance = 0;
    db().ref('points/' + k + '/balance').on('value', function (s) { MRC.balance = Number(s.val()) || 0; MRC.renderCheckoutExtras(); }, function () {});
  };
  /* بنحسب أقصى خصم نقاط مسموح وقت الدفع */
  MRC.pointsDiscountFor = function (afterCoupon) {
    var c = MRC.pointsCfg();
    if (!c.enabled || !MRC.usePoints || !MRC.myKey() || MRC.balance < c.minRedeem) return { used: 0, discount: 0 };
    var maxByAmount = Math.floor(afterCoupon / c.redeemValue);
    var used = Math.max(0, Math.min(MRC.balance, maxByAmount));
    return { used: used, discount: Math.round(used * c.redeemValue * 100) / 100 };
  };
  /* ---- منح النقاط/إحصائيات المبيعات عند التسليم (من الإدارة فقط) ---- */
  async function claimOnce(order, flag) {
    var r = await db().ref('orders/' + order._key + '/' + flag).transaction(function (c) { return c ? undefined : true; });
    return r.committed;
  }
  MRC.onDelivered = async function (order) {
    try {
      if (!MR.can('orders') || !order || order.status === 'cancelled') return;
      var pk = MRC.ptKey(order);
      if (pk && await claimOnce(order, 'pointsAwarded')) {
        var n = MRC.pointsFor(Math.max(0, MR.num(order.total) - MR.num(order.shipping)));
        if (n > 0) {
          await db().ref('points/' + pk + '/balance').transaction(function (c) { return (Number(c) || 0) + n; });
          await db().ref('points/' + pk + '/lifetime').transaction(function (c) { return (Number(c) || 0) + n; });
          await db().ref('points/' + pk + '/ledger').push({ ts: Date.now(), delta: n, reason: 'order', orderKey: order._key, orderId: order.id });
        }
      }
      if (await claimOnce(order, 'statsCounted')) {
        for (var i = 0; i < (order.items || []).length; i++) { var it = order.items[i]; await db().ref('productStats/' + it.id + '/sold').transaction(function (c) { return (Number(c) || 0) + MR.num(it.qty); }); }
      }
    } catch (e) { console.warn('onDelivered', e); }
  };
  MRC.onRefund = async function (order) {
    try {
      if (!MR.can('orders') || !order) return;
      var rk = MRC.ptKey(order);
      if (rk && order.pointsAwarded && await claimOnce(order, 'pointsReversed')) {
        var n = MRC.pointsFor(Math.max(0, MR.num(order.total) - MR.num(order.shipping)));
        if (n > 0) { await db().ref('points/' + rk + '/balance').transaction(function (c) { return Math.max(0, (Number(c) || 0) - n); }); await db().ref('points/' + rk + '/ledger').push({ ts: Date.now(), delta: -n, reason: 'refund', orderKey: order._key, orderId: order.id }); }
      }
    } catch (e) { console.warn('onRefund', e); }
  };
  MRC.onCancelled = async function (order) {      /* رجّع النقاط المستخدمة في طلب اتلغى */
    try {
      var ck = order && MRC.ptKey(order);
      if (!MR.can('orders') || !order || !ck || !MR.num(order.pointsUsed)) return;
      if (await claimOnce(order, 'pointsRestored')) {
        await db().ref('points/' + ck + '/balance').transaction(function (c) { return (Number(c) || 0) + MR.num(order.pointsUsed); });
        await db().ref('points/' + ck + '/ledger').push({ ts: Date.now(), delta: MR.num(order.pointsUsed), reason: 'cancel-restore', orderKey: order._key, orderId: order.id });
      }
    } catch (e) { console.warn('onCancelled', e); }
  };

  /* ---------------------------------------------------------------
     3) الإجماليات وقت الدفع (شحن + نقاط) + العناوين
     --------------------------------------------------------------- */
  MRC.currentShipping = function () {
    var city = $('custCity') ? $('custCity').value : '';
    var t = computeTotals();
    return MR.shippingFor(city, t.subtotal - t.discount);
  };
  MRC.checkoutTotals = function () {
    var base = computeTotals();
    var pt = MRC.pointsDiscountFor(base.subtotal - base.discount);
    var ship = MRC.currentShipping();
    var t = computeTotals({ shipping: ship, pointsDiscount: pt.discount });
    t.pointsUsed = pt.used; t.pointsDiscount = pt.discount;
    return t;
  };
  MRC.renderCheckoutExtras = function () {
    var form = $('checkoutForm'); if (!form || !state.cart.length) return;
    var box = $('mrCheckoutExtra');
    if (!box) { box = document.createElement('div'); box.id = 'mrCheckoutExtra'; var anchor = form.querySelector('.checkout-summary'); anchor.parentNode.insertBefore(box, anchor); }
    var t = MRC.checkoutTotals(), c = MRC.pointsCfg(), rows = [];
    var row = function (l, v, color) { return '<div style="display:flex;justify-content:space-between;font-size:.84rem;padding:2px 0;' + (color ? 'color:' + color : '') + '"><span>' + l + '</span><span>' + v + '</span></div>'; };
    rows.push(row('المجموع الفرعي', money(t.subtotal)));
    if (t.discount) rows.push(row('خصم الكوبون', '−' + money(t.discount), 'var(--ok)'));
    if (t.pointsDiscount) rows.push(row('خصم النقاط (' + t.pointsUsed + ' نقطة)', '−' + money(t.pointsDiscount), 'var(--ok)'));
    var cfg = MR.shipping;
    if (cfg && cfg.enabled) rows.push(row('الشحن', t.shipping ? money(t.shipping) : 'مجاني'));
    var ptsBlock = '';
    if (c.enabled && MRC.myKey() && MRC.balance >= c.minRedeem) {
      ptsBlock = '<label style="display:flex;gap:8px;align-items:center;margin:8px 0;font-size:.84rem;font-weight:700;"><input type="checkbox" id="mrUsePts" ' + (MRC.usePoints ? 'checked' : '') + '> استخدم نقاطي (' + MRC.balance + ' نقطة ≈ ' + money(Math.floor(MRC.balance * c.redeemValue)) + ')</label>';
    } else if (c.enabled && MRC.myKey()) {
      ptsBlock = '<div style="font-size:.78rem;color:var(--ink-soft);margin:6px 0;">نقاطك: ' + MRC.balance + ' (الحد الأدنى للاستبدال ' + c.minRedeem + ')</div>';
    }
    box.innerHTML = rows.join('') + ptsBlock;
    var cb = $('mrUsePts'); if (cb) cb.onchange = function () { MRC.usePoints = cb.checked; MRC.renderCheckoutExtras(); };
    if ($('checkoutTotal')) $('checkoutTotal').textContent = money(t.total);
  };

  /* ---- العناوين المحفوظة (Firebase لو في uid، وإلا الجهاز) ---- */
  var addrKey = function () { return 'mrstore_addr_' + (uidOr() || 'guest'); };
  MRC.addresses = [];
  MRC.loadAddresses = async function () {
    var list = [];
    try {
      if (MR.auth.uid) { var s = await db().ref('addresses/' + MR.auth.uid).once('value'); s.forEach(function (c) { var v = c.val(); v._key = c.key; list.push(v); }); }
      else list = JSON.parse(localStorage.getItem(addrKey()) || '[]');
    } catch (e) { try { list = JSON.parse(localStorage.getItem(addrKey()) || '[]'); } catch (e2) { list = []; } }
    MRC.addresses = list; return list;
  };
  MRC.saveAddress = async function (a) {
    a.id = a.id || String(Date.now()); a._key = a._key || a.id;
    var clean = { id: a.id, label: a.label || '', name: a.name || '', phone: a.phone || '', city: a.city || '', address: a.address || '', isDefault: !!a.isDefault };
    if (MR.auth.uid) { var upd = {}; if (clean.isDefault) MRC.addresses.forEach(function (x) { if (x._key !== a._key && x.isDefault) upd['addresses/' + MR.auth.uid + '/' + x._key + '/isDefault'] = false; }); upd['addresses/' + MR.auth.uid + '/' + a._key] = clean; await dbMultiUpdate(upd, 'address'); }
    else { var l = MRC.addresses.filter(function (x) { return x._key !== a._key; }); if (clean.isDefault) l.forEach(function (x) { x.isDefault = false; }); l.push(Object.assign({ _key: a._key }, clean)); localStorage.setItem(addrKey(), JSON.stringify(l)); }
    await MRC.loadAddresses(); MRC.fillAddressSelect();
  };
  MRC.removeAddress = async function (key) {
    if (MR.auth.uid) await db().ref('addresses/' + MR.auth.uid + '/' + key).remove();
    else localStorage.setItem(addrKey(), JSON.stringify(MRC.addresses.filter(function (x) { return x._key !== key; })));
    await MRC.loadAddresses(); MRC.fillAddressSelect();
  };
  MRC.fillAddressSelect = function () {
    var sel = $('mrAddrSelect'); if (!sel) return;
    sel.innerHTML = '<option value="">— عنوان جديد —</option>' + MRC.addresses.map(function (a) { return '<option value="' + esc(a._key) + '"' + (a.isDefault ? ' data-default="1"' : '') + '>' + esc((a.label || 'عنوان') + ' — ' + a.city) + '</option>'; }).join('');
  };
  MRC.applyAddress = function (key) {
    var a = MRC.addresses.find(function (x) { return x._key === key; }); if (!a) return;
    $('custName').value = a.name || $('custName').value; $('custPhone').value = a.phone || ''; $('custCity').value = a.city || ''; $('custAddress').value = a.address || '';
    MRC.renderCheckoutExtras();
  };
  MRC.injectCheckoutUI = function () {
    var form = $('checkoutForm'); if (!form || $('mrAddrSelect')) return;
    var first = form.querySelector('.field'); if (!first) return;
    var wrap = document.createElement('div'); wrap.className = 'field';
    wrap.innerHTML = '<label for="mrAddrSelect">عنوان محفوظ</label><select id="mrAddrSelect" style="width:100%"></select>';
    first.parentNode.insertBefore(wrap, first);
    $('mrAddrSelect').onchange = function () { if (this.value) MRC.applyAddress(this.value); };
    var city = $('custCity');
    if (city) { city.setAttribute('list', 'mrGovList'); var dl = document.createElement('datalist'); dl.id = 'mrGovList'; dl.innerHTML = (window.MRAdmin ? MRAdmin.GOVS : []).map(function (g) { return '<option value="' + esc(g) + '">'; }).join(''); document.body.appendChild(dl); city.addEventListener('input', MRC.renderCheckoutExtras); }
    var save = document.createElement('label'); save.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:.82rem;margin:4px 0 10px;';
    save.innerHTML = '<input type="checkbox" id="mrSaveAddr"> احفظ العنوان ده للمرة الجاية';
    var addrField = $('custAddress') && $('custAddress').closest('.field'); if (addrField) addrField.after(save);
  };
  MRC.onCheckoutOpen = async function () {
    MRC.injectCheckoutUI(); MRC.startPointsListeners();
    await MRC.loadAddresses(); MRC.fillAddressSelect();
    var def = MRC.addresses.find(function (a) { return a.isDefault; });
    if (def && !$('custAddress').value) { $('mrAddrSelect').value = def._key; MRC.applyAddress(def._key); }
    MRC.renderCheckoutExtras();
  };
  MR.on('order:confirmed', function (order) {
    var cb = $('mrSaveAddr');
    if (cb && cb.checked) {
      var dup = MRC.addresses.some(function (a) { return normAr(a.address) === normAr(order.address) && normAr(a.city) === normAr(order.city); });
      if (!dup) MRC.saveAddress({ label: 'عنوان ' + (MRC.addresses.length + 1), name: order.name, phone: order.phone, city: order.city, address: order.address, isDefault: !MRC.addresses.length }).catch(function () {});
      cb.checked = false;
    }
    MRC.usePoints = false;
  });
  MRC.openAddresses = async function () {
    await MRC.loadAddresses();
    var render = function () {
      return (MRC.addresses.length ? MRC.addresses.map(function (a) { return '<div style="border:1.5px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px;"><b>' + esc(a.label || 'عنوان') + '</b>' + (a.isDefault ? ' <span style="color:var(--ok);font-size:.75rem">(افتراضي)</span>' : '') + '<br><small>' + esc(a.name) + ' — ' + esc(a.phone) + '<br>' + esc(a.city) + ' — ' + esc(a.address) + '</small><div style="margin-top:6px;display:flex;gap:6px;"><button class="mr-ord-btn" onclick="MRC.setDefault(' + MR.jsArg(a._key) + ')">اجعله افتراضي</button><button class="mr-ord-btn mr-ord-danger" onclick="MRC.delAddr(' + MR.jsArg(a._key) + ')">حذف</button></div></div>'; }).join('') : '<p style="color:var(--ink-soft)">لا توجد عناوين محفوظة. هتقدر تحفظ عنوان وانت بتأكد طلبك.</p>') +
        '<hr style="margin:10px 0;border:0;border-top:1px dashed var(--line)"><b>إضافة عنوان</b>' +
        '<div class="field"><input id="mrAdLabel" placeholder="اسم العنوان (المنزل/العمل)"></div><div class="field"><input id="mrAdName" placeholder="الاسم"></div><div class="field"><input id="mrAdPhone" placeholder="الهاتف" inputmode="tel"></div><div class="field"><input id="mrAdCity" list="mrGovList" placeholder="المحافظة"></div><div class="field"><input id="mrAdAddr" placeholder="العنوان بالتفصيل"></div>';
    };
    MR.modal('العناوين المحفوظة', '<div id="mrAddrBody">' + render() + '</div>', async function () {
      var a = { label: $('mrAdLabel').value.trim(), name: $('mrAdName').value.trim(), phone: $('mrAdPhone').value.trim(), city: $('mrAdCity').value.trim(), address: $('mrAdAddr').value.trim() };
      if (!a.city && !a.address) return true;
      if (a.address.length < 5 || a.city.length < 2) { showToast('اكتب المحافظة والعنوان بالتفصيل', 'err'); return false; }
      a.isDefault = !MRC.addresses.length; await MRC.saveAddress(a); showToast('تم حفظ العنوان ✓', 'ok');
    }, 'إضافة');
  };
  MRC.setDefault = async function (key) { var a = MRC.addresses.find(function (x) { return x._key === key; }); if (a) { a.isDefault = true; await MRC.saveAddress(a); showToast('تم ✓', 'ok'); var o = $('mrAdmModal'); if (o) o.remove(); MRC.openAddresses(); } };
  MRC.delAddr = async function (key) { await MRC.removeAddress(key); var o = $('mrAdmModal'); if (o) o.remove(); MRC.openAddresses(); };

  /* ---------------------------------------------------------------
     4) الفاتورة (طباعة / PDF من المتصفح / تنزيل HTML)
     --------------------------------------------------------------- */
  function invoiceHTML(o) {
    var items = (o.items || []).map(function (it) {
      var v = [it.size ? 'المقاس: ' + it.size : '', it.color ? 'اللون: ' + it.color : ''].filter(Boolean).join(' · ');
      var price = it.price != null ? it.price : (findProduct(it.id) ? findProduct(it.id).price : 0);
      return '<tr><td>' + esc(it.name || (findProduct(it.id) || {}).name || 'منتج') + (v ? '<br><small>' + esc(v) + '</small>' : '') + '</td><td>' + MR.num(it.qty) + '</td><td>' + money(price) + '</td><td>' + money(price * MR.num(it.qty)) + '</td></tr>';
    }).join('');
    var tot = function (l, v) { return '<tr><td colspan="3" style="text-align:left">' + l + '</td><td>' + v + '</td></tr>'; };
    return '<div dir="rtl" style="font-family:Tajawal,Arial,sans-serif;color:#111;padding:18px;max-width:720px;margin:auto;background:#fff;">' +
      '<div style="display:flex;justify-content:space-between;border-bottom:3px solid #101b3b;padding-bottom:10px;"><div><h2 style="margin:0;color:#101b3b">MR STORE</h2><small>فاتورة طلب</small></div><div style="text-align:left"><b>رقم الطلب: #' + esc(o.id) + '</b><br><small>التاريخ: ' + esc(o.date || '') + '</small></div></div>' +
      '<div style="display:flex;justify-content:space-between;gap:12px;margin:12px 0;font-size:.9rem"><div><b>بيانات العميل</b><br>' + esc(o.name) + '<br>' + esc(o.phone) + '</div><div><b>عنوان التوصيل</b><br>' + esc(o.city) + '<br>' + esc(o.address) + '</div></div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:.88rem" border="1" cellpadding="6"><thead style="background:#f1f1f1"><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' + items +
      (o.subtotal != null ? tot('المجموع الفرعي', money(o.subtotal)) : '') + (o.discount ? tot('الخصم' + (o.coupon ? ' (' + esc(o.coupon.code) + ')' : ''), '−' + money(o.discount)) : '') + (o.pointsDiscount ? tot('خصم النقاط', '−' + money(o.pointsDiscount)) : '') + (o.shipping ? tot('الشحن', money(o.shipping)) : '') +
      '<tr style="background:#101b3b;color:#fff"><td colspan="3" style="text-align:left"><b>الإجمالي المطلوب</b></td><td><b>' + money(MR.num(o.total)) + '</b></td></tr></tbody></table>' +
      '<p style="font-size:.8rem;margin-top:12px">طريقة الدفع: عند الاستلام. شكراً لتسوقك من MR Store ❤️</p></div>';
  }
  window.mrOpenInvoice = function (key) {
    var o = ORDERS.find(function (x) { return x._key === key; }); if (!o) return;
    var html = invoiceHTML(o);
    var wrap = MR.modal('فاتورة #' + o.id, '<div id="mrInvoicePrint">' + html + '</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" id="mrInvPrint">🖨️ طباعة / حفظ PDF</button><button class="btn btn-outline btn-sm" id="mrInvDl">⬇️ تنزيل الفاتورة</button></div>');
    $('mrInvPrint').onclick = function () { document.body.classList.add('mr-printing'); setTimeout(function () { window.print(); setTimeout(function () { document.body.classList.remove('mr-printing'); }, 400); }, 60); };
    $('mrInvDl').onclick = function () { MRAdmin.download('invoice-' + o.id + '.html', '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>فاتورة #' + o.id + '</title><body>' + html + '</body></html>', 'text/html;charset=utf-8'); };
  };

  /* ---------------------------------------------------------------
     5) الاستبدال / الاسترجاع
     --------------------------------------------------------------- */
  var RETURN_DAYS = 14;
  window.mrOpenReturn = function (key) {
    var o = ORDERS.find(function (x) { return x._key === key; }); if (!o) return;
    if (normStatus(o.status) !== 'delivered') { showToast('الاستبدال متاح بعد التسليم بس', 'err'); return; }
    var times = orderHistoryMap(o), deliveredAt = times.delivered || o.updatedAt || Date.now();
    if (Date.now() - deliveredAt > RETURN_DAYS * 86400000) { showToast('مدة الاستبدال/الاسترجاع (' + RETURN_DAYS + ' يوم) انتهت', 'err'); return; }
    var boxes = (o.items || []).map(function (it, i) { return '<label style="display:flex;gap:8px;align-items:center;margin:4px 0;font-size:.86rem"><input type="checkbox" data-i="' + i + '" checked> ' + esc(it.name || 'منتج') + ' × ' + MR.num(it.qty) + (it.size ? ' (' + esc(it.size) + (it.color ? ' / ' + esc(it.color) : '') + ')' : '') + '</label>'; }).join('');
    MR.modal('طلب استبدال / استرجاع — #' + o.id,
      '<div class="field"><label>النوع</label><select id="mrRetType" style="width:100%"><option value="exchange">استبدال</option><option value="return">استرجاع</option></select></div>' +
      '<div class="field"><label>المنتجات</label>' + boxes + '</div>' +
      '<div class="field"><label>السبب</label><select id="mrRetWhy" style="width:100%"><option>المقاس غير مناسب</option><option>المنتج مختلف عن الصورة</option><option>عيب في المنتج</option><option>وصلني منتج غلط</option><option>سبب آخر</option></select></div>' +
      '<div class="field"><label>تفاصيل (اختياري)</label><textarea id="mrRetNote" rows="2" maxlength="300" style="width:100%"></textarea></div>' +
      '<div class="field"><label>صورة (اختياري)</label><input type="file" id="mrRetPhoto" accept="image/*"></div>',
      async function (wrap) {
        var items = []; wrap.querySelectorAll('input[data-i]:checked').forEach(function (c) { var it = o.items[Number(c.getAttribute('data-i'))]; items.push({ id: it.id, name: it.name || '', qty: MR.num(it.qty), vk: it.vk || '' }); });
        if (!items.length) { showToast('اختار منتج واحد على الأقل', 'err'); return false; }
        var req = { type: $('mrRetType').value, reason: ($('mrRetWhy').value + ($('mrRetNote').value.trim() ? ' — ' + $('mrRetNote').value.trim() : '')).slice(0, 400), items: items, status: 'requested', createdAt: Date.now() };
        var f = $('mrRetPhoto').files[0];
        if (f && MR.images && MR.images.enabled()) { try { req.photo = await MR.images.uploadFile(f, 'returns/' + (MR.auth.uid || 'guest') + '/' + o._key + '.jpg', 1000, 0.8); } catch (e) { showToast('تعذر رفع الصورة — هنكمل من غيرها', 'info'); } }
        var res = await mrWrite(function () { return MR.track(db().ref('orders/' + key + '/returnRequest').set(req), 'return'); }, 'return');
        if (!res.ok && !res.pending) return false;
        o.returnRequest = req; if (window._renderMyOrders) window._renderMyOrders();
        showToast('تم إرسال طلبك — هنراجعه ونرد عليك ✓', 'ok');
      }, 'إرسال الطلب');
  };

  /* ---------------------------------------------------------------
     6) الدعم والتذاكر
     --------------------------------------------------------------- */
  var STORE_WA = (typeof STORE_WHATSAPP_NUMBER !== 'undefined') ? STORE_WHATSAPP_NUMBER : '';
  MRC.tickets = [];
  MRC.startTicketsListener = function () {
    var k = MRC.myKey(); if (!k || MRC._tkUid === k) return; MRC._tkUid = k;
    var q = db().ref('tickets').orderByChild('uid').equalTo(k);
    q.on('value', function (s) { var l = []; s.forEach(function (c) { var v = c.val(); v._key = c.key; l.push(v); }); l.sort(function (a, b) { return b.createdAt - a.createdAt; }); MRC.tickets = l; if ($('mrTicketList')) $('mrTicketList').innerHTML = ticketsHTML(); }, function () {});
  };
  var TL = { open: 'مفتوحة', in_progress: 'جاري المتابعة', closed: 'مغلقة' };
  function ticketsHTML() {
    if (!MRC.tickets.length) return '<p style="color:var(--ink-soft)">لا توجد تذاكر.</p>';
    return MRC.tickets.map(function (t) {
      var reps = t.replies ? Object.values(t.replies).sort(function (a, b) { return a.ts - b.ts; }) : [];
      return '<div style="border:1.5px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between"><b>' + esc(t.ref) + '</b><span style="font-size:.75rem">' + esc(TL[t.status] || t.status) + '</span></div><div style="font-size:.85rem"><b>' + esc(t.subject) + '</b><br>' + esc(t.message) + '</div>' +
        reps.map(function (r) { return '<div style="margin:4px 0;padding:6px 10px;border-radius:8px;background:' + (r.by === 'staff' ? '#E8F0FB' : '#f3f3f3') + ';font-size:.82rem"><small>' + (r.by === 'staff' ? 'الدعم' : 'أنت') + ' • ' + esc(fmtT(r.ts)) + '</small><br>' + esc(r.text) + '</div>'; }).join('') +
        (t.status !== 'closed' ? '<div style="display:flex;gap:6px;margin-top:6px"><input id="mrTkRep-' + esc(t._key) + '" placeholder="اكتب رد…" style="flex:1;padding:6px;border:1.5px solid var(--line);border-radius:8px"><button class="mr-ord-btn" onclick="MRC.replyTicket(' + MR.jsArg(t._key) + ')">إرسال</button></div>' : '') + '</div>';
    }).join('');
  }
  MRC.replyTicket = async function (key) {
    var inp = $('mrTkRep-' + key), text = inp && inp.value.trim(); if (!text) return;
    var lk = db().ref().push().key, upd = {}; upd['tickets/' + key + '/replies/' + lk] = { by: 'customer', text: text.slice(0, 600), ts: Date.now() }; upd['tickets/' + key + '/updatedAt'] = Date.now();
    var r = await mrWrite(function () { return dbMultiUpdate(upd, 'ticketReply'); }, 'ticketReply'); if (r.ok) inp.value = '';
  };
  window.mrOpenSupport = function (orderKey) {
    var u = getUserData(); if (!u) { showToast('سجّل دخولك الأول', 'err'); return; }
    MRC.startTicketsListener();
    var o = orderKey ? ORDERS.find(function (x) { return x._key === orderKey; }) : null;
    var waUrl = STORE_WA ? 'https://wa.me/2' + STORE_WA + '?text=' + encodeURIComponent('مرحباً، محتاج مساعدة' + (o ? ' بخصوص الطلب #' + o.id : '')) : '';
    MR.modal('الدعم' + (o ? ' — طلب #' + o.id : ''),
      '<div class="field"><label>الموضوع</label><input id="mrTkSubj" maxlength="100" value="' + esc(o ? 'استفسار عن الطلب #' + o.id : '') + '"></div><div class="field"><label>رسالتك</label><textarea id="mrTkMsg" rows="3" maxlength="1500" style="width:100%"></textarea></div>' +
      (waUrl ? '<p style="font-size:.78rem;color:var(--ink-soft)">لو الموضوع مستعجل: <a href="' + waUrl + '" target="_blank" rel="noopener">افتح واتساب</a> (وانت اللي هتبعت الرسالة).</p>' : '') +
      '<hr style="margin:10px 0;border:0;border-top:1px dashed var(--line)"><b>تذاكري</b><div id="mrTicketList" style="margin-top:8px">' + ticketsHTML() + '</div>',
      async function () {
        var subj = $('mrTkSubj').value.trim(), msg = $('mrTkMsg').value.trim();
        if (!subj && !msg) return true;
        if (subj.length < 3 || msg.length < 5) { showToast('اكتب الموضوع والرسالة', 'err'); return false; }
        var id = String(Date.now()), t = { id: id, ref: 'TK-' + id.slice(-6), uid: MRC.myKey(), email: u.email || '', name: u.name || '', subject: subj, message: msg, orderId: o ? o.id : null, orderKey: o ? o._key : null, status: 'open', createdAt: Date.now() };
        if (!t.uid) { showToast('سجّل دخولك الأول', 'err'); return false; }
        var r = await mrWrite(function () { return MR.track(db().ref('tickets/' + id).set(t), 'ticket'); }, 'ticket');
        if (!r.ok && !r.pending) return false;
        showToast('تم إرسال تذكرتك ' + t.ref + ' ✓', 'ok');
      }, 'إرسال');
  };

  /* ---------------------------------------------------------------
     7) تنبيهات السعر والمخزون (داخل التطبيق + دفع اختياري عبر Functions)
     --------------------------------------------------------------- */
  var watchKey = function () { return 'mrstore_watch_' + (uidOr() || 'guest'); };
  var getWatch = function () { try { return JSON.parse(localStorage.getItem(watchKey())) || {}; } catch (e) { return {}; } };
  MRC.toggleWatch = function (pid) {
    var p = findProduct(pid); if (!p) return; var w = getWatch(), k = String(pid);
    if (w[k]) { delete w[k]; if (MRC.myKey()) db().ref('watchers/' + k + '/' + MRC.myKey()).remove().catch(function () {}); showToast('تم إلغاء التنبيه', 'info'); }
    else { w[k] = { price: Number(p.price), inStock: stockOf(p) > 0, at: Date.now() }; if (MRC.myKey()) db().ref('watchers/' + k + '/' + MRC.myKey()).set({ price: Number(p.price), at: Date.now() }).catch(function () {}); showToast('هننبهك لو السعر نزل أو المنتج رجع 🔔', 'ok'); }
    localStorage.setItem(watchKey(), JSON.stringify(w)); MRC.refreshWatchBtn(pid);
  };
  MRC.refreshWatchBtn = function (pid) { var b = $('mrWatchBtn'); if (b) b.textContent = getWatch()[String(pid)] ? '🔔 التنبيه شغّال — إلغاء' : '🔔 نبّهني لو السعر نزل أو المنتج رجع'; };
  MRC.checkWatch = function () {
    if (!getUserData()) return; var w = getWatch(), changed = false;
    Object.keys(w).forEach(function (k) {
      var p = findProduct(Number(k)); if (!p) return; var inStock = stockOf(p) > 0, price = Number(p.price);
      if (price < w[k].price) { showToast('🔔 ' + p.name + ' نزل سعره لـ ' + money(price), 'ok'); w[k].price = price; changed = true; }
      else if (price > w[k].price) { w[k].price = price; changed = true; }
      if (inStock && !w[k].inStock) { showToast('🔔 ' + p.name + ' رجع متوفر!', 'ok'); }
      if (inStock !== w[k].inStock) { w[k].inStock = inStock; changed = true; }
    });
    if (changed) localStorage.setItem(watchKey(), JSON.stringify(w));
  };
  /* إشعارات Push (اختياري: محتاجة إضافة Capacitor Push + google-services.json — راجع الدليل) */
  MR.push = {
    available: function () { return !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications); },
    enable: async function () {
      if (!MR.push.available()) { showToast('الإشعارات اللحظية مش مفعّلة في النسخة دي من التطبيق', 'info'); return false; }
      var P = window.Capacitor.Plugins.PushNotifications, perm = await P.requestPermissions();
      if (perm.receive !== 'granted') { showToast('لازم توافق على الإشعارات من إعدادات الجهاز', 'err'); return false; }
      P.addListener('registration', function (t) { if (MR.auth.uid) db().ref('fcmTokens/' + MR.auth.uid + '/' + String(t.value).replace(/[.$#\[\]\/]/g, '_')).set({ at: Date.now() }).catch(function () {}); });
      P.addListener('registrationError', function () { showToast('تعذر تفعيل الإشعارات', 'err'); });
      await P.register(); showToast('تم تفعيل الإشعارات ✓', 'ok'); return true;
    }
  };

  /* ---------------------------------------------------------------
     8) بحث وفلترة وترتيب
     --------------------------------------------------------------- */
  state.sort = state.sort || 'default'; state.size = state.size || ''; state.color = state.color || ''; state.inStock = !!state.inStock;
  MRC.filterProduct = function (p) {
    if (state.size && !(p.sizes || []).includes(state.size)) return false;
    if (state.color && !(p.colors || []).some(function (c) { return c.name === state.color; })) return false;
    if (state.inStock && stockOf(p) <= 0) return false;
    return true;
  };
  MRC.matchSearch = function (p, term) {
    var t = normAr(term); if (!t) return true;
    return normAr([p.name, p.description, p.material, p.origin].join(' ')).indexOf(t) > -1;
  };
  MRC.sortList = function (list) {
    var l = list.slice(), sold = function (p) { return (MRC.stats[String(p.id)] || {}).sold || 0; };
    if (state.sort === 'new') l.sort(function (a, b) { return Number(b.id) - Number(a.id); });
    else if (state.sort === 'cheap') l.sort(function (a, b) { return a.price - b.price; });
    else if (state.sort === 'expensive') l.sort(function (a, b) { return b.price - a.price; });
    else if (state.sort === 'best') l.sort(function (a, b) { return sold(b) - sold(a) || (b.likes || 0) - (a.likes || 0); });
    return l;
  };
  MRC.stats = {};
  MRC.injectFilters = function () {
    var tb = document.querySelector('#products .products-toolbar'); if (!tb || $('mrFilters')) return;
    var bar = document.createElement('div'); bar.id = 'mrFilters'; bar.className = 'mr-filters';
    bar.innerHTML = '<select id="mrSort" aria-label="الترتيب"><option value="default">الترتيب: الافتراضي</option><option value="new">الأحدث</option><option value="cheap">الأرخص</option><option value="expensive">الأغلى</option><option value="best">الأكثر مبيعاً</option></select>' +
      '<select id="mrSize" aria-label="المقاس"><option value="">كل المقاسات</option></select><select id="mrColor" aria-label="اللون"><option value="">كل الألوان</option></select>' +
      '<label class="mr-chk"><input type="checkbox" id="mrStock"> متاح فقط</label><button class="mr-ord-btn" id="mrResetF" type="button">مسح الفلاتر</button>';
    tb.after(bar);
    var on = function () { state.sort = $('mrSort').value; state.size = $('mrSize').value; state.color = $('mrColor').value; state.inStock = $('mrStock').checked; renderProducts(); };
    ['mrSort', 'mrSize', 'mrColor', 'mrStock'].forEach(function (id) { $(id).addEventListener('change', on); });
    $('mrResetF').onclick = function () { $('mrSort').value = 'default'; $('mrSize').value = ''; $('mrColor').value = ''; $('mrStock').checked = false; on(); };
  };
  MRC.refreshFilterOptions = function () {
    if (!$('mrSize')) return;
    var sizes = [], colors = []; PRODUCTS.forEach(function (p) { (p.sizes || []).forEach(function (s) { if (sizes.indexOf(s) < 0) sizes.push(s); }); (p.colors || []).forEach(function (c) { if (colors.indexOf(c.name) < 0) colors.push(c.name); }); });
    var cs = $('mrSize').value, cc = $('mrColor').value;
    $('mrSize').innerHTML = '<option value="">كل المقاسات</option>' + sizes.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join(''); $('mrSize').value = sizes.indexOf(cs) > -1 ? cs : '';
    $('mrColor').innerHTML = '<option value="">كل الألوان</option>' + colors.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''); $('mrColor').value = colors.indexOf(cc) > -1 ? cc : '';
  };

  /* ---------------------------------------------------------------
     9) صفوف الصفحة الرئيسية: وصل حديثاً • الأكثر مبيعاً • عروض اليوم
     --------------------------------------------------------------- */
  var ROWS_DEFAULT = [{ key: 'new', title: 'وصل حديثاً', enabled: true, limit: 8 }, { key: 'best', title: 'الأكثر مبيعاً', enabled: true, limit: 8 }, { key: 'deals', title: 'عروض اليوم', enabled: true, limit: 8 }];
  MRC.homeRows = function () { var r = MR.homeRowsCfg && MR.homeRowsCfg.rows; return Array.isArray(r) && r.length ? r : ROWS_DEFAULT; };
  MRC.renderHomeRows = function () {
    var sec = document.getElementById('products'); if (!sec) return;
    var host = $('mrHomeRows');
    if (!host) { host = document.createElement('section'); host.id = 'mrHomeRows'; host.className = 'mr-home-rows'; sec.parentNode.insertBefore(host, sec); }
    var active = PRODUCTS.filter(function (p) { return p.active !== false; });
    var html = MRC.homeRows().filter(function (r) { return r.enabled !== false; }).map(function (r) {
      var list = [];
      if (r.key === 'new') list = active.filter(function (p) { return p.badge === 'new'; }).concat(active.slice().sort(function (a, b) { return Number(b.id) - Number(a.id); })).filter(function (p, i, a) { return a.indexOf(p) === i; });
      else if (r.key === 'best') list = active.filter(function (p) { return ((MRC.stats[String(p.id)] || {}).sold || 0) > 0; }).sort(function (a, b) { return MRC.stats[String(b.id)].sold - MRC.stats[String(a.id)].sold; });
      else if (r.key === 'deals') list = active.filter(function (p) { return p.badge === 'sale' || (Number(p.old) > Number(p.price)); });
      list = list.slice(0, Math.max(1, Math.min(20, Number(r.limit) || 8)));
      if (!list.length) return '';
      return '<div class="container" style="margin-top:22px"><div class="section-head" style="margin-bottom:12px"><h2 class="section-title" style="font-size:clamp(1.3rem,4.5vw,1.9rem)">' + esc(r.title || '') + '</h2></div><div class="mr-row-scroll">' + list.map(function (p) { return '<div class="mr-row-item">' + productCardHTML(p) + '</div>'; }).join('') + '</div></div>';
    }).join('');
    host.innerHTML = html;
  };
  MRC.startPublicListeners = function () {
    try {
      db().ref('productStats').on('value', function (s) { MRC.stats = s.val() || {}; MRC.renderHomeRows(); if (state.sort === 'best') renderProducts(); }, function () {});
      db().ref('settings/points').on('value', function (s) { MR.pointsSettings = s.val(); }, function () {});
      db().ref('settings/homeRows').on('value', function (s) { MR.homeRowsCfg = s.val(); MRC.renderHomeRows(); }, function () {});
      db().ref('settings/policies').on('value', function (s) { MR.policies = s.val() || {}; }, function () {});
      db().ref('settings/sizeGuide').on('value', function (s) { MR.sizeGuide = s.val(); }, function () {});
    } catch (e) { /* no-op */ }
  };

  /* ---------------------------------------------------------------
     10) دليل المقاسات + منتجات مشابهة + أزرار صفحة المنتج
     --------------------------------------------------------------- */
  var GUIDE_DEFAULT = { cols: ['المقاس', 'الصدر (سم)', 'الخصر (سم)', 'الطول (سم)'], rows: [['S', '92–96', '76–80', '68'], ['M', '97–101', '81–85', '70'], ['L', '102–106', '86–90', '72'], ['XL', '107–111', '91–95', '74'], ['XXL', '112–118', '96–104', '76']] };
  MRC.openSizeGuide = function () {
    var g = MR.sizeGuide && MR.sizeGuide.rows ? MR.sizeGuide : GUIDE_DEFAULT;
    MR.modal('📏 دليل المقاسات',
      '<div style="overflow-x:auto"><table class="admin-table" style="width:100%"><thead><tr>' + g.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + g.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
      '<h4 style="margin:12px 0 6px">إزاي تقيس؟</h4><ul style="font-size:.86rem;line-height:1.9;padding-right:18px"><li><b>الصدر:</b> لفّ الشريط حوالين أعرض جزء في الصدر وهو مشدود بدون ضغط.</li><li><b>الخصر:</b> حوالين أضيق نقطة في الوسط.</li><li><b>الطول:</b> من أعلى الكتف لحد نهاية القطعة.</li></ul><p style="font-size:.78rem;color:var(--ink-soft)">القياسات تقريبية، لو بين مقاسين اختار الأكبر.</p>');
  };
  MRC.similarTo = function (p) {
    var toks = normAr(p.name).split(' ').filter(function (w) { return w.length > 2; });
    return PRODUCTS.filter(function (x) { return x.id !== p.id && x.active !== false; }).map(function (x) {
      var score = 0, n = normAr(x.name); toks.forEach(function (t) { if (n.indexOf(t) > -1) score += 2; });
      if (x.price >= p.price * 0.7 && x.price <= p.price * 1.3) score += 2; if (x.badge && x.badge === p.badge) score += 1; return { p: x, s: score };
    }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4).map(function (r) { return r.p; });
  };
  MRC.onProductOpen = function (p) {
    MRC.injectCommentsTab(); MRC.attachComments(p.id);
    var cb = $('mrCmtTabBtn'); if (cb) { cb.classList.remove('active'); }
    var sizesSec = $('pdSizesSection');
    if (sizesSec && !$('mrSizeGuideBtn')) { var b = document.createElement('button'); b.id = 'mrSizeGuideBtn'; b.type = 'button'; b.className = 'mr-ord-btn'; b.style.margin = '6px 0'; b.textContent = '📏 دليل المقاسات'; b.onclick = MRC.openSizeGuide; sizesSec.appendChild(b); }
    if (sizesSec) { var btn = $('mrSizeGuideBtn'); if (btn) btn.style.display = (p.sizes && p.sizes.length) ? '' : 'none'; }
    var like = $('pdLikeBtn');
    if (like && !$('mrWatchBtn')) { var w = document.createElement('button'); w.id = 'mrWatchBtn'; w.type = 'button'; w.className = 'mr-ord-btn'; w.style.margin = '6px 0'; w.onclick = function () { MRC.toggleWatch(window._pdProductId); }; like.parentNode.appendChild(w); }
    MRC.refreshWatchBtn(p.id);
    var host = $('mrSimilar'), anchor = $('pdReviewsList') && $('pdReviewsList').closest('.pd-tabs, .pd-tab-wrap, .pd-info') || $('pdTabReviews');
    if (!host && anchor && anchor.parentNode) { host = document.createElement('div'); host.id = 'mrSimilar'; host.style.marginTop = '18px'; anchor.parentNode.appendChild(host); }
    if (host) { var sim = MRC.similarTo(p); host.innerHTML = sim.length ? '<h4 style="margin:0 0 8px">منتجات مشابهة</h4><div class="mr-row-scroll">' + sim.map(function (x) { return '<div class="mr-row-item">' + productCardHTML(x) + '</div>'; }).join('') + '</div>' : ''; }
  };

  /* ---------------------------------------------------------------
     11) السياسات (الخصوصية • الشحن • الاستبدال • الشروط • التواصل)
     --------------------------------------------------------------- */
  var POL = {
    privacy: ['سياسة الخصوصية', 'بنجمع بس البيانات اللازمة لتنفيذ طلبك (الاسم، الهاتف، العنوان، البريد). مش بنبيع بياناتك لأي طرف. بياناتك متخزنة على خوادم Firebase وبتتحمى بقواعد أمان. تقدر تطلب تعديل أو حذف بياناتك بالتواصل معانا.'],
    shipping: ['سياسة الشحن', 'بنشحن لكل محافظات مصر. تكلفة الشحن بتظهر قبل تأكيد الطلب حسب المحافظة. مدة التوصيل المتوقعة من 2 لـ 5 أيام عمل. الدفع عند الاستلام.'],
    returns: ['سياسة الاستبدال والاسترجاع', 'تقدر تطلب استبدال أو استرجاع خلال 14 يوم من التسليم، والمنتج يكون بحالته الأصلية. اطلب من داخل تفاصيل الطلب في التطبيق، وهنراجع طلبك ونرد عليك.'],
    terms: ['شروط الاستخدام', 'باستخدامك للتطبيق وإتمام الطلب فأنت موافق على الأسعار والتوفر وقت الطلب. المتجر يحتفظ بحق إلغاء الطلب في حالة عدم توفر المنتج أو خطأ واضح في السعر، وهنبلغك بذلك.'],
    contact: ['تواصل معنا', 'هاتف وواتساب: 01027883297 — متاح يوميًا من 10 ص حتى 10 م. تقدر كمان تفتح تذكرة دعم من الإعدادات.']
  };
  MRC.openPolicy = function (key) {
    var d = POL[key]; if (!d) return; var custom = MR.policies && MR.policies[key];
    MR.modal(d[0], '<div style="white-space:pre-wrap;line-height:1.9;font-size:.92rem">' + esc(custom || d[1]) + '</div>');
  };
  MRC.injectFooter = function () {
    var ul = document.querySelector('#footer .footer-col ul'); if (!ul || $('mrPolicyLinks')) return;
    Object.keys(POL).forEach(function (k, i) { var li = document.createElement('li'); if (i === 0) li.id = 'mrPolicyLinks'; li.innerHTML = '<a href="#" onclick="event.preventDefault();MRC.openPolicy(\'' + k + '\')">' + esc(POL[k][0]) + '</a>'; ul.appendChild(li); });
  };

  /* ---------------------------------------------------------------
     12) قسم "حسابي" في الإعدادات
     --------------------------------------------------------------- */
  MRC.injectSettings = function () {
    var body = document.querySelector('#settingsModal .modal-body'); if (!body || $('mrAccountSection')) return;
    var sec = document.createElement('div'); sec.id = 'mrAccountSection'; sec.className = 'settings-section';
    sec.innerHTML = '<div class="settings-label">خدماتي</div><div style="display:flex;flex-direction:column;gap:8px">' +
      '<button class="settings-action-btn" onclick="MRC.openAddresses()">📍 العناوين المحفوظة</button>' +
      '<button class="settings-action-btn" onclick="mrOpenSupport()">💬 الدعم وتذاكري</button>' +
      '<button class="settings-action-btn" id="mrPtsBtn" onclick="MRC.showPoints()">⭐ نقاطي</button>' +
      '<button class="settings-action-btn" onclick="MR.push.enable()">🔔 تفعيل الإشعارات</button></div><div class="settings-divider" style="margin-top:14px"></div>';
    var first = body.querySelector('.settings-section'); first.after(sec);
  };
  MRC.showPoints = async function () {
    var c = MRC.pointsCfg(); var pk = MRC.myKey(); if (!pk) { showToast('سجّل دخولك الأول لعرض النقاط', 'info'); return; }
    MRC.startPointsListeners();
    var items = []; try { var s = await db().ref('points/' + pk + '/ledger').orderByChild('ts').limitToLast(15).once('value'); s.forEach(function (x) { items.push(x.val()); }); items.reverse(); } catch (e) { /* no-op */ }
    MR.modal('⭐ نقاطي', '<div style="text-align:center;font-size:2rem;font-weight:800;color:var(--brass)">' + MRC.balance + '</div><p style="text-align:center;font-size:.82rem;color:var(--ink-soft)">بتكسب نقطة كل ' + c.earnPerEgp + ' ج.م بعد تسليم الطلب. كل نقطة بقيمة ' + c.redeemValue + ' ج.م (حد أدنى ' + c.minRedeem + ' نقطة).</p>' +
      (items.length ? '<table class="admin-table" style="width:100%"><tbody>' + items.map(function (i) { return '<tr><td>' + esc(fmtT(i.ts)) + '</td><td>' + (i.delta > 0 ? '+' : '') + MR.num(i.delta) + '</td><td>' + esc({ order: 'طلب', refund: 'مرتجع', 'cancel-restore': 'إلغاء طلب' }[i.reason] || i.reason) + '</td></tr>'; }).join('') + '</tbody></table>' : ''));
  };

  /* ---------------------------------------------------------------
     13) تحسينات الاستخدام: تراجع عن الحذف • حالات تحميل • إتاحة
     --------------------------------------------------------------- */
  MRC.undoBar = function (msg, onUndo) {
    var old = $('mrUndo'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'mrUndo'; el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);left:50%;transform:translateX(-50%);z-index:99998;background:#222;color:#fff;padding:10px 16px;border-radius:12px;display:flex;gap:14px;align-items:center;font-size:.86rem;box-shadow:0 8px 24px rgba(0,0,0,.35)';
    el.innerHTML = '<span>' + esc(msg) + '</span><button style="background:none;border:0;color:#8fb0ff;font-weight:800;cursor:pointer;font-size:.9rem">تراجع</button>';
    el.querySelector('button').onclick = function () { el.remove(); onUndo(); };
    document.body.appendChild(el); setTimeout(function () { if (el.parentNode) el.remove(); }, 5000);
  };
  MRC.a11y = function () {
    document.querySelectorAll('button:not([aria-label])').forEach(function (b) { if (!b.textContent.trim() && b.title) b.setAttribute('aria-label', b.title); });
    document.querySelectorAll('img:not([alt])').forEach(function (i) { i.setAttribute('alt', ''); });
  };

  /* ---------------------------------------------------------------
     14) تعليقات المنتج (نص فقط، بدون تقييم) + رد المتجر
     comments/{productId}/{commentKey}
     --------------------------------------------------------------- */
  var CMT_MAX = 300;
  MRC.comments = [];
  var cmtAvatar = function (c) {
    var pic = MR.safeUrl(c.userPic || ''), ini = esc(String(c.userName || '?').trim().charAt(0).toUpperCase() || '?');
    return pic ? '<img src="' + esc(pic) + '" alt="" style="width:34px;height:34px;border-radius:50%;object-fit:cover;flex:0 0 auto">' :
      '<span style="width:34px;height:34px;border-radius:50%;background:var(--denim,#5366DF);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto">' + ini + '</span>';
  };
  var isMine = function (c) {
    var u = getUserData(); if (!u) return false;
    return (c.uid && MR.auth.uid && c.uid === MR.auth.uid) || (c.userEmail && u.email && c.userEmail === u.email);
  };
  MRC.renderComments = function () {
    var box = $('mrCmtList'); if (!box) return;
    var list = MRC.comments, canMod = MR.can('reviews') || MR.can('support');
    var tab = $('mrCmtTabBtn'); if (tab) tab.textContent = 'التعليقات (' + list.length + ')';
    if (window.MR && MR.i18n) MR.i18n.apply();
    if (!list.length) { box.innerHTML = '<p style="color:var(--ink-soft);text-align:center;padding:14px 0">لا توجد تعليقات بعد — كن أول من يعلّق</p>'; return; }
    box.innerHTML = list.map(function (c) {
      var k = MR.jsArg(c._key);
      var actions = [];
      if (isMine(c)) actions.push('<button class="mr-ord-btn" onclick="MRC.editComment(' + k + ')">تعديل</button>');
      if (isMine(c) || canMod) actions.push('<button class="mr-ord-btn mr-ord-danger" onclick="MRC.deleteComment(' + k + ')">حذف</button>');
      if (canMod) actions.push('<button class="mr-ord-btn" onclick="MRC.replyComment(' + k + ')">' + (c.reply ? 'تعديل الرد' : 'رد المتجر') + '</button>');
      return '<div class="mr-cmt" style="display:flex;gap:10px;padding:10px 0;border-bottom:1px dashed var(--line)">' + cmtAvatar(c) +
        '<div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font-size:.88rem">' + esc(c.userName || '') + '</b><small style="color:var(--ink-soft)">' + esc(fmtT(c.ts)) + (c.edited ? ' · معدّل' : '') + '</small></div>' +
        '<div style="font-size:.9rem;line-height:1.7;white-space:pre-wrap;word-break:break-word;margin-top:2px">' + esc(c.text) + '</div>' +
        (c.reply && c.reply.text ? '<div style="margin-top:6px;padding:8px 10px;border-radius:10px;background:#E8F0FB;border-right:3px solid var(--denim,#5366DF);font-size:.85rem"><b>رد المتجر</b> <small style="color:var(--ink-soft)">' + esc(fmtT(c.reply.ts)) + '</small><br>' + esc(c.reply.text) + '</div>' : '') +
        (actions.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + actions.join('') + '</div>' : '') + '</div></div>';
    }).join('');
  };
  MRC.attachComments = function (pid) {
    try { if (MRC._cmtPid != null) db().ref('comments/' + MRC._cmtPid).off('value'); } catch (e) { /* no-op */ }
    MRC._cmtPid = pid; MRC.comments = [];
    db().ref('comments/' + pid).on('value', function (s) {
      var l = []; s.forEach(function (c) { var v = c.val(); if (v && typeof v === 'object') { v._key = c.key; l.push(v); } });
      l.sort(function (a, b) { return Number(b.ts) - Number(a.ts); }); MRC.comments = l; MRC.renderComments();
    }, function () { MRC.comments = []; MRC.renderComments(); });
  };
  MRC.injectCommentsTab = function () {
    if ($('mrCmtTabBtn')) return;
    var tabs = document.querySelector('.pd-tabs'), reviews = $('pdTabReviews'); if (!tabs || !reviews) return;
    var b = document.createElement('button'); b.className = 'pd-tab-btn'; b.id = 'mrCmtTabBtn'; b.type = 'button'; b.textContent = 'التعليقات';
    b.onclick = function () {
      document.querySelectorAll('.pd-tab-btn').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active');
      document.querySelectorAll('.pd-tab-content').forEach(function (x) { x.classList.remove('active'); }); $('pdTabComments').classList.add('active');
    };
    tabs.appendChild(b);
    var p = document.createElement('div'); p.id = 'pdTabComments'; p.className = 'pd-tab-content';
    p.innerHTML = '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px"><textarea id="mrCmtText" rows="2" maxlength="' + CMT_MAX + '" placeholder="اكتب تعليقك…" style="width:100%;padding:10px;border:1.5px solid var(--line);border-radius:10px;font-family:inherit;background:var(--paper);color:var(--ink)"></textarea>' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><small id="mrCmtCount" style="color:var(--ink-soft)">0/' + CMT_MAX + '</small><button class="btn btn-primary btn-sm" id="mrCmtSend" type="button">نشر التعليق</button></div></div><div id="mrCmtList"></div>';
    reviews.after(p);
    $('mrCmtText').addEventListener('input', function () { $('mrCmtCount').textContent = this.value.length + '/' + CMT_MAX; });
    $('mrCmtSend').onclick = MRC.postComment;
  };
  MRC.postComment = async function () {
    var u = getUserData();
    if (!u) { showToast('سجّل دخولك الأول عشان تعلّق', 'info'); if (typeof openUserAuthModal === 'function') openUserAuthModal(); return; }
    var pid = window._pdProductId, ta = $('mrCmtText'), text = ta.value.trim();
    if (text.length < 2) { showToast('اكتب تعليق أطول شوية', 'err'); return; }
    var id = Date.now(), key = id + '_' + MR.uuid().slice(0, 4);
    var c = { id: id, text: text.slice(0, CMT_MAX), userName: u.name || (u.email || '').split('@')[0], userEmail: u.email || '', userPic: u.picture || '', uid: MR.auth.uid || null, ts: id };
    var btn = $('mrCmtSend'); btn.disabled = true;
    var r = await mrWrite(function () { return MR.track(db().ref('comments/' + pid + '/' + key).set(c), 'comment'); }, 'comment');
    btn.disabled = false;
    if (r.ok || r.pending) { ta.value = ''; $('mrCmtCount').textContent = '0/' + CMT_MAX; showToast('تم نشر تعليقك ✓', 'ok'); }
  };
  MRC.editComment = function (key) {
    var c = MRC.comments.find(function (x) { return x._key === key; }); if (!c || !isMine(c)) return;
    MR.modal('تعديل التعليق', '<textarea id="mrCmtEdit" rows="4" maxlength="' + CMT_MAX + '" style="width:100%;padding:10px;border:1.5px solid var(--line);border-radius:10px;font-family:inherit">' + esc(c.text) + '</textarea>', async function () {
      var t = $('mrCmtEdit').value.trim(); if (t.length < 2) { showToast('اكتب تعليق أطول شوية', 'err'); return false; }
      var r = await mrWrite(function () { return MR.track(db().ref('comments/' + MRC._cmtPid + '/' + key).update({ text: t.slice(0, CMT_MAX), edited: Date.now() }), 'comment'); }, 'comment');
      if (!r.ok && !r.pending) return false;
      showToast('تم تعديل تعليقك ✓', 'ok');
    });
  };
  MRC.deleteComment = async function (key) {
    var c = MRC.comments.find(function (x) { return x._key === key; }); if (!c) return;
    if (!(isMine(c) || MR.can('reviews') || MR.can('support'))) return;
    if (!await showConfirm('حذف التعليق', 'هل تريد حذف هذا التعليق نهائياً؟')) return;
    var r = await mrWrite(function () { return MR.track(db().ref('comments/' + MRC._cmtPid + '/' + key).remove(), 'comment'); }, 'comment');
    if (r.ok || r.pending) { if (!isMine(c)) MR.activity('comment.delete', pname2(MRC._cmtPid), { by: c.userName }); showToast('تم حذف التعليق ✓', 'ok'); }
  };
  var pname2 = function (pid) { var p = findProduct(Number(pid)); return p ? p.name : '#' + pid; };
  MRC.replyComment = function (key) {
    var c = MRC.comments.find(function (x) { return x._key === key; }); if (!c || !(MR.can('reviews') || MR.can('support'))) return;
    MR.modal('رد المتجر على ' + (c.userName || ''), '<p style="font-size:.85rem;color:var(--ink-soft)">' + esc(c.text) + '</p><textarea id="mrCmtReply" rows="3" maxlength="' + CMT_MAX + '" placeholder="اكتب الرد… (سيبه فاضي لحذف الرد)" style="width:100%;padding:10px;border:1.5px solid var(--line);border-radius:10px;font-family:inherit">' + esc((c.reply && c.reply.text) || '') + '</textarea>', async function () {
      var t = $('mrCmtReply').value.trim();
      var r = await mrWrite(function () { return MR.track(db().ref('comments/' + MRC._cmtPid + '/' + key + '/reply').set(t ? { text: t.slice(0, CMT_MAX), ts: Date.now(), by: MR.who() } : null), 'comment'); }, 'comment');
      if (!r.ok && !r.pending) return false;
      MR.activity('comment.reply', pname2(MRC._cmtPid), {}); showToast('تم الرد ✓', 'ok');
    });
  };

  /* ---------------------------------------------------------------
     تهيئة
     --------------------------------------------------------------- */
  MRC.init = function () {
    MRC.startPointsListeners(); MRC.startTicketsListener();
    MRC.injectFilters(); MRC.injectFooter(); MRC.injectSettings(); MRC.startPublicListeners(); MRC.a11y();
    MRC.refreshFilterOptions(); MRC.renderHomeRows();
  };
  MR.on('auth:changed', function () { MRC.startPointsListeners(); MRC.startTicketsListener(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(MRC.init, 0); }); else setTimeout(MRC.init, 0);
})();
