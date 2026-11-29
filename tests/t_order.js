const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PRODUCTS = [
  { id: 1, name: 'قميص', price: 450, stock: 5, active: true, sizes: ['M','L'], colors: [{name:'أسود',hex:'#000000'},{name:'أبيض',hex:'#ffffff'}], img: 'https://placehold.co/10x10.png', likes: 0 },
  { id: 2, name: 'تيشيرت', price: 250, stock: 1, active: true, sizes: [], img: 'https://placehold.co/10x10.png', likes: 0 } ];
async function boot(opts = {}) {
  const ROOTDIR = ROOT;
  const h = await launch(ROOTDIR);
  await h.page.addInitScript((o) => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'Ahmed Test', email: 'ahmed@test.com', favorites: [], nameLastChanged: 1 }));
    window.__SEED_TREE = Object.assign({ products: o.products }, o.extra || {});
    if (o.auth) window.__SEED_AUTH = o.auth;
  }, { products: opts.products || PRODUCTS, extra: opts.extra, auth: opts.auth });
  await h.page.goto(fileUrl(ROOTDIR, 'index.html'));
  await h.page.waitForTimeout(1200);
  await h.page.evaluate(() => { window.open = () => null; });
  return h;
}
const fill = (page) => page.evaluate(() => { document.getElementById('custName').value='أحمد'; document.getElementById('custPhone').value='01000000000'; document.getElementById('custCity').value='الإسكندرية'; document.getElementById('custAddress').value='شارع النصر عمارة 5'; });
const submit = (page) => page.evaluate(() => { document.getElementById('checkoutForm').dispatchEvent(new Event('submit', {cancelable:true})); });

(async () => {
  let h, page;

  /* ---- 1/2: variants ---- */
  h = await boot(); page = h.page;
  await page.evaluate(() => addToCart(1));                       // quick add from card, product needs size/color
  ok('card quick-add of variant product does NOT add blind', await page.evaluate(() => state.cart.length === 0));
  ok('...and opens product detail to choose', await page.evaluate(() => window._pdProductId === 1));
  await page.evaluate(() => { window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  await page.evaluate(() => { window._pdSelectedSize='L'; window._pdSelectedColor='أبيض'; return pdAddToCart(); });
  await page.evaluate(() => { window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  let cart = await page.evaluate(() => state.cart);
  ok('cart keeps size/color per line', cart.length === 2 && cart[0].size === 'M' && cart[0].color === 'أسود' && cart[0].qty === 2 && cart[1].size === 'L', JSON.stringify(cart));
  await page.evaluate(() => addToCart(2));
  ok('product without variants adds normally', await page.evaluate(() => state.cart.length === 3));
  ok('cart UI shows size & color', await page.evaluate(() => { const t = document.getElementById('cartItems').textContent; return t.includes('M') && t.includes('أسود') && t.includes('L') && t.includes('أبيض'); }));
  await page.evaluate(() => { window._pdSelectedSize='L'; window._pdSelectedColor='أبيض'; return pdAddToCart(); }); // qty 2 of L/white
  await page.evaluate(() => { window._pdSelectedSize='L'; window._pdSelectedColor='أبيض'; return pdAddToCart(); }); // 3
  await page.evaluate(() => { window._pdSelectedSize='L'; window._pdSelectedColor='أبيض'; return pdAddToCart(); }); // 4 -> total product qty 6 > stock 5
  ok('cannot exceed product stock across variants', await page.evaluate(() => state.cart.filter(i=>i.id===1).reduce((s,i)=>s+i.qty,0) <= 5));
  await h.browser.close();

  /* ---- 3: checkout, legacy stock (no inventory node yet = transition mode) ---- */
  h = await boot(); page = h.page;
  await page.evaluate(() => { window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; openProductDetail(1); window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  await page.evaluate(() => addToCart(2));
  await fill(page); await submit(page); await page.waitForTimeout(700);
  let orders = await page.evaluate(() => __fb.get('orders'));
  const keys = Object.keys(orders || {});
  ok('exactly one order saved as its own record', keys.length === 1 && keys[0].startsWith('o'), JSON.stringify(keys));
  const o = orders && orders[keys[0]];
  ok('order keeps size+color in items', o && o.items.some(i => i.size === 'M' && i.color === 'أسود' && i.name === 'قميص'), JSON.stringify(o && o.items));
  ok('order has no leaked internal fields', o && !('_key' in o) && !('_sig' in o));
  ok('legacy stock decremented once', await page.evaluate(() => { const p = __fb.get('products'); return p[0].stock === 4 && p[1].stock === 0; }), await page.evaluate(() => JSON.stringify(__fb.get('products').map(p=>p.stock))));
  ok('cart cleared AFTER confirmed save', await page.evaluate(() => state.cart.length === 0));
  ok('success view shown', await page.evaluate(() => document.getElementById('successView').classList.contains('show')));
  ok('outbox emptied', await page.evaluate(() => MR.outbox.list().length === 0));
  ok('WhatsApp link has size/color', await page.evaluate(() => decodeURIComponent(document.getElementById('waFallback').href).includes('المقاس: M')));
  await h.browser.close();

  /* ---- 4: inventory node + variant stock + log, atomic ---- */
  const inv = { inventory: { '1': { total: 5, v: { 'M|أسود': 2, 'L|أبيض': 3 } }, '2': { total: 1 } } };
  h = await boot({ extra: inv }); page = h.page;
  await page.evaluate(() => { openProductDetail(1); window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  await page.evaluate(() => { window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  await page.evaluate(() => { window._pdSelectedSize='M'; window._pdSelectedColor='أسود'; return pdAddToCart(); });
  ok('variant stock (2) limits M/black line', await page.evaluate(() => state.cart[0].qty === 2), await page.evaluate(() => JSON.stringify(state.cart)));
  await fill(page); await submit(page); await page.waitForTimeout(700);
  let i1 = await page.evaluate(() => __fb.get('inventory/1'));
  ok('inventory total and variant decremented atomically', i1 && i1.total === 3 && i1.v['M|أسود'] === 0 && i1.v['L|أبيض'] === 3, JSON.stringify(i1));
  ok('inventory records lastOrder', i1 && /^o\d+_/.test(i1.lastOrder || ''));
  ok('inventoryLog entry written', await page.evaluate(() => Object.values(__fb.get('inventoryLog') || {}).some(l => l.reason === 'order' && l.delta === -2 && l.pid === '1')));
  ok('legacy product.stock untouched when inventory exists', await page.evaluate(() => __fb.get('products')[0].stock === 5));
  await h.browser.close();

  /* ---- 5: offline => NO fake success, cart kept, then late confirm, one order ---- */
  h = await boot({ extra: inv }); page = h.page;
  await page.evaluate(() => { MR.config.writeTimeoutMs = 700; MR.config.readTimeoutMs = 700; });
  await page.evaluate(() => addToCart(2));
  await fill(page);
  await page.evaluate(() => { __fb.mode = 'offline'; });
  await submit(page); await page.waitForTimeout(2500);
  ok('offline: no success view', await page.evaluate(() => !document.getElementById('successView').classList.contains('show')));
  ok('offline: cart NOT cleared', await page.evaluate(() => state.cart.length === 1));
  ok('offline: pending message shown', await page.evaluate(() => { const b = document.getElementById('checkoutStatus'); return b.style.display !== 'none' && b.textContent.includes('مفيش اتصال'); }));
  ok('offline: order kept in outbox', await page.evaluate(() => MR.outbox.list().length === 1));
  ok('offline: nothing saved yet', await page.evaluate(() => !__fb.raw('orders')));
  await page.evaluate(() => { __fb.mode = 'online'; }); await page.waitForTimeout(1500);
  const ordersLate = await page.evaluate(() => Object.keys(__fb.raw('orders') || {}));
  ok('back online: queued write lands, exactly one order', ordersLate.length === 1, JSON.stringify(ordersLate));
  ok('back online: success finalised & cart cleared', await page.evaluate(() => document.getElementById('successView').classList.contains('show') && state.cart.length === 0));
  ok('stock reduced once only', await page.evaluate(() => __fb.get('inventory/2/total') === 0));
  await h.browser.close();

  /* ---- 6: server rejects (permission) => failure message, cart kept ---- */
  h = await boot({ extra: inv }); page = h.page;
  await page.evaluate(() => addToCart(2)); await fill(page);
  await page.evaluate(() => { __fb.ruleHook = (u) => 'denied by rules'; });
  await submit(page); await page.waitForTimeout(1500);
  ok('denied: failure shown, no success', await page.evaluate(() => !document.getElementById('successView').classList.contains('show') && document.getElementById('checkoutStatus').style.display !== 'none'));
  ok('denied: cart kept & stock untouched', await page.evaluate(() => state.cart.length === 1 && __fb.get('inventory/2/total') === 1));
  ok('denied: outbox cleared (no endless loop)', await page.evaluate(() => MR.outbox.list().length === 0));
  await h.browser.close();

  /* ---- 7: double click => one order ---- */
  h = await boot({ extra: inv }); page = h.page;
  await page.evaluate(() => addToCart(2)); await fill(page);
  await page.evaluate(() => { __fb.latency = 150; });
  await page.evaluate(() => { const f = document.getElementById('checkoutForm'); for (let i=0;i<4;i++) f.dispatchEvent(new Event('submit', {cancelable:true})); });
  await page.waitForTimeout(1500);
  ok('4 rapid submits => exactly 1 order', await page.evaluate(() => Object.keys(__fb.raw('orders') || {}).length === 1));
  await h.browser.close();

  /* ---- 8: last piece race (rules emulate compare-and-set) ---- */
  h = await boot({ extra: inv }); page = h.page;
  await page.evaluate(() => addToCart(2)); await fill(page);
  await page.evaluate(() => {
    let first = true;
    __fb.ruleHook = (u) => {
      if (first) { first = false; __fb.seed('inventory/2/total', 0); return 'stale stock (someone bought it first)'; }
      const t = u['inventory/2/total']; const cur = __fb.get('inventory/2/total');
      if (t !== undefined && t !== cur - 1) return 'CAS mismatch';
      return null;
    };
  });
  await submit(page); await page.waitForTimeout(2000);
  ok('race: second buyer is refused (no oversell)', await page.evaluate(() => !__fb.raw('orders') && __fb.get('inventory/2/total') === 0));
  ok('race: clear out-of-stock message', await page.evaluate(() => document.getElementById('checkoutStatus').textContent.includes('نفدت')), await page.evaluate(() => document.getElementById('checkoutStatus').textContent));
  await h.browser.close();

  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
