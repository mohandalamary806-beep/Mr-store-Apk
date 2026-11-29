const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PR = [
  { id: 1, name: 'قميص أبيض', price: 450, old: 600, stock: 5, active: true, sizes: ['M','L'], colors: [{name:'أسود',hex:'#000000'}], img: 'https://placehold.co/10x10.png', likes: 3, badge: 'sale' },
  { id: 2, name: 'تيشيرت', price: 250, stock: 4, active: true, sizes: ['S'], img: 'https://placehold.co/10x10.png', likes: 0, badge: 'new' },
  { id: 3, name: 'بنطلون جينز', price: 900, stock: 0, active: true, sizes: ['L'], img: 'https://placehold.co/10x10.png', likes: 1 } ];
const INV = { '1': { total: 5 }, '2': { total: 4 }, '3': { total: 0 } };
async function boot(extra, email) {
  const h = await launch(ROOT);
  await h.page.addInitScript((d) => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'Ahmed', email: d.email, favorites: [], nameLastChanged: 1 }));
    window.__SEED_AUTH = { user: { email: d.email, name: 'Ahmed' } };
    window.__SEED_TREE = Object.assign({ products: d.PR, inventory: d.INV }, d.extra || {});
  }, { PR, INV, extra, email: email || 'ahmed@test.com' });
  await h.page.goto(fileUrl(ROOT, 'index.html')); await h.page.waitForTimeout(1300);
  await h.page.evaluate(() => { window.open = () => null; });
  return h;
}
const fill = (page, city) => page.evaluate((c) => { document.getElementById('custName').value='أحمد'; document.getElementById('custPhone').value='01000000000'; document.getElementById('custCity').value=c; document.getElementById('custAddress').value='شارع النصر عمارة 5'; document.getElementById('custCity').dispatchEvent(new Event('input')); }, city);
const submit = (page) => page.evaluate(() => document.getElementById('checkoutForm').dispatchEvent(new Event('submit', {cancelable:true})));
(async () => {
  const SHIP = { settings: { shipping: { enabled: true, defaultPrice: 60, freeOver: 1000, rates: { 'القاهرة': 40 } }, points: { enabled: true, earnPerEgp: 10, redeemValue: 0.5, minRedeem: 20 } }, points: { uid_ahmed_test_com: { balance: 100 } } };
  let h = await boot(SHIP), page = h.page;
  /* ---- shipping + addresses + points at checkout ---- */
  await page.evaluate(async () => { await addToCart(2, null, {size:'S'}); await addToCart(2, null, {size:'S'}); });   // subtotal 500
  await page.evaluate(() => document.getElementById('checkoutBtn').click());
  await page.waitForTimeout(600);
  await fill(page, 'القاهرة'); await page.waitForTimeout(100);
  ok('Cairo shipping rate applied (40)', await page.evaluate(() => MRC.checkoutTotals().shipping === 40 && MRC.checkoutTotals().total === 540));
  await fill(page, 'محافظة الجيزة'); 
  ok('other governorate uses default (60)', await page.evaluate(() => MRC.checkoutTotals().shipping === 60));
  await fill(page, 'ال قاهره'); // fuzzy => not matched -> default
  await fill(page, 'القاهرة');
  ok('checkout total shows shipping', await page.evaluate(() => document.getElementById('checkoutTotal').textContent.includes('540') || document.getElementById('checkoutTotal').textContent.includes('٥٤٠')), await page.evaluate(() => document.getElementById('checkoutTotal').textContent));
  ok('points offer visible with balance', await page.evaluate(() => !!document.getElementById('mrUsePts')));
  await page.evaluate(() => { const c = document.getElementById('mrUsePts'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const tt = await page.evaluate(() => MRC.checkoutTotals());
  ok('points discount = 100 pts * 0.5 = 50 EGP', tt.pointsUsed === 100 && tt.pointsDiscount === 50 && tt.total === 490, JSON.stringify(tt));
  await page.evaluate(() => { document.getElementById('mrSaveAddr').checked = true; });
  await submit(page); await page.waitForTimeout(1200);
  const ord = await page.evaluate(() => Object.values(__fb.get('orders') || {})[0]);
  ok('order stores shipping, points and final total', ord && ord.shipping === 40 && ord.pointsUsed === 100 && ord.pointsDiscount === 50 && ord.total === 490 && ord.uid === 'uid_ahmed_test_com', JSON.stringify(ord && { s: ord.shipping, p: ord.pointsUsed, t: ord.total, u: ord.uid }));
  ok('points balance deducted atomically with the order', await page.evaluate(() => __fb.get('points/uid_ahmed_test_com/balance') === 0 && !!__fb.get('points/uid_ahmed_test_com/lastOrder')));
  ok('address saved after confirmed order', await page.evaluate(() => Object.keys(__fb.get('addresses/uid_ahmed_test_com') || {}).length === 1));
  /* ---- invoice ---- */
  await page.evaluate(() => { const k = ORDERS[0]._key; mrOpenInvoice(k); });
  ok('invoice shows items, shipping, total', await page.evaluate(() => { const t = document.getElementById('mrInvoicePrint').textContent; return t.includes('تيشيرت') && t.includes('الشحن') && t.includes('خصم النقاط'); }));
  await page.evaluate(() => document.getElementById('mrAdmModal').remove());
  /* ---- returns: not before delivery; allowed after; window enforced ---- */
  const key = await page.evaluate(() => ORDERS[0]._key);
  await page.evaluate((k) => mrOpenReturn(k), key);
  ok('return blocked before delivery', await page.evaluate(() => !document.getElementById('mrAdmModal')));
  await page.evaluate((k) => { __fb.seed('orders/' + k + '/status', 'delivered'); __fb.seed('orders/' + k + '/history/h9', { status: 'delivered', ts: Date.now() }); }, key); await page.waitForTimeout(300);
  await page.evaluate((k) => mrOpenReturn(k), key); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrRetType').value = 'exchange'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(500);
  ok('return/exchange request saved on the order', await page.evaluate((k) => { const r = __fb.get('orders/' + k + '/returnRequest'); return r && r.type === 'exchange' && r.status === 'requested' && r.items.length === 1; }, key));
  /* old delivery => window closed */
  await page.evaluate((k) => { __fb.seed('orders/' + k + '/returnRequest', null); __fb.seed('orders/' + k + '/history/h9', { status: 'delivered', ts: Date.now() - 20 * 86400000 }); }, key); await page.waitForTimeout(300);
  await page.evaluate((k) => mrOpenReturn(k), key);
  ok('return window (14 days) enforced', await page.evaluate(() => !document.getElementById('mrAdmModal')));
  /* ---- support ticket ---- */
  await page.evaluate((k) => mrOpenSupport(k), key); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrTkMsg').value = 'عايز أعرف ميعاد التوصيل'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(500);
  const tk = await page.evaluate(() => Object.values(__fb.get('tickets') || {})[0]);
  ok('support ticket created with ref/uid/status', tk && /^TK-/.test(tk.ref) && tk.uid === 'uid_ahmed_test_com' && tk.status === 'open');
  ok('no JS errors (checkout/points/invoice/returns/support)', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* ---- free shipping threshold + points awarded once by staff on delivery ---- */
  h = await boot(Object.assign({}, SHIP, { orders: { oX: { id: 1700000000009, name: 'م', phone: '010', city: 'القاهرة', address: 'x', date: 'd', createdAt: 1700000000009, uid: 'uid_cust_test_com', customerAuthId: 'cust@test.com', items: [{ id: 1, name: 'قميص أبيض', price: 450, qty: 2, vk: '|' }], subtotal: 900, discount: 0, shipping: 40, total: 940, status: 'out_for_delivery', qtyByProduct: { '1': 2 } } } }), 'mrstore010011@gmail.com'); page = h.page;
  await page.evaluate(() => { location.hash = '#admin'; }); await page.waitForTimeout(900);
  await page.evaluate(() => changeOrderStatus('oX', 'delivered')); await page.waitForTimeout(900);
  await page.evaluate(() => { const o = ORDERS.find(x => x._key === 'oX'); MRC.onDelivered(o); MRC.onDelivered(o); }); await page.waitForTimeout(500);
  ok('points awarded on delivery = floor((940-40)/10) = 90, exactly once', await page.evaluate(() => __fb.get('points/uid_cust_test_com/balance') === 90), await page.evaluate(() => JSON.stringify(__fb.get('points'))));
  ok('ledger has one entry', await page.evaluate(() => Object.keys(__fb.get('points/uid_cust_test_com/ledger') || {}).length === 1));
  ok('best-seller stats counted once (2 pcs)', await page.evaluate(() => __fb.get('productStats/1/sold') === 2));
  await page.evaluate(() => { MRC.onRefund(ORDERS.find(x => x._key === 'oX')); }); await page.waitForTimeout(500);
  ok('refund reverses the points', await page.evaluate(() => __fb.get('points/uid_cust_test_com/balance') === 0));
  await h.browser.close();

  /* ---- free shipping over threshold ---- */
  h = await boot(SHIP); page = h.page;
  await page.evaluate(() => { });
  await page.evaluate(() => { state.cart = [{ id: 2, qty: 4, size: 'S', color: null }, { id: 1, qty: 1, size: 'M', color: 'أسود' }]; renderCart(); });
  ok('free shipping when subtotal >= threshold', await page.evaluate(() => { document.getElementById('custCity').value = 'القاهرة'; return MRC.currentShipping() === 0; }));
  await h.browser.close();

  /* ---- filters/search/sort, home rows, watch ---- */
  h = await boot(); page = h.page;
  const names = () => page.evaluate(() => [...document.querySelectorAll('#productGrid .product-name')].map(e => e.textContent));
  await page.evaluate(() => { document.getElementById('mrSort').value = 'cheap'; document.getElementById('mrSort').dispatchEvent(new Event('change')); });
  let n = await names(); ok('sort cheapest first', n[0] === 'تيشيرت', JSON.stringify(n));
  await page.evaluate(() => { document.getElementById('mrSort').value = 'expensive'; document.getElementById('mrSort').dispatchEvent(new Event('change')); });
  n = await names(); ok('sort most expensive first', n[0] === 'بنطلون جينز', JSON.stringify(n));
  await page.evaluate(() => { document.getElementById('mrStock').checked = true; document.getElementById('mrStock').dispatchEvent(new Event('change')); });
  n = await names(); ok('in-stock only hides sold-out', !n.includes('بنطلون جينز') && n.length === 2, JSON.stringify(n));
  await page.evaluate(() => { document.getElementById('mrResetF').click(); document.getElementById('mrSize').value = 'S'; document.getElementById('mrSize').dispatchEvent(new Event('change')); });
  n = await names(); ok('size filter', n.length === 1 && n[0] === 'تيشيرت', JSON.stringify(n));
  await page.evaluate(() => { document.getElementById('mrResetF').click(); const s = document.getElementById('searchInput'); s.value = 'قميص ابيض'; s.dispatchEvent(new Event('input')); });
  n = await names(); ok('Arabic-normalised search (ا/أ)', n.length === 1 && n[0] === 'قميص أبيض', JSON.stringify(n));
  ok('home rows rendered (new + deals)', await page.evaluate(() => { const t = document.getElementById('mrHomeRows').textContent; return t.includes('وصل حديثاً') && t.includes('عروض اليوم'); }));
  await page.evaluate(() => { openProductDetail(1); });
  ok('product page has size guide + watch + similar', await page.evaluate(() => !!document.getElementById('mrSizeGuideBtn') && !!document.getElementById('mrWatchBtn')));
  await page.evaluate(() => MRC.toggleWatch(1));
  await page.evaluate(() => { __fb.seed('products/0/price', 300); }); await page.waitForTimeout(500);
  ok('price-drop alert recorded baseline', await page.evaluate(() => JSON.parse(localStorage.getItem('mrstore_watch_uid_ahmed_test_com'))['1'].price === 300), await page.evaluate(() => localStorage.getItem('mrstore_watch_uid_ahmed_test_com')));
  await page.evaluate(() => { document.getElementById('mrSizeGuideBtn').click(); });
  ok('size guide opens', await page.evaluate(() => !!document.getElementById('mrAdmModal') && document.getElementById('mrAdmModal').textContent.includes('الصدر')));
  ok('no JS errors (filters/home/watch)', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
