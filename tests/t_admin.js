const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PRODUCTS = [
  { id: 1, name: 'قميص', price: 450, stock: 5, active: true, sizes: ['M','L'], colors: [{name:'أسود',hex:'#000000'}], img: 'https://placehold.co/10x10.png', likes: 0 },
  { id: 2, name: 'تيشيرت', price: 250, stock: 2, active: true, sizes: [], img: 'https://placehold.co/10x10.png', likes: 0 } ];
const ORDERS = { o1_new: { id: 1700000000001, name: 'منى', phone: '01011112222', city: 'القاهرة', address: 'شارع 1', date: '1/1/2026', createdAt: 1700000000001,
    items: [{ id: 2, name: 'تيشيرت', price: 250, qty: 1, size: null, color: null, vk: '|' }], subtotal: 250, discount: 0, shipping: 0, total: 250, status: 'pending', customerAuthId: 'mona@t.com',
    qtyByProduct: { '2': 1 }, qtyByVariant: { '2': { '|': 1 } } },
  o2_old: { id: 1700000000002, name: 'قديم', phone: '01000000000', city: 'الجيزة', address: 'x', date: '1/1/2026', items: [{ id: 1, qty: 1 }], total: 450, status: 'in_transit', customerAuthId: 'old@t.com' } };
async function boot(email, extraAuth, treeExtra, lsExtra) {
  const h = await launch(ROOT);
  await h.page.addInitScript((d) => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'U', email: d.email, favorites: [], nameLastChanged: 1 }));
    if (d.ls) Object.keys(d.ls).forEach(k => localStorage.setItem(k, d.ls[k]));
    window.__SEED_AUTH = { user: { email: d.email, name: 'U' }, claims: d.claims || {} };
    window.__SEED_TREE = Object.assign({ products: d.products, orders: d.orders }, d.tree || {});
  }, { email, products: PRODUCTS, orders: ORDERS, tree: treeExtra, claims: extraAuth, ls: lsExtra });
  await h.page.goto(fileUrl(ROOT, 'index.html'));
  await h.page.waitForTimeout(1200);
  await h.page.evaluate(() => { window.open = () => null; location.hash = '#admin'; });
  await h.page.waitForTimeout(900);
  return h;
}
(async () => {
  let h = await boot('mrstore010011@gmail.com'); let page = h.page;
  ok('owner sees admin dashboard', await page.evaluate(() => document.getElementById('adminDashboard').style.display === 'block'));
  ok('inventory auto-initialised from legacy stock', await page.evaluate(() => { const i = __fb.get('inventory'); return i && i['1'].total === 5 && i['2'].total === 2; }), await page.evaluate(() => JSON.stringify(__fb.get('inventory'))));
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#adminMainTabs button')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim()));
  ok('owner sees all tabs', tabs.length >= 10, JSON.stringify(tabs));
  for (const k of ['inventory','reports','shipping','support','staff','activity','tools']) {
    await page.evaluate((k) => { const b = document.querySelector(`[data-mrtab="${k}"]`); b.click(); }, k); await page.waitForTimeout(250);
    ok('tab renders: ' + k, await page.evaluate((k) => { const el = document.getElementById('adminTab' + k.charAt(0).toUpperCase() + k.slice(1)); return el.style.display === 'block' && el.innerHTML.length > 40; }, k));
  }
  // stock set with delta/log
  await page.evaluate(() => MRAdmin.setTotal(2, 10, 'جرد')); await page.waitForTimeout(300);
  ok('setTotal updates inventory + writes movement log', await page.evaluate(() => __fb.get('inventory/2/total') === 10 && Object.values(__fb.get('inventoryLog') || {}).some(l => l.pid === '2' && l.delta === 8 && l.reason === 'جرد')));
  // variants
  await page.evaluate(() => { MRAdmin.editVariants(1); });
  await page.evaluate(() => { document.querySelectorAll('#mrAdmModal input[data-vk]').forEach((i, n) => { i.value = n + 1; }); document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(400);
  const inv1 = await page.evaluate(() => __fb.get('inventory/1'));
  ok('variant stock saved and total = sum', inv1 && inv1.v && inv1.total === Object.values(inv1.v).reduce((a, b) => a + b, 0) && inv1.total > 0, JSON.stringify(inv1));
  // order status flow
  await page.evaluate(() => changeOrderStatus('o1_new', 'confirming')); await page.waitForTimeout(300);
  const o1 = await page.evaluate(() => __fb.get('orders/o1_new'));
  ok('status change writes status + history + updatedBy', o1.status === 'confirming' && Object.values(o1.history).some(x => x.status === 'confirming') && o1.updatedBy === 'mrstore010011@gmail.com');
  ok('activity log recorded', await page.evaluate(() => Object.values(__fb.get('activityLog') || {}).some(a => a.action === 'order.status')));
  // cancel restores stock exactly once
  await page.evaluate(() => { window.showConfirm = () => Promise.resolve(true); });
  await page.evaluate(() => changeOrderStatus('o1_new', 'cancelled')); await page.waitForTimeout(700);
  ok('cancel restores stock (+1) and flags stockRestored', await page.evaluate(() => __fb.get('inventory/2/total') === 11 && __fb.get('orders/o1_new/stockRestored') === true), await page.evaluate(() => __fb.get('inventory/2/total')));
  await page.evaluate(() => { autoRestoreCancelledStock(); restoreStockForOrder(ORDERS.find(o => o._key === 'o1_new')); }); await page.waitForTimeout(500);
  ok('restore is not applied twice', await page.evaluate(() => __fb.get('inventory/2/total') === 11));
  ok('cancelled order cannot be re-opened', await page.evaluate(async () => { await changeOrderStatus('o1_new', 'pending'); return __fb.get('orders/o1_new/status') === 'cancelled'; }));
  ok('legacy status in_transit maps to shipped label', await page.evaluate(() => { renderAdminOrders(); return document.getElementById('ordersList').textContent.includes('تم الشحن'); }));
  // reports
  await page.evaluate(() => { MRAdmin.setRange('all'); });
  ok('reports show counts', await page.evaluate(() => document.getElementById('adminTabReports').textContent.includes('عدد الطلبات')));
  // shipping
  await page.evaluate(() => { document.querySelector('[data-mrtab="shipping"]').click(); });
  await page.evaluate(() => { document.getElementById('mrShipOn').checked = true; document.getElementById('mrShipDef').value = 60; document.getElementById('mrShipFree').value = 1000; document.querySelector('#adminTabShipping input[data-gov="القاهرة"]').value = 40; return MRAdmin.saveShipping(); }); await page.waitForTimeout(300);
  ok('shipping settings saved', await page.evaluate(() => { const s = __fb.get('settings/shipping'); return s && s.enabled && s.defaultPrice === 60 && s.freeOver === 1000 && s.rates['القاهرة'] === 40; }));
  // backup builds a file without throwing
  ok('backup runs', await page.evaluate(async () => { try { await MRAdmin.backup(); return true; } catch (e) { return false; } }));
  ok('no JS errors (owner flow)', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  // inventory-only staff
  h = await boot('stock@t.com', {}, { staff: { uid_stock_t_com: { role: 'inventory', email: 'stock@t.com' } } }); page = h.page;
  ok('staff role resolved from registry', await page.evaluate(() => MR.auth.role === 'inventory'));
  ok('inventory staff cannot change orders (UI/permission)', await page.evaluate(async () => { await changeOrderStatus('o2_old', 'delivered'); return !MR.can('orders') && __fb.get('orders/o2_old/status') === 'in_transit'; }));
  const stTabs = await page.evaluate(() => [...document.querySelectorAll('#adminMainTabs button')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim()));
  ok('inventory staff sees only inventory tab', stTabs.length === 1 && stTabs[0].includes('المخزون'), JSON.stringify(stTabs));
  await h.browser.close();

  // spoofing localStorage / sessionStorage must not grant admin
  h = await boot('hacker@t.com', {}, {}, { mrstore_admin_google_email: 'mrstore010011@gmail.com' }); page = h.page;
  await page.evaluate(() => { sessionStorage.setItem('mrstore_admin_auth', '1'); location.hash = '#admin'; }); await page.waitForTimeout(500);
  ok('spoofed localStorage/sessionStorage does NOT grant admin', await page.evaluate(() => !MR.isAdmin() && document.getElementById('adminDashboard').style.display !== 'block'));
  ok('no hard-coded admin password left in any shipped file', !require('fs').readdirSync(ROOT + '/www').filter(f => /\.(html|js)$/.test(f)).some(f => require('fs').readFileSync(ROOT + '/www/' + f, 'utf8').includes('mrstore2026')));
  await h.browser.close();

  // unverified email claiming owner address must not become owner
  h = await launch(ROOT); page = h.page;
  await page.addInitScript(() => { localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'X', email: 'mrstore010011@gmail.com', favorites: [] })); window.__SEED_AUTH = { user: { email: 'mrstore010011@gmail.com', name: 'X' } }; window.__SEED_TREE = { products: [] }; });
  await page.goto(fileUrl(ROOT, 'index.html')); await page.waitForTimeout(500);
  await page.evaluate(() => { const u = firebase.auth().currentUser; u.emailVerified = false; u.getIdTokenResult = async () => ({ claims: { email: 'mrstore010011@gmail.com', email_verified: false } }); firebase.auth().signOut().then(() => {}); });
  await page.evaluate(async () => { const u = { uid: 'u_unv', email: 'mrstore010011@gmail.com', emailVerified: false, getIdTokenResult: async () => ({ claims: { email: 'mrstore010011@gmail.com', email_verified: false } }) }; __fb.auth.user = u; __fb.authListeners.forEach(cb => cb(u)); });
  await page.waitForTimeout(500);
  ok('owner email WITHOUT verification is not admin', await page.evaluate(() => !MR.isAdmin()));
  await h.browser.close();

  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
