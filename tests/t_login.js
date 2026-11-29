const { launch, fileUrl } = require('./harness');
const ROOT = process.argv[2] || require('path').resolve(__dirname, '..');
const results = []; const ok = (n, c, d='') => { results.push(c); console.log((c?'PASS':'FAIL')+' - '+n+(c?'':'  '+d)); };
const jwt = (o) => 'h.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.s';
(async () => {
  // --- T1 signup
  let { browser, page, errors } = await launch(ROOT);
  await page.goto(fileUrl(ROOT, 'login.html')); await page.waitForTimeout(500);
  await page.evaluate(() => { document.getElementById('signupName').value='سارة أحمد'; document.getElementById('signupEmail').value='sara@test.com'; document.getElementById('signupPassword').value='secret1'; document.getElementById('signupPassword2').value='secret1'; });
  await page.evaluate(() => handleSignup({preventDefault(){}}));
  await page.waitForTimeout(400);
  let users = await page.evaluate(() => __fb.get('users'));
  const uid = 'uid_sara_test_com';
  ok('signup creates users/{uid}', users && users[uid] && users[uid].email === 'sara@test.com', JSON.stringify(users));
  ok('signup stores NO password hash', !JSON.stringify(users).includes('passwordHash'));
  ok('Firebase account created', await page.evaluate(() => !!__fb.auth.accounts['sara@test.com']));
  await browser.close();

  // --- T2 legacy account migration (hash from old algorithm)
  ({ browser, page, errors } = await launch(ROOT));
  await page.addInitScript(() => {
    function hashPassword(pass){ let hash=0; for(let i=0;i<pass.length;i++){const c=pass.charCodeAt(i);hash=((hash<<5)-hash)+c;hash|=0;} return 'h_'+Math.abs(hash).toString(36)+'_'+pass.length; }
    window.__SEED_TREE = { users: { 'old__at__test_com': { name: 'عمر القديم', email: 'old@test.com', passwordHash: hashPassword('oldpass1'), favorites: [2], createdAt: 1 } },
                           userProfiles: { 'old__at__test_com': { name: 'عمر القديم', favorites: [2], nameLastChanged: 5 } } };
  });
  await page.goto(fileUrl(ROOT, 'login.html')); await page.waitForTimeout(500);
  await page.evaluate(() => { document.getElementById('loginEmail').value='old@test.com'; document.getElementById('loginPassword').value='WRONGPASS'; });
  await page.evaluate(() => handleLogin({preventDefault(){}})); await page.waitForTimeout(400);
  ok('legacy wrong password rejected', await page.evaluate(() => document.getElementById('loginErr').classList.contains('show')));
  ok('legacy wrong password creates no account', await page.evaluate(() => !__fb.auth.accounts['old@test.com']));
  await page.evaluate(() => { document.getElementById('loginPassword').value='oldpass1'; });
  await page.evaluate(() => handleLogin({preventDefault(){}})); await page.waitForTimeout(600);
  ok('legacy right password migrates to Firebase Auth', await page.evaluate(() => __fb.auth.accounts['old@test.com'] === 'oldpass1'));
  ok('legacy passwordHash deleted after migration', await page.evaluate(() => !JSON.stringify(__fb.get('users')).includes('passwordHash')));
  const ls = await page.evaluate(() => JSON.parse(localStorage.getItem('mrstore_user_data')));
  ok('session saved with legacy name + favorites', ls && ls.name === 'عمر القديم' && JSON.stringify(ls.favorites) === '[2]', JSON.stringify(ls));
  ok('profile copied to uid key', await page.evaluate(() => !!__fb.get('userProfiles/uid_old_test_com')), await page.evaluate(() => JSON.stringify(__fb.get('userProfiles'))));
  await page.waitForTimeout(100);
  // second login now uses Firebase Auth directly
  await page.evaluate(() => { __fb.auth.user = null; localStorage.clear(); });
  await page.evaluate(() => handleLogin({preventDefault(){}})); await page.waitForTimeout(500);
  ok('second login works via Firebase Auth', await page.evaluate(() => !!localStorage.getItem('mrstore_user_data')));
  await browser.close();

  // --- T3 google with Arabic name
  ({ browser, page, errors } = await launch(ROOT));
  await page.goto(fileUrl(ROOT, 'login.html')); await page.waitForTimeout(500);
  const cred = jwt({ email: 'mona@test.com', name: 'منى عبد الله', email_verified: true });
  await page.evaluate((c) => handleCredentialResponse({ credential: c }), cred); await page.waitForTimeout(600);
  const g = await page.evaluate(() => JSON.parse(localStorage.getItem('mrstore_user_data') || 'null'));
  ok('google login keeps Arabic name intact (UTF-8)', g && g.name === 'منى عبد الله', JSON.stringify(g));
  ok('google login signs into Firebase Auth', await page.evaluate(() => !!firebase.auth().currentUser));
  await browser.close();

  // --- T4 google fallback when Firebase Auth rejects the credential (transition mode)
  ({ browser, page, errors } = await launch(ROOT));
  await page.addInitScript(() => { window.__FAILG = true; });
  await page.goto(fileUrl(ROOT, 'login.html')); await page.waitForTimeout(400);
  await page.evaluate(() => { __fb.failGoogleCredential = true; });
  await page.evaluate((c) => handleCredentialResponse({ credential: c }), jwt({ email: 'x@test.com', name: 'X' })); await page.waitForTimeout(500);
  ok('transition mode: shopper still logs in if Auth rejects Google token', await page.evaluate(() => !!localStorage.getItem('mrstore_user_data')));
  ok('transition mode: users/ keyed by email (legacy)', await page.evaluate(() => !!__fb.get('users/x__at__test_com')));
  await browser.close();
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.log('TEST CRASH', e); process.exit(2); });
