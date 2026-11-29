/* نسخة احتياطية كاملة من قاعدة البيانات:  node backup.js [out.json] */
const fs = require('fs'); const { db } = require('./_init');
(async () => {
  const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const snap = await db.ref('/').once('value');
  fs.writeFileSync(out, JSON.stringify(snap.val() || {}));
  console.log('تم حفظ النسخة في', out); process.exit(0);
})();
