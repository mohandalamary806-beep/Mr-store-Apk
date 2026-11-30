/* =====================================================================
   MR Store — mr-admin.js  (لوحة الإدارة: ميزات المرحلة 4)
   تبويبات إضافية بتتحقن في لوحة الأدمن حسب صلاحية الموظف:
   المخزون • التقارير • الشحن • الدعم والمرتجعات • الموظفون • سجل النشاط • أدوات النظام
   الصلاحيات هنا لإخفاء الواجهة فقط — الحماية الحقيقية في قواعد Firebase.
   ===================================================================== */
(function () {
  'use strict';
  var A = (window.MRAdmin = {});
  var esc = MR.esc;
  var $ = function (id) { return document.getElementById(id); };
  var db = function () { return firebase.database(); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  A.GOVS = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'البحر الأحمر', 'البحيرة', 'الفيوم', 'الغربية', 'الإسماعيلية', 'المنوفية', 'المنيا', 'القليوبية', 'الوادي الجديد', 'السويس', 'الأقصر', 'أسوان', 'أسيوط', 'بني سويف', 'بورسعيد', 'دمياط', 'الشرقية', 'جنوب سيناء', 'كفر الشيخ', 'مطروح', 'قنا', 'شمال سيناء', 'سوهاج'];

  /* ---------------- أدوات مشتركة ---------------- */
  A.modal = MR.modal;
  A.csv = function (filename, rows) {
    var out = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c).replace(/"/g, '""'); return /[",\n\r]/.test(s) ? '"' + s + '"' : s; }).join(','); }).join('\r\n');
    A.download(filename, '\ufeff' + out, 'text/csv;charset=utf-8');
  };
  A.download = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
  };
  var stamp = function () { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2); };
  var pname = function (pid) { var p = PRODUCTS.find(function (x) { return String(x.id) === String(pid); }); return p ? p.name : ('#' + pid); };
  var fmt = function (ts) { return typeof fmtTs === 'function' ? fmtTs(ts) : new Date(Number(ts)).toLocaleString('ar-EG'); };

  /* ---------------- تسجيل التبويبات ---------------- */
  var TABS = [
    { key: 'inventory', label: '📦 المخزون', can: function () { return MR.can('inventory'); }, render: renderInventory },
    { key: 'reports', label: '📊 التقارير', can: function () { return MR.can('reports'); }, render: renderReports },
    { key: 'shipping', label: '🚚 الشحن', can: function () { return MR.can('shipping'); }, render: renderShipping },
    { key: 'support', label: '💬 الدعم والمرتجعات', can: function () { return MR.can('support'); }, render: renderSupport },
    { key: 'store', label: '⚙️ إعدادات المتجر', can: function () { return MR.can('content'); }, render: renderStore },
    { key: 'staff', label: '👥 الموظفون', can: function () { return MR.role() === 'owner'; }, render: renderStaff },
    { key: 'activity', label: '🧾 سجل النشاط', can: function () { return MR.can('reports'); }, render: renderActivity },
    { key: 'tools', label: '🛠️ أدوات النظام', can: function () { return MR.role() === 'owner' || MR.role() === 'manager'; }, render: renderTools }
  ];
  function section(key) {
    var id = 'adminTab' + cap(key), el = $(id);
    if (el) return el;
    el = document.createElement('div'); el.id = id; el.style.display = 'none';
    var anchor = $('adminTabReviews'); anchor.parentNode.insertBefore(el, anchor.nextSibling);
    return el;
  }
  A.init = function () {
    var nav = $('adminMainTabs'); if (!nav) return;
    TABS.forEach(function (t) {
      var btn = nav.querySelector('[data-mrtab="' + t.key + '"]');
      if (!btn) {
        btn = document.createElement('button'); btn.setAttribute('data-mrtab', t.key); btn.textContent = t.label;
        btn.onclick = function (e) { switchAdminTab(e, t.key); };
        nav.appendChild(btn); section(t.key);
      }
      btn.style.display = t.can() ? '' : 'none';
    });
    /* التبويبات الأصلية حسب الصلاحية */
    var orig = nav.querySelectorAll('button:not([data-mrtab])');
    var perms = ['orders', 'coupons', 'reviews'];
    orig.forEach(function (b, i) { var p = perms[i]; if (p) b.style.display = (p === 'orders' ? (MR.can('orders') || MR.can('orders.read')) : MR.can(p)) ? '' : 'none'; });
    /* لو التبويب الحالي مش مسموح → أول تبويب مسموح */
    var active = nav.querySelector('button.active');
    if (!active || active.style.display === 'none') {
      var first = Array.prototype.find.call(nav.querySelectorAll('button'), function (b) { return b.style.display !== 'none'; });
      if (first) first.click();
    }
  };
  /* تنبيه واضح لما اللوحة شغالة بوضع الانتقال (من غير Firebase Auth) */
  A.legacyBanner = function () {
    var dash = $('adminDashboard'), old = $('mrLegacyBanner');
    if (!dash) return;
    if (!MR.isLegacyAdmin()) { if (old) old.remove(); return; }
    if (old) return;
    var b = document.createElement('div'); b.id = 'mrLegacyBanner';
    b.style.cssText = 'margin:10px 14px;padding:10px 12px;border-radius:10px;background:#FFF4D6;border-right:4px solid #b26a00;color:#5a3b00;font-size:.82rem;line-height:1.7;font-weight:700;';
    b.innerHTML = '⚠️ لوحة التحكم شغالة بوضع الانتقال (من غير Firebase Auth) — كل حاجة شغالة زي زمان، لكن مفيش حماية من الخادم لحد ما تفعّل Authentication وتنشر القواعد. افتح <b>أدوات النظام ← فحص</b> لمعرفة السبب.';
    var head = dash.querySelector('.admin-main-tabs') || dash.firstChild; head.parentNode.insertBefore(b, head);
  };
  A.onTab = function (key) {
    var t = TABS.find(function (x) { return x.key === key; });
    if (t && t.can()) t.render();
  };
  A.afterLoad = function () {
    A.init();
    A.legacyBanner();
    A.initInventoryIfMissing();
    A.lowStockToast();
    if (typeof autoRestoreCancelledStock === 'function') autoRestoreCancelledStock();
  };

  /* ---------------- المخزون ---------------- */
  var LOW = 3;
  A.invOf = function (p) { return INVENTORY[String(p.id)] || null; };
  A.initInventoryIfMissing = async function () {
    if (!MR.can('inventory') || !PRODUCTS.length) return;
    var upd = {}; var n = 0;
    PRODUCTS.forEach(function (p) {
      var k = String(p._key != null ? p.id : p.id);
      if (!INVENTORY[k]) { var s = p._legacyStock !== undefined ? p._legacyStock : p.stock; upd['inventory/' + k + '/total'] = Number(s) >= 0 ? Number(s) : 0; n++; }
    });
    if (!n) return;
    var r = await mrWrite(function () { return dbMultiUpdate(upd, 'initInventory'); }, 'initInventory');
    if (r.ok) showToast('تم تهيئة المخزون لـ ' + n + ' منتج ✓', 'ok');
  };
  A.lowStockToast = function () {
    if (!MR.can('inventory')) return;
    var low = PRODUCTS.filter(function (p) { return stockOf(p) <= LOW; });
    if (low.length) showToast('تنبيه مخزون: ' + low.length + ' منتج قرب ينفد أو نفد', 'info');
  };
  function renderInventory() {
    var el = section('inventory');
    var out = PRODUCTS.filter(function (p) { return stockOf(p) <= 0; });
    var low = PRODUCTS.filter(function (p) { return stockOf(p) > 0 && stockOf(p) <= LOW; });
    var rows = PRODUCTS.map(function (p) {
      var inv = A.invOf(p), tot = stockOf(p), v = inv && inv.v ? Object.keys(inv.v).map(function (k) { return esc(k.replace('|', ' / ')) + ': <b>' + MR.num(inv.v[k]) + '</b>'; }).join('<br>') : '—';
      var badge = tot <= 0 ? '<span style="color:#B3261E;font-weight:800">نفد</span>' : tot <= LOW ? '<span style="color:#b26a00;font-weight:800">قرب ينفد</span>' : '<span style="color:var(--ok);font-weight:800">متاح</span>';
      return '<tr><td>' + esc(p.name) + '</td><td style="font-family:var(--ff-mono)">' + tot + '</td><td>' + badge + '</td><td style="font-size:.75rem">' + v + '</td>' +
        '<td><button class="btn-mark" onclick="MRAdmin.editStock(' + MR.num(p.id) + ')">تعديل</button> <button class="btn-mark" style="background:#6b6b6b" onclick="MRAdmin.editVariants(' + MR.num(p.id) + ')">متغيرات</button></td></tr>';
    }).join('');
    el.innerHTML =
      '<div class="admin-table-wrapper" style="margin-bottom:14px;">' +
      (out.length || low.length ? '<div style="padding:10px 12px;background:#FFF4D6;border-right:3px solid #b26a00;border-radius:6px;margin-bottom:12px;font-weight:700;font-size:.86rem;">' +
        (out.length ? '❌ نفد: ' + out.map(function (p) { return esc(p.name); }).join('، ') + '<br>' : '') + (low.length ? '⚠️ قرب ينفد (≤ ' + LOW + '): ' + low.map(function (p) { return esc(p.name) + ' (' + stockOf(p) + ')'; }).join('، ') : '') + '</div>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><button class="btn btn-outline btn-sm" onclick="MRAdmin.showInvLog()">📜 سجل حركة المخزون</button><button class="btn btn-outline btn-sm" onclick="MRAdmin.exportInventory()">⬇️ تصدير CSV</button></div>' +
      '<table class="admin-table"><thead><tr><th>المنتج</th><th>الكمية</th><th>الحالة</th><th>المتغيرات</th><th>إجراء</th></tr></thead><tbody>' + rows + '</tbody></table></div><div id="mrInvLog"></div>';
  }
  A.editStock = function (pid) {
    var p = findProduct(pid); if (!p) return;
    var inv = A.invOf(p);
    if (inv && inv.v && Object.keys(inv.v).length) { showToast('المنتج ده مخزونه بالمتغيرات — عدّل من زر "متغيرات"', 'info'); return; }
    var cur = stockOf(p);
    A.modal('تعديل مخزون: ' + p.name,
      '<div class="field"><label>الكمية الحالية: <b>' + cur + '</b> — الكمية الجديدة</label><input type="number" id="mrInvNew" min="0" value="' + cur + '"></div>' +
      '<div class="field"><label>السبب</label><select id="mrInvWhy" class="mr-status-select" style="width:100%"><option>جرد</option><option>وارد جديد</option><option>تالف</option><option>مرتجع</option><option>تصحيح خطأ</option><option>أخرى</option></select></div>',
      async function () {
        var target = Math.floor(Number($('mrInvNew').value));
        if (!(target >= 0)) { showToast('اكتب كمية صحيحة', 'err'); return false; }
        await A.setTotal(pid, target, $('mrInvWhy').value);
      });
  };
  /* بنحسب الفرق ونطبقه بـ transaction عشان مبيمسحش بيع حصل أثناء التعديل */
  A.setTotal = async function (pid, target, reason) {
    try {
      var ref = db().ref('inventory/' + pid + '/total');
      var before = (await ref.once('value')).val();
      var after;
      if (typeof before !== 'number') { await ref.set(target); after = target; before = 0; }
      else { var delta = target - before; var r = await ref.transaction(function (c) { return (typeof c === 'number' ? c : 0) + delta; }); after = r.snapshot.val(); }
      var lk = db().ref('inventoryLog').push().key;
      await db().ref('inventoryLog/' + lk).set({ ts: Date.now(), pid: String(pid), delta: after - before, after: after, reason: reason || 'manual', by: MR.who() });
      MR.activity('inventory.set', pname(pid), { from: before, to: after, reason: reason });
      showToast('تم تحديث المخزون ✓', 'ok');
    } catch (e) { console.warn(e); showToast('تعذر تحديث المخزون', 'err'); return false; }
  };
  A.editVariants = function (pid) {
    var p = findProduct(pid); if (!p) return;
    var sizes = p.sizes && p.sizes.length ? p.sizes : [''];
    var colors = p.colors && p.colors.length ? p.colors.map(function (c) { return c.name; }) : [''];
    if (sizes.length === 1 && !sizes[0] && colors.length === 1 && !colors[0]) { showToast('المنتج ده ملوش مقاسات/ألوان', 'info'); return; }
    var inv = A.invOf(p) || {}, v = inv.v || {};
    var cells = [];
    sizes.forEach(function (s) { colors.forEach(function (c) { var k = vKey(s, c); cells.push('<div class="field" style="margin:0"><label style="font-size:.75rem">' + esc((s || '—') + ' / ' + (c || '—')) + '</label><input type="number" min="0" data-vk="' + esc(k) + '" value="' + (typeof v[k] === 'number' ? v[k] : 0) + '"></div>'); }); });
    A.modal('مخزون المتغيرات: ' + p.name,
      '<p style="font-size:.8rem;color:var(--ink-soft);margin:0 0 10px">الكمية الإجمالية = مجموع المتغيرات. لو سبت كله صفر هيتقفل البيع.</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;">' + cells.join('') + '</div>' +
      '<label style="display:flex;gap:6px;align-items:center;margin-top:10px;font-size:.8rem"><input type="checkbox" id="mrVarOff"> إلغاء مخزون المتغيرات (الرجوع لرقم واحد للمنتج)</label>',
      async function (wrap) {
        var before = stockOf(p), vmap = {}, sum = 0;
        wrap.querySelectorAll('input[data-vk]').forEach(function (i) { var n = Math.max(0, Math.floor(Number(i.value) || 0)); vmap[i.getAttribute('data-vk')] = n; sum += n; });
        var upd = {}, off = $('mrVarOff').checked;
        if (off) { upd['inventory/' + pid + '/v'] = null; upd['inventory/' + pid + '/total'] = before; }
        else { upd['inventory/' + pid + '/v'] = vmap; upd['inventory/' + pid + '/total'] = sum; }
        var lk = db().ref('inventoryLog').push().key;
        upd['inventoryLog/' + lk] = { ts: Date.now(), pid: String(pid), delta: (off ? 0 : sum - before), after: off ? before : sum, reason: 'variants', by: MR.who() };
        var r = await mrWrite(function () { return dbMultiUpdate(upd, 'variants'); }, 'variants');
        if (!r.ok && !r.pending) return false;
        MR.activity('inventory.variants', p.name, { total: sum });
        renderInventory();
      });
  };
  A.showInvLog = async function () {
    var box = $('mrInvLog'); box.innerHTML = '<p>جاري التحميل…</p>';
    try {
      var s = await db().ref('inventoryLog').orderByChild('ts').limitToLast(150).once('value');
      var list = []; s.forEach(function (c) { list.push(c.val()); }); list.sort(function (a, b) { return b.ts - a.ts; });
      box.innerHTML = '<div class="admin-table-wrapper"><table class="admin-table"><thead><tr><th>الوقت</th><th>المنتج</th><th>التغيير</th><th>بعد</th><th>السبب</th><th>بواسطة</th></tr></thead><tbody>' +
        list.map(function (l) { return '<tr><td>' + esc(fmt(l.ts)) + '</td><td>' + esc(pname(l.pid)) + '</td><td style="color:' + (l.delta < 0 ? '#B3261E' : 'var(--ok)') + ';font-weight:800">' + (l.delta > 0 ? '+' : '') + MR.num(l.delta) + '</td><td>' + MR.num(l.after) + '</td><td>' + esc(l.reason || '') + (l.orderKey ? ' <small>#' + esc(String(l.orderKey).replace(/^o|_.*$/g, '')) + '</small>' : '') + '</td><td style="font-size:.72rem">' + esc(l.by || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    } catch (e) { box.innerHTML = '<p style="color:#B3261E">تعذر تحميل السجل (محتاج صلاحية).</p>'; }
  };
  A.exportInventory = function () {
    var rows = [['المنتج', 'الكمية', 'متغير', 'كمية المتغير']];
    PRODUCTS.forEach(function (p) { var inv = A.invOf(p); if (inv && inv.v && Object.keys(inv.v).length) Object.keys(inv.v).forEach(function (k) { rows.push([p.name, stockOf(p), k.replace('|', ' / '), inv.v[k]]); }); else rows.push([p.name, stockOf(p), '', '']); });
    A.csv('mrstore-inventory-' + stamp() + '.csv', rows);
  };

  /* ---------------- التقارير ---------------- */
  var repRange = '30';
  function inRange(o) { if (repRange === 'all') return true; var t = Number(o.createdAt || o.id) || 0; return t >= Date.now() - Number(repRange) * 86400000; }
  A.setRange = function (r) { repRange = r; renderReports(); };
  function renderReports() {
    var el = section('reports');
    var all = ORDERS.filter(inRange);
    var live = all.filter(function (o) { return normStatus(o.status) !== 'cancelled'; });
    var delivered = all.filter(function (o) { return normStatus(o.status) === 'delivered'; });
    var refunded = delivered.filter(function (o) { return o.returnRequest && o.returnRequest.status === 'refunded'; });
    var realized = delivered.filter(function (o) { return !(o.returnRequest && o.returnRequest.status === 'refunded'); });
    var sum = function (a) { return a.reduce(function (s, o) { return s + MR.num(o.total); }, 0); };
    var avg = live.length ? sum(live) / live.length : 0;
    var byProd = {};
    live.forEach(function (o) { (o.items || []).forEach(function (it) { var k = it.name || pname(it.id); byProd[k] = byProd[k] || { qty: 0, rev: 0 }; byProd[k].qty += MR.num(it.qty); byProd[k].rev += MR.num(it.price) * MR.num(it.qty); }); });
    var top = Object.keys(byProd).map(function (k) { return [k, byProd[k].qty, byProd[k].rev]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var daily = {}, monthly = {};
    live.forEach(function (o) { var d = new Date(Number(o.createdAt || o.id)); var dk = d.toISOString().slice(0, 10), mk = dk.slice(0, 7); daily[dk] = (daily[dk] || 0) + MR.num(o.total); monthly[mk] = (monthly[mk] || 0) + MR.num(o.total); });
    var dKeys = Object.keys(daily).sort().slice(-14), maxD = Math.max.apply(null, dKeys.map(function (k) { return daily[k]; }).concat([1]));
    var card = function (l, v, sub) { return '<div class="admin-stat-card"><div class="admin-stat-label">' + l + '</div><div class="admin-stat-value" style="font-size:1.15rem">' + v + '</div>' + (sub ? '<small style="color:var(--ink-soft)">' + sub + '</small>' : '') + '</div>'; };
    var rangeBtn = function (r, l) { return '<button class="filter-tab ' + (repRange === r ? 'active' : '') + '" onclick="MRAdmin.setRange(\'' + r + '\')">' + l + '</button>'; };
    el.innerHTML =
      '<div class="admin-toolbar"><div class="filter-tabs">' + rangeBtn('1', 'النهارده') + rangeBtn('7', '7 أيام') + rangeBtn('30', '30 يوم') + rangeBtn('all', 'الكل') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" onclick="MRAdmin.exportOrders()">⬇️ طلبات CSV/Excel</button><button class="btn btn-outline btn-sm" onclick="MRAdmin.exportReport()">⬇️ التقرير CSV</button></div></div>' +
      '<div class="admin-stats">' +
      card('عدد الطلبات', all.length, 'جديد: ' + all.filter(function (o) { return normStatus(o.status) === 'pending'; }).length) +
      card('قيمة الطلبات الجارية', money(sum(live)), 'غير ملغية') +
      card('مبيعات محققة', money(sum(realized)), 'مسلّمة بدون مرتجع') +
      card('متوسط قيمة الطلب', money(Math.round(avg)), '') + '</div>' +
      '<div class="admin-stats">' + card('تم التوصيل', delivered.length, '') + card('ملغية', all.length - live.length, '') + card('مرتجعة', refunded.length, money(sum(refunded))) + card('طلبات استبدال/استرجاع', all.filter(function (o) { return o.returnRequest; }).length, '') + '</div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">الأكثر مبيعاً</h4><table class="admin-table"><thead><tr><th>المنتج</th><th>القطع</th><th>الإيراد</th></tr></thead><tbody>' +
      (top.map(function (t) { return '<tr><td>' + esc(t[0]) + '</td><td>' + t[1] + '</td><td>' + money(t[2]) + '</td></tr>'; }).join('') || '<tr><td colspan="3">لا بيانات</td></tr>') + '</tbody></table></div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">المبيعات اليومية (آخر 14 يوم)</h4>' +
      (dKeys.map(function (k) { return '<div style="display:flex;align-items:center;gap:8px;font-size:.78rem;margin:3px 0"><span style="width:78px;font-family:var(--ff-mono)">' + k.slice(5) + '</span><div style="flex:1;background:var(--line);border-radius:4px;height:14px"><div style="width:' + Math.round(daily[k] / maxD * 100) + '%;background:var(--denim,#5366DF);height:14px;border-radius:4px"></div></div><b style="min-width:80px;text-align:left">' + money(daily[k]) + '</b></div>'; }).join('') || 'لا بيانات') + '</div>' +
      '<div class="admin-table-wrapper"><h4 style="margin-bottom:10px">المبيعات الشهرية</h4><table class="admin-table"><thead><tr><th>الشهر</th><th>القيمة</th></tr></thead><tbody>' +
      (Object.keys(monthly).sort().reverse().map(function (k) { return '<tr><td>' + k + '</td><td>' + money(monthly[k]) + '</td></tr>'; }).join('') || '<tr><td colspan="2">لا بيانات</td></tr>') + '</tbody></table></div>';
  }
  A.exportOrders = function () {
    var rows = [['رقم الطلب', 'التاريخ', 'الحالة', 'الاسم', 'الهاتف', 'المحافظة', 'العنوان', 'المنتجات', 'المجموع الفرعي', 'الخصم', 'الشحن', 'الإجمالي', 'الكوبون']];
    ORDERS.filter(inRange).forEach(function (o) {
      rows.push([o.id, o.date, (ORDER_STATUS[normStatus(o.status)] || {}).ar, o.name, o.phone, o.city, o.address,
        (o.items || []).map(function (i) { return (i.name || pname(i.id)) + (i.size ? ' [' + i.size + ']' : '') + (i.color ? ' [' + i.color + ']' : '') + ' x' + i.qty; }).join(' | '),
        o.subtotal != null ? o.subtotal : '', o.discount || 0, o.shipping || 0, o.total, o.coupon ? o.coupon.code : '']);
    });
    A.csv('mrstore-orders-' + stamp() + '.csv', rows);
    MR.activity('export.orders', 'orders', { n: rows.length - 1 });
  };
  A.exportReport = function () {
    var live = ORDERS.filter(inRange).filter(function (o) { return normStatus(o.status) !== 'cancelled'; });
    var byDay = {}; live.forEach(function (o) { var k = new Date(Number(o.createdAt || o.id)).toISOString().slice(0, 10); byDay[k] = byDay[k] || [0, 0]; byDay[k][0]++; byDay[k][1] += MR.num(o.total); });
    var rows = [['اليوم', 'عدد الطلبات', 'القيمة']].concat(Object.keys(byDay).sort().map(function (k) { return [k, byDay[k][0], byDay[k][1]]; }));
    A.csv('mrstore-report-' + stamp() + '.csv', rows);
  };

  /* ---------------- الشحن حسب المحافظة ---------------- */
  function renderShipping() {
    var el = section('shipping'), s = MR.shipping || { enabled: false, defaultPrice: 0, freeOver: 0, rates: {} };
    el.innerHTML = '<div class="admin-table-wrapper"><h4 style="margin-bottom:12px">أسعار الشحن</h4>' +
      '<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px;font-weight:700"><input type="checkbox" id="mrShipOn" ' + (s.enabled ? 'checked' : '') + '> تفعيل حساب الشحن</label>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:140px"><label>السعر الافتراضي (ج.م)</label><input type="number" id="mrShipDef" min="0" value="' + MR.num(s.defaultPrice) + '"></div>' +
      '<div class="field" style="flex:1;min-width:140px"><label>شحن مجاني لو الطلب ≥ (0 = معطّل)</label><input type="number" id="mrShipFree" min="0" value="' + MR.num(s.freeOver) + '"></div></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:10px">' +
      A.GOVS.map(function (g) { var r = s.rates && typeof s.rates[g] === 'number' ? s.rates[g] : ''; return '<div class="field" style="margin:0"><label style="font-size:.75rem">' + esc(g) + '</label><input type="number" min="0" data-gov="' + esc(g) + '" value="' + r + '" placeholder="افتراضي"></div>'; }).join('') + '</div>' +
      '<button class="btn btn-primary" style="margin-top:14px" onclick="MRAdmin.saveShipping()">حفظ</button></div>';
  }
  A.saveShipping = async function () {
    var rates = {};
    document.querySelectorAll('#adminTabShipping input[data-gov]').forEach(function (i) { if (i.value !== '' && Number(i.value) >= 0) rates[i.getAttribute('data-gov')] = Number(i.value); });
    var data = { enabled: $('mrShipOn').checked, defaultPrice: Math.max(0, Number($('mrShipDef').value) || 0), freeOver: Math.max(0, Number($('mrShipFree').value) || 0), rates: rates, updatedAt: Date.now() };
    var r = await mrWrite(function () { return MR.track(db().ref('settings/shipping').set(data), 'shipping'); }, 'shipping');
    if (r.ok) { MR.shipping = data; MR.activity('shipping.save', 'settings/shipping', { enabled: data.enabled, def: data.defaultPrice }); showToast('تم حفظ أسعار الشحن ✓', 'ok'); }
  };

  /* ---------------- الدعم والمرتجعات ---------------- */
  var TICKETS = [];
  A.setTickets = function (l) { TICKETS = l; if ($('adminTabSupport') && $('adminTabSupport').style.display !== 'none') renderSupport(); };
  var TLABEL = { open: 'مفتوحة', in_progress: 'جاري المتابعة', closed: 'مغلقة' };
  window.mrReturnStatusLabel = function (s) { return ({ requested: 'قيد المراجعة', approved: 'تمت الموافقة', rejected: 'مرفوض', refunded: 'تم الاسترجاع/الاستبدال' })[s] || s; };
  function renderSupport() {
    var el = section('support');
    var returns = ORDERS.filter(function (o) { return o.returnRequest; });
    el.innerHTML = '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">تذاكر الدعم</h4>' +
      (TICKETS.length ? TICKETS.map(function (t) {
        var reps = t.replies ? Object.values(t.replies).sort(function (a, b) { return a.ts - b.ts; }) : [];
        return '<div class="order-card" style="margin-bottom:10px"><div class="order-card-head"><div><span class="order-num">' + esc(t.ref) + '</span><span class="order-date">' + esc(fmt(t.createdAt)) + '</span></div><div class="order-status">' + esc(TLABEL[t.status] || t.status) + '</div></div>' +
          '<div style="font-size:.85rem"><b>' + esc(t.name || '') + '</b> — ' + esc(t.email || '') + (t.orderId ? ' — طلب #' + esc(t.orderId) : '') + '<p style="margin:6px 0"><b>' + esc(t.subject) + '</b><br>' + esc(t.message) + '</p>' +
          reps.map(function (r) { return '<div style="margin:4px 0;padding:6px 10px;border-radius:8px;background:' + (r.by === 'staff' ? '#E8F0FB' : '#f3f3f3') + '"><small>' + (r.by === 'staff' ? 'الدعم' : 'العميل') + ' • ' + esc(fmt(r.ts)) + '</small><br>' + esc(r.text) + '</div>'; }).join('') + '</div>' +
          '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><input type="text" id="mrRep-' + esc(t._key) + '" placeholder="اكتب رد…" style="flex:1;min-width:160px;padding:7px;border:1.5px solid var(--line);border-radius:8px">' +
          '<button class="btn-mark" onclick="MRAdmin.replyTicket(' + MR.jsArg(t._key) + ')">رد</button>' +
          '<select class="mr-status-select" onchange="MRAdmin.setTicketStatus(' + MR.jsArg(t._key) + ', this.value)">' + Object.keys(TLABEL).map(function (k) { return '<option value="' + k + '" ' + (t.status === k ? 'selected' : '') + '>' + TLABEL[k] + '</option>'; }).join('') + '</select></div></div>';
      }).join('') : '<p>لا توجد تذاكر.</p>') + '</div>' +
      '<div class="admin-table-wrapper"><h4 style="margin-bottom:10px">طلبات الاستبدال/الاسترجاع</h4>' +
      (returns.length ? '<table class="admin-table"><thead><tr><th>الطلب</th><th>النوع</th><th>السبب</th><th>الحالة</th></tr></thead><tbody>' + returns.map(function (o) { var r = o.returnRequest; return '<tr><td>#' + esc(o.id) + ' ' + esc(o.name) + '</td><td>' + (r.type === 'exchange' ? 'استبدال' : 'استرجاع') + '</td><td>' + esc(r.reason || '') + '</td><td>' + esc(mrReturnStatusLabel(r.status)) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>لا توجد طلبات.</p>') + '</div>';
  }
  A.replyTicket = async function (key) {
    var inp = $('mrRep-' + key), text = inp && inp.value.trim(); if (!text) return;
    var upd = {}, lk = db().ref().push().key;
    upd['tickets/' + key + '/replies/' + lk] = { by: 'staff', text: text.slice(0, 600), ts: Date.now() };
    upd['tickets/' + key + '/status'] = 'in_progress'; upd['tickets/' + key + '/updatedAt'] = Date.now();
    var r = await mrWrite(function () { return dbMultiUpdate(upd, 'ticketReply'); }, 'ticketReply');
    if (r.ok) { MR.activity('ticket.reply', key, {}); showToast('تم الرد ✓', 'ok'); }
  };
  A.setTicketStatus = async function (key, status) {
    var r = await mrWrite(function () { return MR.track(db().ref('tickets/' + key).update({ status: status, updatedAt: Date.now() }), 'ticketStatus'); }, 'ticketStatus');
    if (r.ok) MR.activity('ticket.status', key, { status: status });
  };
  window.mrReviewReturn = async function (orderKey, action) {
    var o = ORDERS.find(function (x) { return x._key === orderKey; }); if (!o || !o.returnRequest) return;
    if (!MR.can('support')) { showToast('مش مسموح', 'err'); return; }
    var restock = false;
    if (action === 'refunded' && o.returnRequest.type === 'return' && o.qtyByProduct && MR.can('inventory')) restock = await showConfirm('إرجاع للمخزون', 'ترجّع القطع المرتجعة للمخزون؟', 'info');
    var r = await mrWrite(function () { return dbMultiUpdate({ ['orders/' + orderKey + '/returnRequest/status']: action, ['orders/' + orderKey + '/returnRequest/reviewedBy']: MR.who(), ['orders/' + orderKey + '/returnRequest/reviewedAt']: Date.now() }, 'returnReview'); }, 'returnReview');
    if (!r.ok && !r.pending) return;
    o.returnRequest.status = action;
    MR.activity('return.' + action, '#' + o.id, {});
    if (action === 'refunded' && window.MRC) MRC.onRefund(o);
    if (restock) {
      var items = o.returnRequest.items && o.returnRequest.items.length ? o.returnRequest.items : o.items;
      for (var i = 0; i < items.length; i++) { var it = items[i]; try { await db().ref('inventory/' + it.id + '/total').transaction(function (c) { return typeof c === 'number' ? c + MR.num(it.qty) : c; }); if (it.vk) await db().ref('inventory/' + it.id + '/v/' + it.vk).transaction(function (c) { return typeof c === 'number' ? c + MR.num(it.qty) : c; }); } catch (e) { console.warn(e); } }
    }
    renderAdminOrders(); updateAdminStats();
    showToast('تم تحديث طلب الاسترجاع ✓', 'ok');
  };

  /* ---------------- إعدادات المتجر: النقاط • صفوف الرئيسية • السياسات • دليل المقاسات ---------------- */
  var POL_KEYS = [['privacy', 'سياسة الخصوصية'], ['shipping', 'سياسة الشحن'], ['returns', 'الاستبدال والاسترجاع'], ['terms', 'شروط الاستخدام'], ['contact', 'تواصل معنا']];
  var ROW_LABEL = { new: 'وصل حديثاً', best: 'الأكثر مبيعاً', deals: 'عروض اليوم' };
  function renderStore() {
    var el = section('store'), pt = window.MRC ? MRC.pointsCfg() : { enabled: true, earnPerEgp: 10, redeemValue: 0.5, minRedeem: 20 };
    var rows = window.MRC ? MRC.homeRows() : [];
    var guide = MR.sizeGuide && MR.sizeGuide.rows ? [MR.sizeGuide.cols.join(',')].concat(MR.sizeGuide.rows.map(function (r) { return r.join(','); })).join('\n') : '';
    var pol = MR.policies || {};
    el.innerHTML =
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">⭐ نظام النقاط</h4>' +
      '<label style="display:flex;gap:8px;align-items:center;margin-bottom:8px;font-weight:700"><input type="checkbox" id="mrPtOn" ' + (pt.enabled ? 'checked' : '') + '> مفعّل</label>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:130px"><label>نقطة لكل (ج.م)</label><input type="number" id="mrPtEarn" min="1" value="' + pt.earnPerEgp + '"></div><div class="field" style="flex:1;min-width:130px"><label>قيمة النقطة (ج.م)</label><input type="number" step="0.1" id="mrPtVal" min="0.1" value="' + pt.redeemValue + '"></div><div class="field" style="flex:1;min-width:130px"><label>أقل استبدال (نقطة)</label><input type="number" id="mrPtMin" min="1" value="' + pt.minRedeem + '"></div></div>' +
      '<p style="font-size:.78rem;color:var(--ink-soft)">النقاط بتتمنح تلقائياً لما الطلب يتحول لـ "تم التوصيل"، وبتتخصم لو الطلب اتلغى أو اترجع.</p></div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">🏠 صفوف الصفحة الرئيسية (بالترتيب)</h4>' +
      rows.map(function (r, i) { return '<div data-row="' + esc(r.key) + '" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><span style="min-width:90px;font-weight:700">' + esc(ROW_LABEL[r.key] || r.key) + '</span><label><input type="checkbox" class="rw-on" ' + (r.enabled !== false ? 'checked' : '') + '> ظاهر</label><input class="rw-title" value="' + esc(r.title || '') + '" style="flex:1;min-width:120px;padding:6px;border:1.5px solid var(--line);border-radius:8px"><input type="number" class="rw-limit" min="1" max="20" value="' + MR.num(r.limit, 8) + '" style="width:70px;padding:6px;border:1.5px solid var(--line);border-radius:8px"><button class="btn-mark" onclick="MRAdmin.moveRow(' + i + ',-1)">↑</button><button class="btn-mark" onclick="MRAdmin.moveRow(' + i + ',1)">↓</button></div>'; }).join('') + '</div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">📏 دليل المقاسات</h4><p style="font-size:.78rem;color:var(--ink-soft)">السطر الأول عناوين الأعمدة، وباقي السطور صفوف، القيم مفصولة بفاصلة. سيبه فاضي للجدول الافتراضي.</p><textarea id="mrGuide" rows="6" style="width:100%;padding:8px;border:1.5px solid var(--line);border-radius:8px;font-family:var(--ff-mono)">' + esc(guide) + '</textarea></div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">📄 السياسات (سيبها فاضية لاستخدام النص الافتراضي)</h4>' + POL_KEYS.map(function (k) { return '<div class="field"><label>' + k[1] + '</label><textarea data-pol="' + k[0] + '" rows="3" style="width:100%;padding:8px;border:1.5px solid var(--line);border-radius:8px">' + esc(pol[k[0]] || '') + '</textarea></div>'; }).join('') + '</div>' +
      '<button class="btn btn-primary" onclick="MRAdmin.saveStore()">حفظ الإعدادات</button>';
  }
  A.moveRow = function (i, d) { var rows = MRC.homeRows().slice(), j = i + d; if (j < 0 || j >= rows.length) return; var t = rows[i]; rows[i] = rows[j]; rows[j] = t; MR.homeRowsCfg = { rows: rows }; renderStore(); };
  A.saveStore = async function () {
    var upd = {};
    upd['settings/points'] = { enabled: $('mrPtOn').checked, earnPerEgp: Math.max(1, Number($('mrPtEarn').value) || 10), redeemValue: Math.max(0.1, Number($('mrPtVal').value) || 0.5), minRedeem: Math.max(1, Number($('mrPtMin').value) || 20) };
    var rows = []; document.querySelectorAll('#adminTabStore [data-row]').forEach(function (d) { rows.push({ key: d.getAttribute('data-row'), enabled: d.querySelector('.rw-on').checked, title: d.querySelector('.rw-title').value.trim().slice(0, 40), limit: Math.max(1, Math.min(20, Number(d.querySelector('.rw-limit').value) || 8)) }); });
    upd['settings/homeRows'] = { rows: rows };
    var g = $('mrGuide').value.trim();
    if (g) { var lines = g.split('\n').map(function (l) { return l.split(',').map(function (c) { return c.trim(); }); }); upd['settings/sizeGuide'] = { cols: lines[0], rows: lines.slice(1).filter(function (r) { return r.length === lines[0].length; }) }; } else upd['settings/sizeGuide'] = null;
    document.querySelectorAll('#adminTabStore textarea[data-pol]').forEach(function (t) { upd['settings/policies/' + t.getAttribute('data-pol')] = t.value.trim() || null; });
    var r = await mrWrite(function () { return dbMultiUpdate(upd, 'storeSettings'); }, 'storeSettings');
    if (r.ok) { MR.activity('settings.store', 'settings', {}); showToast('تم حفظ إعدادات المتجر ✓', 'ok'); }
  };

  /* ---------------- الموظفون والصلاحيات ---------------- */
  var ROLE_AR = { owner: 'مالك', manager: 'مدير', orders: 'موظف طلبات', inventory: 'موظف مخزون', support: 'خدمة عملاء' };
  async function renderStaff() {
    var el = section('staff'); el.innerHTML = '<div class="admin-table-wrapper"><p>جاري التحميل…</p></div>';
    var list = []; try { var s = await db().ref('staff').once('value'); s.forEach(function (c) { var v = c.val(); v.uid = c.key; list.push(v); }); } catch (e) { el.innerHTML = '<div class="admin-table-wrapper"><p>مش مسموح.</p></div>'; return; }
    el.innerHTML = '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:10px">إضافة موظف</h4><p style="font-size:.8rem;color:var(--ink-soft)">الموظف لازم يكون سجّل دخول للتطبيق مرة واحدة على الأقل بنفس الإيميل.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="email" id="mrStaffEmail" placeholder="البريد الإلكتروني" style="flex:1;min-width:200px;padding:8px;border:1.5px solid var(--line);border-radius:8px"><select id="mrStaffRole" class="mr-status-select">' +
      Object.keys(ROLE_AR).filter(function (r) { return r !== 'owner'; }).map(function (r) { return '<option value="' + r + '">' + ROLE_AR[r] + '</option>'; }).join('') + '</select><button class="btn btn-primary btn-sm" onclick="MRAdmin.addStaff()">إضافة</button></div></div>' +
      '<div class="admin-table-wrapper"><table class="admin-table"><thead><tr><th>الموظف</th><th>الدور</th><th>حذف</th></tr></thead><tbody>' +
      (list.map(function (m) { return '<tr><td>' + esc(m.email || m.uid) + '</td><td>' + esc(ROLE_AR[m.role] || m.role) + '</td><td><button style="color:var(--stamp);font-weight:bold" onclick="MRAdmin.removeStaff(' + MR.jsArg(m.uid) + ')">حذف</button></td></tr>'; }).join('') || '<tr><td colspan="3">لا يوجد موظفون (المالك محدد بالإيميل في القواعد).</td></tr>') + '</tbody></table></div>';
  }
  A.addStaff = async function () {
    var email = ($('mrStaffEmail').value || '').trim().toLowerCase(), role = $('mrStaffRole').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { showToast('اكتب إيميل صحيح', 'err'); return; }
    try {
      var q = await db().ref('users').orderByChild('email').equalTo(email).once('value'); var uid = null; q.forEach(function (c) { uid = c.val().uid || c.key; });
      if (!uid) { showToast('المستخدم ده مش مسجل في التطبيق لسه', 'err'); return; }
      await db().ref('staff/' + uid).set({ role: role, email: email, addedBy: MR.who(), addedAt: Date.now() });
      MR.activity('staff.add', email, { role: role }); showToast('تمت إضافة الموظف ✓', 'ok'); renderStaff();
    } catch (e) { console.warn(e); showToast('تعذر الإضافة', 'err'); }
  };
  A.removeStaff = async function (uid) {
    if (!await showConfirm('حذف موظف', 'هيتم سحب كل صلاحياته. متأكد؟')) return;
    try { await db().ref('staff/' + uid).remove(); MR.activity('staff.remove', uid, {}); showToast('تم الحذف ✓', 'ok'); renderStaff(); } catch (e) { showToast('تعذر الحذف', 'err'); }
  };

  /* ---------------- سجل النشاط ---------------- */
  async function renderActivity() {
    var el = section('activity'); el.innerHTML = '<div class="admin-table-wrapper"><p>جاري التحميل…</p></div>';
    try {
      var s = await db().ref('activityLog').orderByChild('ts').limitToLast(200).once('value'); var l = []; s.forEach(function (c) { l.push(c.val()); }); l.sort(function (a, b) { return b.ts - a.ts; });
      el.innerHTML = '<div class="admin-table-wrapper"><table class="admin-table"><thead><tr><th>الوقت</th><th>بواسطة</th><th>الإجراء</th><th>الهدف</th><th>تفاصيل</th></tr></thead><tbody>' +
        l.map(function (a) { return '<tr><td>' + esc(fmt(a.ts)) + '</td><td style="font-size:.75rem">' + esc(a.by || '') + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.target || '') + '</td><td style="font-size:.72rem">' + esc(a.detail ? JSON.stringify(a.detail) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    } catch (e) { el.innerHTML = '<div class="admin-table-wrapper"><p>مش مسموح بعرض السجل.</p></div>'; }
  }

  /* ---------------- أدوات النظام ---------------- */
  function renderTools() {
    var el = section('tools');
    el.innerHTML = '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:8px">نسخة احتياطية</h4><p style="font-size:.82rem;color:var(--ink-soft)">بتنزّل ملف JSON فيه المنتجات والمخزون والطلبات والكوبونات والتقييمات والإعدادات. خدها قبل أي تغيير كبير.</p><button class="btn btn-primary btn-sm" onclick="MRAdmin.backup()">⬇️ تنزيل نسخة احتياطية</button></div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:8px">تهيئة المخزون</h4><p style="font-size:.82rem;color:var(--ink-soft)">بتنقل كميات المنتجات القديمة لنظام المخزون الجديد (آمن، بينشئ الناقص بس).</p><button class="btn btn-outline btn-sm" onclick="MRAdmin.initInventoryIfMissing().then(function(){showToast(\'تمت المراجعة ✓\',\'ok\')})">تشغيل</button></div>' +
      '<div class="admin-table-wrapper" style="margin-bottom:14px"><h4 style="margin-bottom:8px">ترحيل البيانات القديمة لسجلات مستقلة</h4><p style="font-size:.82rem;color:var(--ink-soft)">يحوّل المنتجات والطلبات والتقييمات والكوبونات من المصفوفة القديمة لسجل لكل عنصر (مطلوب لتفعيل التحقق الصارم من الأسعار في القواعد). هيطلب نسخة احتياطية الأول.</p><button class="btn btn-outline btn-sm" onclick="MRAdmin.migrateRecords()">بدء الترحيل</button></div>' +
      '<div class="admin-table-wrapper"><h4 style="margin-bottom:8px">فحص الإعدادات</h4><div id="mrHealth"></div><button class="btn btn-outline btn-sm" onclick="MRAdmin.health()">فحص</button></div>';
  }
  A.backup = async function () {
    var paths = ['products', 'inventory', 'orders', 'coupons', 'reviews', 'siteReviews', 'settings', 'staff', 'couponUsage', 'banner', 'flashSale'];
    var out = { _meta: { at: new Date().toISOString(), by: MR.who(), app: 'MR Store' } };
    for (var i = 0; i < paths.length; i++) { try { out[paths[i]] = (await db().ref(paths[i]).once('value')).val(); } catch (e) { out[paths[i]] = { _error: String(e.code || e.message) }; } }
    A.download('mrstore-backup-' + stamp() + '.json', JSON.stringify(out), 'application/json');
    MR.activity('backup', 'all', {}); showToast('تم تنزيل النسخة الاحتياطية ✓', 'ok');
  };
  A.migrateRecords = async function () {
    if (!await showConfirm('ترحيل البيانات', 'هتنزل نسخة احتياطية الأول وبعدين نرحّل. نكمل؟', 'info')) return;
    await A.backup();
    var plan = { products: 'id', orders: 'id', reviews: 'id', coupons: 'code' }, upd = {}, n = 0;
    for (var path in plan) {
      var snap = await db().ref(path).once('value'), existing = snap.val() || {};
      snap.forEach(function (c) { var v = c.val(); if (!v || typeof v !== 'object') return; var nk = String(v[plan[path]] != null ? v[plan[path]] : ''); if (!nk || nk === c.key || !/^\d+$/.test(c.key) || existing[nk] !== undefined) return; upd[path + '/' + c.key] = null; upd[path + '/' + nk] = v; n++; });
    }
    if (!n) { showToast('مفيش بيانات قديمة تحتاج ترحيل ✓', 'ok'); return; }
    var keys = Object.keys(upd), ok = true;
    for (var i = 0; i < keys.length; i += 200) { var chunk = {}; keys.slice(i, i + 200).forEach(function (k) { chunk[k] = upd[k]; }); try { await db().ref().update(chunk); } catch (e) { ok = false; console.warn(e); } }
    MR.activity('migrate.records', 'all', { n: n });
    showToast(ok ? 'تم ترحيل ' + n + ' سجل ✓ — هيتم تحديث الصفحة' : 'حصلت أخطاء أثناء الترحيل', ok ? 'ok' : 'err');
    if (ok) setTimeout(function () { location.reload(); }, 1500);
  };
  A.health = async function () {
    var rows = [], ok = function (c, t) { rows.push((c ? '✅ ' : '❌ ') + t); };
    ok(MR.auth.enabled, 'Firebase Auth متصل');
    ok(!!MR.auth.uid, 'مسجل دخول بـ Firebase (uid موجود)');
    ok(!!MR.auth.role, 'صلاحية الإدارة متحقق منها من الخادم: ' + (MR.auth.role || 'لا') + (MR.isLegacyAdmin() ? ' (حالياً شغال بوضع الانتقال)' : ''));
    var fe = ''; try { fe = localStorage.getItem('mrstore_fbauth_err') || ''; } catch (e) { /* no-op */ }
    if (fe) rows.push('⚠️ آخر خطأ في تسجيل Firebase Auth: ' + fe + (/invalid-credential|audience|operation-not-allowed|unauthorized-domain/.test(fe) ? ' — غالباً لازم تضيف الـ Client ID في Safelist وتفعّل Google في Authentication (راجع الدليل)' : ''));
    try { await db().ref('inventory').once('value'); ok(true, 'قراءة المخزون'); } catch (e) { ok(false, 'قراءة المخزون'); }
    try { await db().ref('staff').once('value'); ok(true, 'قراءة الموظفين (قواعد الأمان مفعّلة)'); } catch (e) { ok(false, 'قراءة الموظفين مرفوضة (طبيعي لغير المالك أو القواعد لسه مش منشورة)'); }
    ok(!MR.config.requireFirebaseAuth, 'وضع الانتقال: ' + (MR.config.requireFirebaseAuth ? 'مقفول (Auth إجباري)' : 'مفتوح (غيّر requireFirebaseAuth=true بعد نشر القواعد)'));
    $('mrHealth').innerHTML = rows.map(function (r) { return '<div style="margin:3px 0">' + esc(r) + '</div>'; }).join('');
  };

  /* حالة النشاط */
  MR.on('auth:changed', function () { if ($('adminDashboard') && $('adminDashboard').style.display === 'block') A.afterLoad(); });
})();
