const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const P1 = '<img src=x onerror="window.__xss=1">';
const P2 = `'");window.__xss=2;//`;
const P3 = 'x" onerror="window.__xss=3" a="';
(async () => {
  const h = await launch(ROOT); const page = h.page;
  await page.addInitScript((d) => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: d.P1, email: 'mrstore010011@gmail.com', favorites: [], nameLastChanged: 1, picture: d.P3 }));
    window.__SEED_AUTH = { user: { email: 'mrstore010011@gmail.com', name: 'Owner' } };
    window.__SEED_TREE = {
      products: [{ id: 1, name: d.P1, price: 100, stock: 3, active: true, sizes: [d.P1, d.P2], colors: [{ name: d.P2, hex: 'red;background:url(javascript:window.__xss=4)' }, { name: d.P1, hex: '#000' }], img: d.P3, images: [d.P3, 'javascript:window.__xss=5'], description: d.P1, material: d.P1, origin: d.P1, care: d.P1, likes: 0 }],
      reviews: [{ id: 11, prodId: 1, userName: d.P1, rating: 5, text: d.P1, userEmail: 'a@b.c', userPic: d.P3 }],
      siteReviews: { s1: { id: 's1', userName: d.P1, text: d.P1, rating: 4, userEmail: 'x@y.z', userPic: d.P3 } },
      orders: { o1: { id: 5, name: d.P1, phone: d.P1, city: d.P1, address: d.P1, date: d.P1, items: [{ id: 1, name: d.P1, price: 100, qty: 1, size: d.P1, color: d.P2 }], total: 100, status: 'pending', customerAuthId: 'mrstore010011@gmail.com' } },
      coupons: { 'X': { id: 1, code: 'X', discount: 10 } }
    };
  }, { P1, P2, P3 });
  await page.goto(fileUrl(ROOT, 'index.html')); await page.waitForTimeout(1500);
  ok('owner role resolved from verified Firebase token', await page.evaluate(() => MR.isAdmin() && MR.auth.role === 'owner'));
  await page.evaluate(() => { window.open = () => null; });
  const t = async (n, fn) => { try { await page.evaluate(fn); } catch (e) { console.log('   (step error ' + n + ': ' + String(e.message).slice(0,80) + ')'); } await page.waitForTimeout(150); };
  await t('products', () => renderProducts());
  await t('detail', () => openProductDetail(1));
  await t('detail-select', () => { document.querySelectorAll('.pd-size-btn, .pd-color-dot, .pd-thumb').forEach(e => e.click()); });
  await t('reviews', () => viewProductReviews(1));
  await t('add-to-cart', () => { window._pdSelectedSize = 'x'; });
  await t('cart', () => { state.cart = [{ id: 1, qty: 1, size: PRODUCTS[0].sizes[0], color: PRODUCTS[0].colors[1].name }]; renderCart(); });
  await t('checkout-summary', () => renderCheckoutSummary());
  await t('my orders', () => openMyOrdersModal(true));
  await page.waitForTimeout(400);
  await t('settings', () => openSettingsModal(true));
  await t('admin', () => { location.hash = '#admin'; });
  await page.waitForTimeout(600);
  await t('admin orders/reviews/coupons', () => { renderAdminOrders(); renderAdminReviews(); renderAdminCoupons(); });
  await t('site reviews', () => { if (typeof _renderSiteReviews === 'function') _renderSiteReviews(); });
  await t('recently viewed', () => renderRecentlyViewed());
  await page.waitForTimeout(500);
  const xss = await page.evaluate(() => window.__xss);
  ok('no payload executed anywhere (window.__xss unset)', xss === undefined, 'xss=' + xss);
  const evilNodes = await page.evaluate(() => { const n = [...document.querySelectorAll('[onerror]')]; window.__evil = n.map(e => (e.closest('[id]') ? e.closest('[id]').id : '?') + ' <- ' + (e.parentElement && (e.parentElement.className || e.parentElement.tagName))); return n.length; }); console.log('   evil at:', JSON.stringify(await page.evaluate(() => window.__evil)));
  ok('no injected elements with inline handlers in DOM', evilNodes === 0, 'count=' + evilNodes);
  ok('admin dashboard rendered order card with payload as plain text', await page.evaluate(() => { const c = document.querySelector('#ordersList .order-card'); return !!c && c.textContent.includes('<img src=x'); }));
  ok('order card shows size/color of item', await page.evaluate(() => { const c = document.querySelector('#ordersList .order-card'); return !!c && c.textContent.includes('المقاس') && c.textContent.includes('اللون'); }));
  const errs = h.errors.filter(e => !/favicon/.test(e));
  ok('no JS errors during all views', errs.length === 0, JSON.stringify(errs.slice(0,4)));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await h.browser.close(); process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
