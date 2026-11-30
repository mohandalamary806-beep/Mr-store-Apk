/* وضع الانتقال: Firebase Auth مش مكتمل (مفيش جلسة Firebase) والقواعد لسه مفتوحة — لازم لوحة التحكم والنقاط والتعليقات تشتغل زي زمان */
const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const PRODUCTS = [
  { id: 1, name: 'قميص', price: 450, stock: 5, active: true, sizes: ['M','L'], colors: [{name:'أسود',hex:'#000000'}], img: 'https://placehold.co/10x10.png', likes: 0 },
  { id: 2, name: 'تيشيرت', price: 250, stock: 3, active: true, sizes: [], img: 'https://placehold.co/10x10.png', likes: 0 } ];
async function boot(email, opts = {}) {
  const h = await launch(ROOT);
  await h.page.addInitScript((d) => {
    if (d.email) localStorage.setItem('mrstore_user_data', JSON.stringify({ name: 'مستخدم', email: d.email, favorites: [], nameLastChanged: 1 }));
    window.__SEED_TREE = Object.assign({ products: d.products }, d.tree || {});   // NOTE: no __SEED_AUTH => no Firebase session
  }, { email, products: PRODUCTS, tree: opts.tree });
  await h.page.goto(fileUrl(ROOT, 'index.html')); await h.page.waitForTimeout(1300);
  await h.page.evaluate(() => { window.open = () => null; window.showConfirm = () => Promise.resolve(true); });
  if (opts.requireAuth) await h.page.evaluate(() => { MR.config.requireFirebaseAuth = true; });
  return h;
}
(async () => {
  /* ===== mohandalamary806: لوحة التحكم في الإعدادات + إضافة منتج ===== */
  let h = await boot('mohandalamary806@gmail.com'), page = h.page;
  ok('transition: owner email is admin without a Firebase session', await page.evaluate(() => !MR.auth.uid && MR.isAdmin() && MR.isLegacyAdmin() && MR.role() === 'owner'));
  ok('"إضافة منتج جديد" button is back', await page.evaluate(() => document.getElementById('openAddProductBtn').style.display !== 'none'));
  ok('"تعديل البانر" button is back', await page.evaluate(() => document.getElementById('editBannerBtn').style.display !== 'none'));
  await page.evaluate(() => openSettingsModal(true)); await page.waitForTimeout(300);
  ok('control panel section visible inside Settings (mohandalamary806)', await page.evaluate(() => document.getElementById('mrAdminSettingsSection').style.display !== 'none'));
  await page.evaluate(() => openAdminFromSettings()); await page.waitForTimeout(1000);
  ok('dashboard opens from Settings', await page.evaluate(() => document.getElementById('adminDashboard').style.display === 'block'));
  ok('transition banner explains the situation', await page.evaluate(() => !!document.getElementById('mrLegacyBanner')));
  ok('all admin tabs available (owner)', await page.evaluate(() => [...document.querySelectorAll('#adminMainTabs button')].filter(b => b.style.display !== 'none').length >= 10));
  // add product with the extra fields (description/material/origin/care/extra images)
  await page.evaluate(() => { openAddProductModal(); });
  ok('add-product modal has the new fields', await page.evaluate(() => ['prodName', 'prodPrice', 'prodStock', 'prodDesc', 'prodMaterial', 'prodOrigin', 'prodCare'].every(id => !!document.getElementById(id))), await page.evaluate(() => [...document.querySelectorAll('#addProductForm input, #addProductForm textarea, #addProductForm select')].map(e => e.id).join(',')));
  await page.evaluate(() => { document.getElementById('prodName').value = 'جاكيت جديد'; document.getElementById('prodPrice').value = 700; document.getElementById('prodStock').value = 6; document.getElementById('prodDesc').value = 'وصف'; document.getElementById('prodMaterial').value = 'جلد'; document.getElementById('prodOrigin').value = 'مصر'; document.getElementById('prodCare').value = 'غسيل جاف'; uploadedImageBase64 = 'https://placehold.co/10x10.png'; document.getElementById('addProductForm').dispatchEvent(new Event('submit', { cancelable: true })); }); await page.waitForTimeout(900);
  const np = await page.evaluate(() => Object.values(__fb.get('products') || {}).find(p => p.name === 'جاكيت جديد'));
  ok('product saved with material/origin/care/description', !!np && np.material === 'جلد' && np.origin === 'مصر' && np.care === 'غسيل جاف' && np.description === 'وصف', JSON.stringify(np));
  ok('inventory + movement log written', await page.evaluate(() => Object.values(__fb.get('inventory') || {}).some(i => i.total === 6) && Object.values(__fb.get('inventoryLog') || {}).length >= 1));
  // edit / toggle / delete / reorder
  await page.evaluate(() => { const p = PRODUCTS.find(x => x.name === 'جاكيت جديد'); moveProductDown(p.id); }); await page.waitForTimeout(300);
  await page.evaluate(() => { const p = PRODUCTS.find(x => x.name === 'جاكيت جديد'); toggleProductActive(p.id); }); await page.waitForTimeout(300);
  ok('toggle active works', await page.evaluate(() => Object.values(__fb.get('products')).find(p => p.name === 'جاكيت جديد').active === false));
  await page.evaluate(() => { const p = PRODUCTS.find(x => x.name === 'جاكيت جديد'); deleteProduct(p.id); }); await page.waitForTimeout(500);
  ok('delete product works', await page.evaluate(() => !Object.values(__fb.get('products')).some(p => p.name === 'جاكيت جديد')));
  // banner + coupon
  await page.evaluate(() => { BANNER_DATA = Object.assign({}, BANNER_DATA, { title: 'عنوان جديد' }); return saveDataStore('banner', BANNER_STORAGE_KEY, BANNER_DATA); }); await page.waitForTimeout(200);
  ok('banner save works', await page.evaluate(() => __fb.get('banner').title === 'عنوان جديد'));
  await page.evaluate(() => { document.getElementById('newCouponCode').value = 'ABC10'; document.getElementById('newCouponDisc').value = 10; document.getElementById('addCouponForm').dispatchEvent(new Event('submit', { cancelable: true })); }); await page.waitForTimeout(500);
  ok('coupon add works', await page.evaluate(() => !!__fb.get('coupons/ABC10')));
  ok('no JS errors (owner, transition)', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* ===== mrstore010011: بيدخل من #admin؛ مش بيشوف قسم الإعدادات (زي زمان) ===== */
  h = await boot('mrstore010011@gmail.com'); page = h.page;
  await page.evaluate(() => { location.hash = '#admin'; }); await page.waitForTimeout(900);
  ok('mrstore010011: dashboard via #admin', await page.evaluate(() => document.getElementById('adminDashboard').style.display === 'block'));
  await page.evaluate(() => openSettingsModal(true)); await page.waitForTimeout(300);
  ok('mrstore010011: Settings control section stays hidden (as before)', await page.evaluate(() => document.getElementById('mrAdminSettingsSection').style.display === 'none'));
  await h.browser.close();

  /* ===== عميل عادي: مفيش أي تحكم ===== */
  h = await boot('shopper@t.com'); page = h.page;
  ok('shopper: not admin, no add/banner buttons, no settings control', await page.evaluate(() => { openSettingsModal(true); return !MR.isAdmin() && document.getElementById('openAddProductBtn').style.display === 'none' && document.getElementById('editBannerBtn').style.display === 'none' && document.getElementById('mrAdminSettingsSection').style.display === 'none'; }));
  ok('shopper: #admin does not open the dashboard', await page.evaluate(async () => { location.hash = '#admin'; await new Promise(r => setTimeout(r, 500)); return document.getElementById('adminDashboard').style.display !== 'block'; }));
  await h.browser.close();

  /* ===== بعد requireFirebaseAuth=true بيتقفل الوضع القديم ===== */
  h = await boot('mohandalamary806@gmail.com', { requireAuth: true }); page = h.page;
  ok('requireFirebaseAuth=true disables the email-only admin fallback', await page.evaluate(() => !MR.isAdmin()));
  await h.browser.close();

  /* ===== النقاط والتذاكر من غير Firebase uid ===== */
  h = await boot('cust@t.com', { tree: { points: { cust__at__t_com: { balance: 100 } }, inventory: { '1': { total: 5 }, '2': { total: 3 } }, settings: { points: { enabled: true, earnPerEgp: 10, redeemValue: 0.5, minRedeem: 20 } } } }); page = h.page;
  await page.evaluate(() => openSettingsModal(true)); await page.waitForTimeout(300);
  await page.evaluate(() => MRC.showPoints()); await page.waitForTimeout(500);
  ok('points screen opens WITHOUT "log in" error and shows the balance', await page.evaluate(() => { const m = document.getElementById('mrAdmModal'); return !!m && /100/.test(m.textContent.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); }), await page.evaluate(() => (document.getElementById('mrAdmModal') || {}).textContent));
  await page.evaluate(() => document.getElementById('mrAdmModal') && document.getElementById('mrAdmModal').remove());
  await page.evaluate(async () => { await addToCart(2); });
  await page.evaluate(() => document.getElementById('checkoutBtn').click()); await page.waitForTimeout(600);
  await page.evaluate(() => { document.getElementById('custName').value = 'عميل'; document.getElementById('custPhone').value = '01000000000'; document.getElementById('custCity').value = 'القاهرة'; document.getElementById('custAddress').value = 'شارع النصر عمارة 5'; const c = document.getElementById('mrUsePts'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } });
  await page.evaluate(() => document.getElementById('checkoutForm').dispatchEvent(new Event('submit', { cancelable: true }))); await page.waitForTimeout(1200);
  ok('points can be redeemed at checkout in transition mode', await page.evaluate(() => { const o = Object.values(__fb.get('orders') || {})[0]; return !!o && o.pointsUsed > 0 && __fb.get('points/cust__at__t_com/balance') < 100; }), await page.evaluate(() => JSON.stringify(__fb.get('points'))));
  await page.evaluate(() => mrOpenSupport()); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrTkSubj').value = 'استفسار'; document.getElementById('mrTkMsg').value = 'عايز أسأل عن الطلب'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(600);
  ok('support ticket works without Firebase uid', await page.evaluate(() => Object.values(__fb.get('tickets') || {}).length === 1 && Object.values(__fb.get('tickets'))[0].uid === 'cust__at__t_com'));
  ok('no JS errors (customer, transition)', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* ===== الأدمن بيسلّم طلب → النقاط بتتمنح للعميل بمفتاح الإيميل ===== */
  h = await boot('mohandalamary806@gmail.com', { tree: { inventory: { '2': { total: 3 } }, orders: { oL: { id: 99, name: 'م', phone: '010', city: 'c', address: 'addr12', createdAt: 99, items: [{ id: 2, name: 'تيشيرت', price: 250, qty: 2, vk: '|' }], subtotal: 500, shipping: 0, total: 500, status: 'out_for_delivery', customerAuthId: 'cust@t.com' } } } }); page = h.page;
  await page.evaluate(() => { location.hash = '#admin'; }); await page.waitForTimeout(900);
  await page.evaluate(() => changeOrderStatus('oL', 'delivered')); await page.waitForTimeout(900);
  ok('legacy order (no uid) delivered → points awarded to the email key', await page.evaluate(() => __fb.get('points/cust__at__t_com/balance') === 50), await page.evaluate(() => JSON.stringify(__fb.get('points'))));
  await h.browser.close();

  /* ===== تعليقات المنتج ===== */
  const XSS = '<img src=x onerror="window.__xss=1">';
  h = await boot('cust@t.com', { tree: { comments: { 1: { c0: { id: 1, text: XSS, userName: XSS, userEmail: 'evil@t.com', ts: 1700000000000, userPic: 'javascript:alert(1)' } } } } }); page = h.page;
  await page.evaluate(() => openProductDetail(1)); await page.waitForTimeout(500);
  ok('comments tab appears on the product page', await page.evaluate(() => !!document.getElementById('mrCmtTabBtn') && !!document.getElementById('mrCmtText')));
  await page.evaluate(() => document.getElementById('mrCmtTabBtn').click());
  ok('comments panel shows and counts existing comment', await page.evaluate(() => document.getElementById('pdTabComments').classList.contains('active') && /\(1\)|١/.test(document.getElementById('mrCmtTabBtn').textContent)), await page.evaluate(() => document.getElementById('mrCmtTabBtn').textContent));
  await page.evaluate(() => { document.getElementById('mrCmtText').value = 'تعليق جميل جداً'; document.getElementById('mrCmtSend').click(); }); await page.waitForTimeout(600);
  ok('customer can post a comment', await page.evaluate(() => Object.values(__fb.get('comments/1')).some(c => c.text === 'تعليق جميل جداً' && c.userEmail === 'cust@t.com')));
  ok('comment is listed for everyone', await page.evaluate(() => document.getElementById('mrCmtList').textContent.includes('تعليق جميل جداً')));
  ok("own comment has edit/delete buttons; other people's comments have none", await page.evaluate(() => { const items = [...document.querySelectorAll('#mrCmtList .mr-cmt')]; const btns = i => [...i.querySelectorAll('button')].map(b => b.textContent.trim()); const mine = items.find(i => i.textContent.includes('تعليق جميل')); const other = items.find(i => !i.textContent.includes('تعليق جميل')); return btns(mine).includes('تعديل') && btns(mine).includes('حذف') && btns(other).length === 0; }));
  const myKey = await page.evaluate(() => MRC.comments.find(c => c.text === 'تعليق جميل جداً')._key);
  await page.evaluate((k) => MRC.editComment(k), myKey); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrCmtEdit').value = 'تعليق معدّل'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(500);
  ok('owner can edit own comment', await page.evaluate((k) => __fb.get('comments/1/' + k + '/text') === 'تعليق معدّل' && !!__fb.get('comments/1/' + k + '/edited'), myKey));
  ok('hostile comment/name rendered as plain text (no XSS)', await page.evaluate(() => window.__xss === undefined && document.querySelectorAll('#mrCmtList [onerror]').length === 0 && document.getElementById('mrCmtList').textContent.includes('<img src=x')));
  ok('unsafe avatar URL not used', await page.evaluate(() => !document.querySelector('#mrCmtList img[src^="javascript"]')));
  ok('customer cannot reply as the store (no reply button)', await page.evaluate(() => ![...document.querySelectorAll('#mrCmtList button')].some(b => /رد المتجر|تعديل الرد/.test(b.textContent))));
  await page.evaluate((k) => MRC.deleteComment(k), myKey); await page.waitForTimeout(400);
  ok('owner can delete own comment', await page.evaluate((k) => !__fb.get('comments/1/' + k), myKey));
  ok('comment flow: no JS errors', h.errors.length === 0, JSON.stringify(h.errors.slice(0, 3)));
  await h.browser.close();

  /* الأدمن: رد + حذف تعليق أي حد */
  h = await boot('mohandalamary806@gmail.com', { tree: { comments: { 1: { c1: { id: 1, text: 'منتج حلو', userName: 'سارة', userEmail: 's@t.com', ts: 1700000000000 } } } } }); page = h.page;
  await page.evaluate(() => openProductDetail(1)); await page.waitForTimeout(500);
  ok('admin sees reply + delete buttons on comments', await page.evaluate(() => { const t = document.getElementById('mrCmtList').textContent; return /رد المتجر/.test(t) && /حذف/.test(t); }));
  await page.evaluate(() => MRC.replyComment('c1')); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('mrCmtReply').value = 'شكراً ليكي ❤️'; document.getElementById('mrAdmSave').click(); }); await page.waitForTimeout(500);
  ok('store reply saved and displayed', await page.evaluate(() => __fb.get('comments/1/c1/reply/text') === 'شكراً ليكي ❤️' && document.getElementById('mrCmtList').textContent.includes('شكراً ليكي')));
  await page.evaluate(() => MRC.deleteComment('c1')); await page.waitForTimeout(400);
  ok('admin can delete any comment', await page.evaluate(() => !__fb.get('comments/1/c1')));
  await h.browser.close();


  /* ===== مسار كامل: login.html (جوجل، Firebase Auth بيفشل) ← index.html: لوحة التحكم لازم تظهر ===== */
  {
    const jwt = (o) => 'h.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.s';
    const hh = await launch(ROOT); const pg = hh.page;
    await pg.addInitScript((p) => { window.__SEED_TREE = { products: p }; }, PRODUCTS);
    await pg.goto(fileUrl(ROOT, 'login.html')); await pg.waitForTimeout(500);
    await pg.evaluate((c) => { __fb.failGoogleCredential = true; handleCredentialResponse({ credential: c }); }, jwt({ email: 'mohandalamary806@gmail.com', name: 'مهند العمري', email_verified: true }));
    await pg.waitForURL(/index\.html/, { timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(1500);
    ok('login.html → index.html with Firebase Auth failing: stays logged in', await pg.evaluate(() => !!JSON.parse(localStorage.getItem('mrstore_user_data') || 'null')));
    ok('...and the owner control buttons are there (add product / banner / settings panel)', await pg.evaluate(() => { openSettingsModal(true); return document.getElementById('openAddProductBtn').style.display !== 'none' && document.getElementById('editBannerBtn').style.display !== 'none' && document.getElementById('mrAdminSettingsSection').style.display !== 'none'; }));
    ok('...Arabic Google name kept intact', await pg.evaluate(() => JSON.parse(localStorage.getItem('mrstore_user_data')).name === 'مهند العمري'));
    await hh.browser.close();
  }
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
