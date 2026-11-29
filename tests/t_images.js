const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4EIwESMolGFZCkEAAv0AQ3L3gN8AAAAAElFTkSuQmCC';
async function boot(email) {
  const h = await launch(ROOT);
  await h.page.addInitScript((d) => { localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'O', email: d.email, favorites: [], nameLastChanged: 1 })); window.__SEED_AUTH = { user: { email: d.email, name: 'O' } }; window.__SEED_TREE = { products: [] }; }, { email });
  await h.page.goto(fileUrl(ROOT, 'index.html')); await h.page.waitForTimeout(1000);
  await h.page.evaluate(() => { window.open = () => null; location.hash = '#admin'; }); await h.page.waitForTimeout(700);
  return h;
}
const addProduct = (page) => page.evaluate((png) => {
  document.getElementById('prodName').value = 'قميص تجربة'; document.getElementById('prodPrice').value = 300; document.getElementById('prodStock').value = 7;
  uploadedImageBase64 = png; uploadedExtraImages = [png];
  document.getElementById('addProductForm').dispatchEvent(new Event('submit', { cancelable: true }));
}, PNG);
(async () => {
  let h = await boot('mrstore010011@gmail.com'), page = h.page;
  await addProduct(page); await page.waitForTimeout(1500);
  const p = await page.evaluate(() => Object.values(__fb.get('products') || {})[0]);
  ok('product image stored as Storage URL (not Base64)', p && /^https:\/\/firebasestorage/.test(p.img) && !String(p.img).startsWith('data:'), JSON.stringify(p && p.img).slice(0, 80));
  ok('thumbnail created for cards', p && /_thumb/.test(decodeURIComponent(p.thumb || '')));
  ok('extra images uploaded too', p && p.images && p.images.length === 1 && /^https:/.test(p.images[0]));
  ok('uploads are compressed JPEGs', await page.evaluate(() => __fb.uploads.length === 3 && __fb.uploads.every(u => u.type === 'image/jpeg')), await page.evaluate(() => JSON.stringify(__fb.uploads)));
  ok('inventory created with product', await page.evaluate(() => Object.values(__fb.get('inventory') || {})[0].total === 7));
  ok('card renders the thumbnail', await page.evaluate(() => { const i = document.querySelector('#productGrid .product-img img'); return !!i && i.src.includes('_thumb'); }));
  // avatar
  await page.evaluate((png) => saveProfilePicture(png), PNG); await page.waitForTimeout(500);
  ok('avatar uploaded to Storage and URL saved (no Base64 in DB)', await page.evaluate(() => { const pr = __fb.get('userProfiles/' + MR.auth.uid); return pr && /^https:\/\/firebasestorage/.test(pr.picture || ''); }));
  await h.browser.close();

  // Storage denied -> graceful fallback
  h = await boot('mrstore010011@gmail.com'); page = h.page;
  await page.evaluate(() => { __fb.storageFail = true; });
  await addProduct(page); await page.waitForTimeout(1500);
  const q = await page.evaluate(() => Object.values(__fb.get('products') || {})[0]);
  ok('Storage failure: product still saved (inline image fallback)', q && String(q.img).startsWith('data:image'), JSON.stringify(q && q.img).slice(0, 40));
  ok('no JS errors', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
