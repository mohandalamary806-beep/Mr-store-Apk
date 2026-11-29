# اختبارات MR Store

اختبارات انحدار بتشغّل **كود التطبيق الحقيقي** (`www/index.html` و`login.html`) داخل متصفح Chromium من غير ما تحتاج اتصال بـ Firebase:

| الملف | بيختبر إيه |
|---|---|
| `fbmock.js` | Firebase Database/Auth/Storage وهمي في الذاكرة (قراءة/كتابة/transaction/استعلامات/انقطاع نت/حفظ معلّق) |
| `rulesim.js` | محاكي لقواعد Realtime Database (`.read/.write/.validate` + `data/newData/root/auth/query`) |
| `rules_selftest.js` | 61 سيناريو صلاحيات على `firebase/database.rules.json` |
| `t_rules_e2e.js` | التطبيق الحقيقي شغال على القواعد الحقيقية: عميل، مالك، موظف بدور محدود، ومحاولات هجوم |
| `t_login.js` | تسجيل/دخول بالإيميل، ترحيل الحسابات القديمة، جوجل (اسم عربي)، وضع الانتقال |
| `t_order.js` / `t_order2.js` | السلة بالمقاس واللون، الطلب، المخزون الذري، أوفلاين، ضغط متكرر، آخر قطعة |
| `t_xss.js` | حمولات HTML/JS خبيثة في كل الشاشات |
| `t_admin.js` | لوحة الإدارة، الأدوار، منع تخطي الصلاحيات من localStorage |
| `t_customer.js` | الشحن، النقاط، العناوين، الفاتورة، الاستبدال، الدعم، الفلاتر، الصفحة الرئيسية |
| `t_images.js` | رفع الصور على Storage + الرجوع لـ Base64 عند الفشل |
| `t_i18n.js` | عربي/إنجليزي وتبديل اللغة |

## التشغيل
```bash
cd tests
npm install
npm run install:browsers      # مرة واحدة
npm test
```
أو ملف واحد: `node t_order.js` (بياخد مسار المشروع تلقائياً، أو مررّه: `node t_order.js /path/to/Mr-store-Apk-main`).

## مهم تعرفه
- المحاكي **مش بديل** عن Firebase Emulator الرسمي. قبل نشر القواعد على مشروعك الحقيقي شغّل كمان `firebase/tests/rules.test.js` على الـ Emulator (راجع `firebase/README_FIREBASE_AR.md`).
- الاختبارات ما بتختبرش: تسجيل الدخول الحقيقي بجوجل، بناء الـ APK، Cloud Functions، الإشعارات، الطباعة الفعلية للفاتورة.
