/* تهيئة Admin SDK. حط ملف مفتاح الخدمة بره المستودع (ولا ترفعه على GitHub) وحدد مساره:
     export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
     export FIREBASE_DATABASE_URL=https://mr-store-4b0c4-default-rtdb.firebaseio.com   (أو رابط قاعدتك)
   كل السكربتات بتشتغل Dry-run (بتعرض بس) لحد ما تضيف --apply. */
const admin = require('firebase-admin');
if (!process.env.FIREBASE_DATABASE_URL) { console.error('حدد FIREBASE_DATABASE_URL'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.applicationDefault(), databaseURL: process.env.FIREBASE_DATABASE_URL });
module.exports = { admin, db: admin.database(), auth: admin.auth(), APPLY: process.argv.includes('--apply') };
