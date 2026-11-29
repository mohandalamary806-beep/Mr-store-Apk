const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PR = [{ id: 2, name: 'تيشيرت', price: 250, stock: 3, active: true, img: 'https://placehold.co/10x10.png', likes: 0 }];
const inv = { inventory: { '2': { total: 3 } } };
(async () => {
  const h = await launch(ROOT); const page = h.page;
  await page.addInitScript((d) => { localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'A', email: 'a@t.com', favorites: [], nameLastChanged: 1 })); window.__SEED_TREE = Object.assign({ products: d.PR }, d.inv); }, { PR, inv });
  await page.goto(fileUrl(ROOT, 'index.html')); await page.waitForTimeout(1000);
  await page.evaluate(() => { window.open = () => null; MR.config.writeTimeoutMs = 600; });
  await page.evaluate(() => { addToCart(2); addToCart(2); });
  await page.evaluate(() => { document.getElementById('custName').value='أحمد'; document.getElementById('custPhone').value='01000000000'; document.getElementById('custCity').value='القاهرة'; document.getElementById('custAddress').value='شارع التحرير 1'; });
  // connection "looks" online but the write hangs (flaky network)
  await page.evaluate(() => { __fb.hang = true; });
  await page.evaluate(() => document.getElementById('checkoutForm').dispatchEvent(new Event('submit', {cancelable:true})));
  await page.waitForTimeout(1500);
  ok('hanging write: shows pending, not success', await page.evaluate(() => !document.getElementById('successView').classList.contains('show') && document.getElementById('checkoutStatus').textContent.length > 0));
  ok('hanging write: cart kept', await page.evaluate(() => state.cart.length === 1 && state.cart[0].qty === 2));
  const key1 = await page.evaluate(() => MR.outbox.list()[0] && MR.outbox.list()[0].id);
  // user taps retry while the first write is still queued -> same order key, no duplicate
  await page.evaluate(() => document.getElementById('checkoutForm').dispatchEvent(new Event('submit', {cancelable:true})));
  await page.waitForTimeout(900);
  ok('retry reuses same order key (idempotent)', await page.evaluate((k) => MR.outbox.list().length === 1 && MR.outbox.list()[0].id === k, key1));
  await page.evaluate(() => { __fb.hang = false; }); await page.waitForTimeout(1500);
  const orders = await page.evaluate(() => Object.keys(__fb.get('orders') || {}));
  ok('after network recovers: exactly ONE order', orders.length === 1 && orders[0] === key1, JSON.stringify(orders) + ' vs ' + key1);
  const total = await page.evaluate(() => __fb.get('inventory/2/total'));
  ok('stock reserved once (3-2=1), not twice', total === 1, 'total=' + total);
  ok('finalised: cart cleared + success view', await page.evaluate(() => state.cart.length === 0 && document.getElementById('successView').classList.contains('show')));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await h.browser.close(); process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
