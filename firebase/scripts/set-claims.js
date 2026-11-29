/* منح دور (Custom Claim) لموظف — مطلوب لقواعد Storage (رفع صور المنتجات) ولتسريع فحص الصلاحيات.
   الأدوار: owner | manager | orders | inventory | support
   node set-claims.js staff@example.com manager        (منح)
   node set-claims.js staff@example.com none           (سحب)
   الموظف لازم يسجل خروج ودخول عشان الـ Token يتجدد. (قواعد قاعدة البيانات بتقرأ staff/{uid} كمان) */
const { auth } = require('./_init');
(async () => {
  const [email, role] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!email || !role) { console.error('الاستخدام: node set-claims.js email role'); process.exit(1); }
  const u = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(u.uid, role === 'none' ? {} : { role });
  console.log('تم', email, '→', role, '(uid:', u.uid + ')'); process.exit(0);
})();
