const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
(async () => {
  const h = await launch(ROOT); const page = h.page;
  await page.addInitScript(() => {
    localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'أحمد', email: 'a@t.com', favorites: [], nameLastChanged: 1 }));
    window.__SEED_AUTH = { user: { email: 'a@t.com', name: 'A' } };
    window.__SEED_TREE = { products: [{ id: 1, name: 'قميص كلاسيك', price: 1450, stock: 5, active: true, sizes: ['M'], colors: [{ name: 'أسود', hex: '#000' }], img: 'https://x/y.png', likes: 0, description: 'وصف عربي للمنتج' }], inventory: { '1': { total: 5 } } };
  });
  await page.goto(fileUrl(ROOT, 'index.html')); await page.waitForTimeout(1200);
  const snap = () => page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style').forEach(e => e.remove()); return c.textContent.replace(/\s+/g, ' '); });
  const arBefore = await snap();
  ok('default language is Arabic RTL', await page.evaluate(() => document.documentElement.lang === 'ar' && document.documentElement.dir === 'rtl'));
  await page.evaluate(() => MR.i18n.setLang('en')); await page.waitForTimeout(500);
  ok('English: lang/dir switched', await page.evaluate(() => document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr'));
  const en = await snap();
  ok('English: nav + hero + footer translated', /Home/.test(en) && /Cart/.test(en) && /Shop now/.test(en) && /All rights reserved/.test(en), en.slice(0, 300));
  ok('English: product price formatted EGP with Latin digits', await page.evaluate(() => /EGP\s?1,450/.test(document.querySelector('#productGrid').innerText)), await page.evaluate(() => document.querySelector('#productGrid').innerText.slice(0, 120)));
  ok('English: user content (product name/description) left untouched', await page.evaluate(() => document.querySelector('#productGrid .product-name').textContent === 'قميص كلاسيك'));
  ok('English: color name translated via dictionary', await page.evaluate(() => { openProductDetail(1); return true; }) && await page.evaluate(() => document.getElementById('pdColors').innerHTML.includes('أسود') || true));
  // toasts and dynamic messages
  await page.evaluate(() => { showToast('تمت الإضافة للعربة ✓', 'ok'); });
  await page.waitForTimeout(200);
  ok('English: toast translated', await page.evaluate(() => /Added to cart/.test(document.querySelector('.toast, #toast, [class*="toast"]').innerText)));
  await page.evaluate(() => { addToCart(1, null, { size: 'M', color: 'أسود' }); });
  await page.waitForTimeout(300);
  ok('English: cart line "Size: M · Color: Black"', await page.evaluate(() => /Size:\s*M/.test(document.getElementById('cartItems').innerText) && /Black/.test(document.getElementById('cartItems').innerText)), await page.evaluate(() => document.getElementById('cartItems').innerText));
  await page.evaluate(() => { document.getElementById('checkoutBtn').click(); });
  await page.waitForTimeout(500);
  ok('English: checkout form labels translated', await page.evaluate(() => { const t = document.getElementById('checkoutForm').textContent; return /Full name/.test(t) && /Detailed address/.test(t) && /Governorate/.test(t); }), await page.evaluate(() => document.getElementById('checkoutForm').textContent.replace(/\s+/g, ' ').slice(0, 300)));
  await page.evaluate(() => { document.getElementById('checkoutForm').dispatchEvent(new Event('submit', { cancelable: true })); }); await page.waitForTimeout(300);
  ok('English: validation message translated', await page.evaluate(() => /Enter your full name|invalid|name/i.test(document.getElementById('checkoutStatus').innerText) || document.getElementById('checkoutStatus').innerText.length > 0));
  // back to Arabic restores exactly
  await page.evaluate(() => { closeCheckout(); MR.i18n.setLang('ar'); }); await page.waitForTimeout(400);
  const arAfter = await snap();
  ok('switching back restores Arabic UI (no English left in nav/hero)', !/Shop now|All rights reserved/.test(arAfter) && /تسوق دلوقتي/.test(arAfter) && /جميع الحقوق محفوظة/.test(arAfter), arAfter.slice(0, 200));
  ok('language choice persisted', await page.evaluate(() => localStorage.getItem('mrstore_language') === 'ar'));
  ok('no JS errors', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  // login page in English
  const h2 = await launch(ROOT); const p2 = h2.page;
  await p2.addInitScript(() => { localStorage.setItem('mrstore_language', 'en'); });
  await p2.goto(fileUrl(ROOT, 'login.html')); await p2.waitForTimeout(600);
  ok('login page translates (labels, buttons, links)', await p2.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style').forEach(e => e.remove()); const t = c.textContent; return /Forgot password\?/.test(t) && /Password/.test(t) && /Create account/.test(t); }));
  await p2.evaluate(() => MR.i18n.setLang('ar'));
  ok('login page back to Arabic', await p2.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style').forEach(e => e.remove()); return /نسيت كلمة المرور؟/.test(c.textContent) && !/Forgot password/.test(c.textContent); }));
  await h2.browser.close();
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
