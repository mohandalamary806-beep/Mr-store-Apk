/* ترحيل حسابات الإيميل/الباسورد القديمة (اللي كانت بهاش ضعيف داخل users/) لـ Firebase Authentication.
   - بينشئ حساب Auth لكل مستخدم قديم (من غير باسورد) → المستخدم يضغط "نسيت كلمة المرور" أو يدخل بجوجل.
   - بينسخ بياناته (profile/cart) من مفتاح الإيميل لمفتاح الـ uid.
   - بيمسح passwordHash نهائياً.
   الاستخدام:  node migrate-users.js            (معاينة فقط)
              node migrate-users.js --apply    (تنفيذ)
   ملاحظة: الطريقة الكسولة داخل التطبيق (login.html) بتنقل أي حد يسجل دخول بباسورده القديم قبل نشر القواعد. السكربت ده للباقي. */
const { db, auth, APPLY } = require('./_init');
const emailKey = e => e.replace(/\./g, '_').replace(/@/g, '__at__');
(async () => {
  const snap = await db.ref('users').once('value'); const users = snap.val() || {};
  let created = 0, existing = 0, hashes = 0, copied = 0; const needReset = [];
  for (const key of Object.keys(users)) {
    const u = users[key]; if (!u || !u.email || key.includes('@')) continue;
    if (emailKey(String(u.email).toLowerCase()) !== key && emailKey(u.email) !== key) continue;   // مش مفتاح إيميل قديم
    let rec;
    try { rec = await auth.getUserByEmail(u.email); existing++; }
    catch (e) { if (e.code !== 'auth/user-not-found') throw e; if (APPLY) rec = await auth.createUser({ email: u.email, displayName: u.name || undefined }); created++; needReset.push(u.email); }
    const uid = rec && rec.uid;
    if (u.passwordHash) hashes++;
    if (APPLY && uid) {
      const prof = (await db.ref('userProfiles/' + key).once('value')).val() || {};
      const cart = (await db.ref('userCarts/' + key).once('value')).val();
      const clean = { ...u }; delete clean.passwordHash;
      await db.ref('users/' + uid).update({ ...clean, uid });
      await db.ref('userProfiles/' + uid).update({ ...prof, uid });
      if (cart) await db.ref('userCarts/' + uid).set(cart);
      if (u.passwordHash) await db.ref('users/' + key + '/passwordHash').remove();
      copied++;
    }
  }
  console.log({ APPLY, createdAuthAccounts: created, alreadyInAuth: existing, legacyHashesFound: hashes, profilesCopied: copied });
  if (needReset.length) console.log('مستخدمين لازم يستخدموا "نسيت كلمة المرور" أو جوجل:\n' + needReset.join('\n'));
  if (!APPLY) console.log('\n(معاينة فقط — أضف --apply للتنفيذ)');
  process.exit(0);
})();
