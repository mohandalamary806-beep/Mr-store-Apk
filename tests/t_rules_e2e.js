const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PRODUCTS = [
  { id: 1, name: 'قميص', price: 450, stock: 5, active: true, sizes: ['M','L'], colors: [{name:'أسود',hex:'#000000'}], img: 'https://placehold.co/10x10.png', likes: 0 },
  { id: 2, name: 'تيشيرت', price: 250, stock: 3, active: true, sizes: [], img: 'https://placehold.co/10x10.png', likes: 0 } ];
const BASE = () => ({ products: PRODUCTS, inventory: { '1': { total: 5, v: { 'M|أسود': 3, 'L|أسود': 2 } }, '2': { total: 3 } },
  settings: { shipping: { enabled: true, defaultPrice: 60, freeOver: 5000, rates: { 'القاهرة': 40 } }, points: { enabled: true, earnPerEgp: 10, redeemValue: 0.5, minRedeem: 20 } },
  points: { uid_cust_t_com: { balance: 100 } }, coupons: { SALE10: { id: 1, code: 'SALE10', discount: 10 } },
  reviews: [{ id: 11, prodId: 1, userName: 'x', rating: 5, text: 'good', userEmail: 'other@t.com', uid: 'uid_other_t_com' }],
  orders: { oOther: { id: 5, name: 'غيري', phone: '010', city: 'c', address: 'secret address', items: [{ id: 2, name: 't', price: 250, qty: 1 }], total: 250, status: 'delivered', uid: 'uid_other_t_com', customerAuthId: 'other@t.com' },
            oLegacy: { id: 6, name: 'قديم', phone: '010', city: 'c', address: 'old addr', items: [{ id: 2, qty: 1 }], total: 250, status: 'delivered', customerAuthId: 'cust@t.com', history: { h: { status: 'delivered', ts: Date.now() - 86400000 } } } },
  comments: { 1: { otherC: { id: 3, text: 'تعليق غيري', userName: 'x', userEmail: 'other@t.com', uid: 'uid_other_t_com', ts: 3 } } },
  staff: { uid_inv_t_com: { role: 'inventory', email: 'inv@t.com' }, uid_ord_t_com: { role: 'orders', email: 'ord@t.com' } } });
async function boot(email, tree) {
  const h = await launch(ROOT, { rules: true });
  await h.page.addInitScript((d) => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'عميل', email: d.email, favorites: [], nameLastChanged: 1 }));
    window.__SEED_AUTH = { user: { email: d.email, name: 'U' } };
    window.__SEED_TREE = d.tree;
  }, { email, tree: tree || BASE() });
  await h.page.goto(fileUrl(ROOT, 'index.html')); await h.page.waitForTimeout(1500);
  await h.page.evaluate(() => { window.open = () => null; window.showConfirm = () => Promise.resolve(true); });
  return h;
}
const denied = (page) => page.evaluate(() => __fb.denied.slice());
(async () => {
  /* ===== A. customer under real rules ===== */
  let h = await boot('cust@t.com'), page = h.page;
  let d0 = await denied(page);
  ok('customer boot: no unexpected permission denials', d0.length === 0, JSON.stringify(d0));
  ok('customer boot: sees only own orders (uid + legacy email query)', await page.evaluate(() => ORDERS.length === 1 && ORDERS[0]._key === 'oLegacy'), await page.evaluate(() => JSON.stringify(ORDERS.map(o => o._key))));
  await page.evaluate(async () => { await addToCart(1, null, { size: 'M', color: 'أسود' }); await addToCart(2); });
  await page.evaluate(() => { document.getElementById('checkoutBtn').click(); }); await page.waitForTimeout(500);
  await page.evaluate(() => { document.getElementById('custName').value = 'عميل'; document.getElementById('custPhone').value = '01000000000'; document.getElementById('custCity').value = 'القاهرة'; document.getElementById('custAddress').value = 'شارع النصر عمارة 5'; document.getElementById('custCity').dispatchEvent(new Event('input')); const c = document.getElementById('mrUsePts'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } });
  await page.evaluate(() => { document.getElementById('mrSaveAddr').checked = true; document.getElementById('checkoutForm').dispatchEvent(new Event('submit', { cancelable: true })); }); await page.waitForTimeout(1500);
  const ord = await page.evaluate(() => Object.entries(__fb.get('orders') || {}).filter(([k, o]) => o.uid === 'uid_cust_t_com')[0]);
  ok('REAL RULES: order accepted (atomic stock + points + order)', !!ord && ord[1].status === 'pending', JSON.stringify(await denied(page)));
  ok('REAL RULES: stock decremented exactly (1: 5→4, variant M 3→2, 2: 3→2)', await page.evaluate(() => { const i = __fb.get('inventory'); return i['1'].total === 4 && i['1'].v['M|أسود'] === 2 && i['2'].total === 2; }), await page.evaluate(() => JSON.stringify(__fb.get('inventory'))));
  ok('REAL RULES: points spent atomically', await page.evaluate(() => __fb.get('points/uid_cust_t_com/balance') < 100));
  ok('REAL RULES: success UI shown', await page.evaluate(() => document.getElementById('successView').classList.contains('show')));
  ok('REAL RULES: address + cart meta + cart saved (own nodes)', await page.evaluate(() => Object.keys(__fb.get('addresses/uid_cust_t_com') || {}).length === 1 && !!__fb.get('cartMeta') !== undefined));
  // cancel own pending order
  await page.waitForTimeout(500);
  const key = ord && ord[0];
  await page.evaluate((k) => customerCancelOrder(k), key); await page.waitForTimeout(800);
  ok('REAL RULES: customer can cancel own pending order', await page.evaluate((k) => __fb.get('orders/' + k + '/status') === 'cancelled', key), JSON.stringify(await denied(page)));
  // support ticket + return on delivered legacy order
  await page.evaluate(() => { mrOpenSupport(); }); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrTkSubj').value = 'استفسار'; document.getElementById('mrTkMsg').value = 'عايز أسأل عن الطلب'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(600);
  ok('REAL RULES: ticket created', await page.evaluate(() => Object.values(__fb.get('tickets') || {}).length === 1));
  await page.evaluate(() => { mrOpenReturn('oLegacy'); }); await page.waitForTimeout(300);
  await page.evaluate(() => { document.getElementById('mrAdmSave') && document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(600);
  ok('REAL RULES: return request on delivered order', await page.evaluate(() => !!__fb.get('orders/oLegacy/returnRequest')), JSON.stringify(await denied(page)));
  // review + like + username
  await page.evaluate(() => { const u = getUserData(); const r = { id: Date.now(), prodId: 1, userName: u.name, rating: 4, text: 'ممتاز', userEmail: u.email, uid: MR.auth.uid }; r._key = String(r.id); return dbSetRecord('reviews', r); }); await page.waitForTimeout(300);
  ok('REAL RULES: review created', await page.evaluate(() => Object.values(__fb.get('reviews') || {}).some(r => r.text === 'ممتاز')));
  ok('REAL RULES: username claim', await page.evaluate(() => claimUsername('عميل', 'محمود_جديد', 'cust@t.com')));
  ok('REAL RULES: like counter', await page.evaluate(async () => { await firebase.database().ref('productLikes/1').transaction(c => (c || 0) + 1); return __fb.get('productLikes/1') === 1; }));
  // ---- attacks ----
  const attack = (fn) => page.evaluate(async (src) => { try { await eval(src); return 'ALLOWED'; } catch (e) { return 'DENIED'; } }, fn);
  ok('ATTACK: change a product price → denied', await attack("firebase.database().ref('products/0/price').set(1)") === 'DENIED');
  ok('ATTACK: set stock to 999 → denied', await attack("firebase.database().ref('inventory/2/total').set(999)") === 'DENIED');
  ok("ATTACK: read all orders → denied", await attack("firebase.database().ref('orders').once('value')") === 'DENIED');
  ok("ATTACK: read another customer's order → denied", await attack("firebase.database().ref('orders/oOther').once('value')") === 'DENIED');
  ok('ATTACK: grant self points → denied', await attack("firebase.database().ref('points/uid_cust_t_com/balance').set(100000)") === 'DENIED');
  ok('ATTACK: self-assign owner role → denied', await attack("firebase.database().ref('staff/uid_cust_t_com').set({ role: 'owner' })") === 'DENIED');
  ok('ATTACK: list staff → denied', await attack("firebase.database().ref('staff').once('value')") === 'DENIED');
  ok('ATTACK: list coupons → denied', await attack("firebase.database().ref('coupons').once('value')") === 'DENIED');
  ok('ATTACK: mark own order delivered → denied', await attack(`firebase.database().ref('orders/${key}/status').set('delivered')`) === 'DENIED');
  ok('ATTACK: edit someone else\'s review → denied', await attack("firebase.database().ref('reviews/0/text').set('hacked')") === 'DENIED');
  ok('ATTACK: write to banner → denied', await attack("firebase.database().ref('banner').set({ title: 'hacked' })") === 'DENIED');
  ok('ATTACK: forge an order for another uid → denied', await attack("firebase.database().ref('orders/oFake').set({ id: 9, name: 'x', phone: '1', city: 'c', address: 'aaaaaa', items: [], total: 1, status: 'pending', uid: 'uid_other_t_com' })") === 'DENIED');
  ok('ATTACK: activity log forge by customer → denied', await attack("firebase.database().ref('activityLog/x').set({ ts: 1, action: 'x' })") === 'DENIED');

  // ---- comments under real rules ----
  await page.evaluate(() => openProductDetail(1)); await page.waitForTimeout(400);
  await page.evaluate(() => { document.getElementById('mrCmtText').value = 'تعليق تحت القواعد'; document.getElementById('mrCmtSend').click(); }); await page.waitForTimeout(700);
  const cmtKey = await page.evaluate(() => { const c = Object.entries(__fb.get('comments/1') || {}).find(([k, v]) => v.text === 'تعليق تحت القواعد'); return c && c[0]; });
  ok('REAL RULES: customer can post a product comment', !!cmtKey, JSON.stringify(await denied(page)));
  await page.evaluate((k) => { MRC.editComment(k); }, cmtKey); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrCmtEdit').value = 'معدّل'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(500);
  ok('REAL RULES: customer can edit own comment', await page.evaluate((k) => __fb.get('comments/1/' + k + '/text') === 'معدّل', cmtKey), JSON.stringify(await denied(page)));
  ok("ATTACK: customer forges a store reply → denied", await attack(`firebase.database().ref('comments/1/${cmtKey}/reply').set({ text: 'fake store reply', ts: 1 })`) === 'DENIED');
  ok("ATTACK: customer deletes another user's comment → denied", await attack("firebase.database().ref('comments/1/otherC').remove()") === 'DENIED');
  await page.evaluate((k) => MRC.deleteComment(k), cmtKey); await page.waitForTimeout(500);
  ok('REAL RULES: customer can delete own comment', await page.evaluate((k) => !__fb.get('comments/1/' + k), cmtKey), JSON.stringify(await denied(page)));
  ok('customer flow: no JS errors', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* ===== B. owner under real rules ===== */
  h = await boot('mrstore010011@gmail.com', Object.assign(BASE(), { orders: { oX: { id: 77, name: 'م', phone: '010', city: 'c', address: 'addr12', createdAt: 77, items: [{ id: 2, name: 'تيشيرت', price: 250, qty: 1, vk: '|' }], subtotal: 250, total: 250, status: 'pending', uid: 'uid_cust_t_com', customerAuthId: 'cust@t.com', qtyByProduct: { '2': 1 }, qtyByVariant: { '2': { '|': 1 } } } } })); page = h.page;
  await page.evaluate(() => { location.hash = '#admin'; }); await page.waitForTimeout(1200);
  ok('owner: dashboard opens, sees all orders', await page.evaluate(() => document.getElementById('adminDashboard').style.display === 'block' && ORDERS.length === 1));
  await page.evaluate(() => changeOrderStatus('oX', 'preparing')); await page.waitForTimeout(500);
  ok('owner: status change + history allowed', await page.evaluate(() => __fb.get('orders/oX/status') === 'preparing'), JSON.stringify(await denied(page)));
  await page.evaluate(() => changeOrderStatus('oX', 'cancelled')); await page.waitForTimeout(900);
  ok('owner: cancel + stock restore allowed', await page.evaluate(() => __fb.get('inventory/2/total') === 4 && __fb.get('orders/oX/stockRestored') === true), await page.evaluate(() => JSON.stringify(__fb.get('inventory/2'))) + JSON.stringify(await denied(page)));
  await page.evaluate(() => MRAdmin.setTotal(1, 20, 'جرد')); await page.waitForTimeout(400);
  ok('owner: inventory adjust + log', await page.evaluate(() => __fb.get('inventory/1/total') === 20 && Object.values(__fb.get('inventoryLog') || {}).length >= 1), JSON.stringify(await denied(page)));
  await page.evaluate(() => { document.querySelector('[data-mrtab="shipping"]').click(); document.getElementById('mrShipDef').value = 70; return MRAdmin.saveShipping(); }); await page.waitForTimeout(400);
  ok('owner: shipping settings saved', await page.evaluate(() => __fb.get('settings/shipping/defaultPrice') === 70));
  await page.evaluate(() => { document.querySelector('[data-mrtab="store"]').click(); }); await page.waitForTimeout(200);
  await page.evaluate(() => MRAdmin.saveStore()); await page.waitForTimeout(500);
  ok('owner: store settings saved', await page.evaluate(() => !!__fb.get('settings/points') && !!__fb.get('settings/homeRows')), JSON.stringify(await denied(page)));
  await page.evaluate(() => MRAdmin.backup()); await page.waitForTimeout(600);
  const dAfterBackup = await denied(page);
  ok('owner: full backup readable (staff/couponUsage/etc.)', dAfterBackup.length === 0, JSON.stringify(dAfterBackup));
  await page.evaluate(() => { document.querySelector('[data-mrtab="staff"]').click(); }); await page.waitForTimeout(300);
  ok('owner: staff list readable', await page.evaluate(() => document.getElementById('adminTabStaff').textContent.includes('inv@t.com')));
  // add product via form
  await page.evaluate(() => { document.getElementById('prodName').value = 'منتج جديد'; document.getElementById('prodPrice').value = 100; document.getElementById('prodStock').value = 4; uploadedImageBase64 = 'https://placehold.co/10x10.png'; document.getElementById('addProductForm').dispatchEvent(new Event('submit', { cancelable: true })); }); await page.waitForTimeout(900);
  ok('owner: product added with inventory + log', await page.evaluate(() => Object.values(__fb.get('products') || {}).some(p => p.name === 'منتج جديد') && Object.values(__fb.get('inventory') || {}).some(i => i.total === 4)), JSON.stringify(await denied(page)));
  ok('owner: no unexpected denials in the whole session', (await denied(page)).length === 0, JSON.stringify(await denied(page)));
  ok('owner flow: no JS errors', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* ===== C. role-limited staff ===== */
  h = await boot('inv@t.com', Object.assign(BASE(), { orders: { oX: { id: 77, name: 'م', phone: '010', city: 'c', address: 'addr12', items: [{ id: 2, qty: 1 }], total: 250, status: 'pending', uid: 'uid_cust_t_com', customerAuthId: 'cust@t.com' } } })); page = h.page;
  await page.evaluate(() => { location.hash = '#admin'; }); await page.waitForTimeout(1000);
  ok('inventory staff: allowed to adjust stock', await page.evaluate(async () => { await MRAdmin.setTotal(2, 9, 'جرد'); return __fb.get('inventory/2/total') === 9; }));
  ok('inventory staff: order status change denied by server', await page.evaluate(async () => { try { await firebase.database().ref('orders/oX/status').set('delivered'); return false; } catch (e) { return true; } }));
  ok('inventory staff: cannot read all orders', await page.evaluate(async () => { try { await firebase.database().ref('orders').once('value'); return false; } catch (e) { return true; } }));
  await h.browser.close();

  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
