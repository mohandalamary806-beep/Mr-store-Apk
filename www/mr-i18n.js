/* =====================================================================
   MR Store — mr-i18n.js
   قاموس ترجمة مركزي عربي ← إنجليزي + محرك بيترجم الصفحة والرسائل تلقائياً.
   - اللغة الافتراضية: العربية (RTL). الإنجليزية: LTR. الاختيار بيتحفظ (mrstore_language).
   - أي نص مش موجود في القاموس بيفضل بالعربي (مفيش حاجة بتكسر) — أضف نصوص جديدة في DICT/PATTERNS تحت.
   - المحتوى اللي بيكتبه المستخدمين (أسماء المنتجات/التقييمات/العناوين) مش بيتترجم إلا لو طابق عبارة في القاموس بالظبط.
   - MR.t("نص عربي") بترجع الترجمة للرسائل البرمجية. ===================================================================== */
(function () {
  'use strict';
  var MR = (window.MR = window.MR || {});
  var I = (MR.i18n = {});
  var LANG_KEY = 'mrstore_language';
  var AR = /[\u0600-\u06FF]/, ARDIG = /[\u0660-\u0669]/;
  I.lang = function () { try { return localStorage.getItem(LANG_KEY) || 'ar'; } catch (e) { return 'ar'; } };
  MR.lang = I.lang;

  /* ---------------- القاموس (مفتاح = النص العربي بالظبط) ---------------- */
  var DICT = {
"التعليقات": "Comments",
"اكتب تعليقك…": "Write your comment…",
"نشر التعليق": "Post comment",
"لا توجد تعليقات بعد — كن أول من يعلّق": "No comments yet — be the first to comment",
"رد المتجر": "Store reply",
"تعديل الرد": "Edit reply",
"معدّل": "edited",
"تعديل التعليق": "Edit comment",
"سجّل دخولك الأول عشان تعلّق": "Log in first to comment",
"اكتب تعليق أطول شوية": "Write a slightly longer comment",
"تم نشر تعليقك ✓": "Your comment was posted ✓",
"اكتب الرد… (سيبه فاضي لحذف الرد)": "Write the reply… (leave empty to delete the reply)",
"سجّل دخولك الأول لعرض النقاط": "Log in first to view your points",
"الخادم رفض الحفظ: Firebase Auth مش مفعّل لحسابك (راجع أدوات النظام ← فحص)": "The server refused to save: Firebase Auth isn't enabled for your account (see System tools → Check)",
"المقاس": "Size",
"اللون": "Color",
"ملغية": "Cancelled",
"مرحباً": "Hello",
"(اختياري)": "(optional)",
"(حتى 4 صور — اختياري)": "(up to 4 images — optional)",
"(دفع عند الاستلام)": "(cash on delivery)",
"(سيتم استبدال الصور القديمة)": "(old images will be replaced)",
"+ أضف تقييمك": "+ Add your review",
"+ إضافة منتج جديد": "+ Add new product",
"0 ج.م": "EGP 0",
"MR Store | متجرك لأحدث موضة رجالي — توصيل لكل انحاء مصر": "MR Store | Your store for the latest men's fashion — delivery across Egypt",
"© 2026 MR Store — جميع الحقوق محفوظة": "© 2026 MR Store — All rights reserved",
"آراء العملاء": "Customer reviews",
"أبيض": "White",
"أحمر": "Red",
"أخضر": "Green",
"أدخل اسمك...": "Enter your name...",
"أدخل الاسم الجديد...": "Enter the new name...",
"أدخل كود الخصم (إن وجد)": "Enter discount code (if any)",
"أزرق": "Blue",
"أسود": "Black",
"أصفر": "Yellow",
"أضف تقييمك": "Add your review",
"أضف للعربة": "Add to cart",
"أضف للمفضلة": "Add to favorites",
"أناقتك تبدأ من هنا": "Your style starts here",
"إجمالي المبيعات": "Total sales",
"إدارة الطلبات": "Manage orders",
"إدارة المتجر": "Store management",
"إذا لم تختر صورة، سيتم الاحتفاظ بالصورة الحالية.": "If you don't choose an image, the current one is kept.",
"إرسال التقييم": "Submit review",
"إرسال الطلب على واتساب": "Send order on WhatsApp",
"إضافة الكوبون": "Add coupon",
"إضافة المنتج للبيع": "List product for sale",
"إضافة كوبون جديد": "Add new coupon",
"إضافة منتج جديد": "Add new product",
"إطار الصورة": "Photo frame",
"إعجاب": "likes",
"إغلاق": "Close",
"إغلاق القائمة": "Close menu",
"إلغاء": "Cancel",
"إنشاء حساب": "Create account",
"اختر تقييمك": "Choose your rating",
"اختر عدد النجوم أولاً": "Choose the number of stars first",
"استكمال الطلب": "Complete order",
"اسم المنتج": "Product name",
"اشتري دلوقتي قبل ما ينتهي!": "Buy now before it ends!",
"اضغط لتغيير الصورة": "Tap to change the photo",
"اكتب تجربتك مع المتجر...": "Write about your experience with the store...",
"اكتب رأيك في المنتج...": "Write your opinion about the product...",
"اكتب وصفاً للمنتج...": "Write a product description...",
"اكتشف أحدث المنتجات وتسوق بسهولة": "Discover the latest products and shop easily",
"الألوان المتاحة": "Available colors",
"الإجمالي المطلوب سداده:": "Total to pay:",
"الإجمالي النهائي": "Final total",
"الإعدادات": "Settings",
"الاسم الذي سيظهر للآخرين": "The name shown to others",
"الاسم الظاهر": "Display name",
"الاسم بالكامل": "Full name",
"التفاصيل": "Details",
"التقييم": "Rating",
"التقييمات": "Reviews",
"التنقل الرئيسي": "Main navigation",
"الحالة": "Status",
"الحد الأقصى للاستخدام/شخص": "Max uses per person",
"الحساب": "Account",
"الحساب ده مش مسموحله يدخل لوحة التحكم.": "This account is not allowed to access the dashboard.",
"الخامة": "Material",
"الدفع عند الاستلام": "Cash on delivery",
"الرأي": "Opinion",
"الرئيسية": "Home",
"الرجوع للأعلى": "Back to top",
"السعر الحالي (ج.م)": "Current price (EGP)",
"السعر القديم (اختياري)": "Old price (optional)",
"السلة": "Cart",
"الشارة (اختياري)": "Badge (optional)",
"الصفحة دي لفريق إدارة المتجر بس.": "This page is for the store management team only.",
"الصورة الرئيسية للمنتج": "Main product image",
"الطلبات": "Orders",
"العرض متوقف حالياً": "The offer is currently paused",
"العنوان الرئيسي": "Main title",
"العنوان بالتفصيل": "Detailed address",
"القائمة": "Menu",
"الكل": "All",
"الكوبونات": "Coupons",
"الكود": "Code",
"اللون:": "Color:",
"المتابعة باستخدام Google": "Continue with Google",
"المتجر / المنتجات": "Store / Products",
"المحافظة": "Governorate",
"المخزون المتوفر (Stock)": "Available stock",
"المستخدم": "User",
"المظهر": "Appearance",
"المفضلة": "Favorites",
"المفضلة ❤️": "Favorites ❤️",
"المقاس:": "Size:",
"المقاسات المتاحة": "Available sizes",
"المنتج": "Product",
"المنتجات": "Products",
"النص التوضيحي الصغير (Fineprint)": "Small print",
"النص السفلي للختم": "Stamp bottom text",
"النص العلوي (الخط الصغير)": "Top text (small line)",
"النص الفرعي": "Subtitle",
"الوصف": "Description",
"الوقت المتبقي": "Time remaining",
"بحث": "Search",
"بدون شارة": "No badge",
"برتقالي": "Orange",
"بلد المنشأ": "Country of origin",
"بنفسجي": "Purple",
"بني": "Brown",
"بيانات التوصيل": "Delivery details",
"بيج": "Beige",
"تأكيد": "Confirm",
"تأكيد الإجراء": "Confirm action",
"تأكيد الطلب عبر واتساب": "Confirm order via WhatsApp",
"تابع حالة طلباتك السابقة وتفاصيلها": "Track the status and details of your previous orders",
"تاريخ الانتهاء": "Expiry date",
"تاريخ الانتهاء (اختياري)": "Expiry date (optional)",
"تبديل الوضع الليلي": "Toggle dark mode",
"تحكم": "Control",
"تخصيص اسمك": "Customize your name",
"تخفيض (SALE)": "Sale",
"تخفيض": "Sale",
"تخفيضات": "Sales",
"تسجيل الخروج": "Log out",
"تسجيل الدخول": "Log in",
"تسجيل الدخول / إنشاء حساب": "Log in / Sign up",
"تسجيل خروج": "Log out",
"تسجيل دخول آمن بحساب Google الخاص بك": "Secure sign-in with your Google account",
"تسوق دلوقتي": "Shop now",
"تشكيلة رجالي مختارة بعناية. اطلب دلوقتي واستلم في بيتك بالدفع عند الاستلام.": "A carefully curated men's collection. Order now and receive it at home, pay on delivery.",
"تصفح المنتجات": "Browse products",
"تطبيق": "Apply",
"تعديل البانر ✏️": "Edit banner ✏️",
"تعديل المنتج": "Edit product",
"تعديل بانر الرئيسية": "Edit home banner",
"تعليمات العناية": "Care instructions",
"تغيير": "Change",
"تغيير الصور الإضافية": "Change extra images",
"تغيير الصورة الرئيسية (اختياري)": "Change main image (optional)",
"تفاصيل المنتج": "Product details",
"تقييمات المنتج": "Product reviews",
"تم التوصيل": "Delivered",
"تم الشحن 🚚": "Shipped 🚚",
"تم الشحن": "Shipped",
"تواصل الدعم": "Contact support",
"تواصل معنا": "Contact us",
"تواصل معنا عبر واتساب": "Contact us on WhatsApp",
"توصيل لكل انحاء مصر": "Delivery across Egypt",
"ثانية": "Second",
"جاري التأكيد": "Confirming",
"جديد": "New",
"جديد (NEW)": "New",
"حتى": "Up to",
"حد الاستخدام/شخص": "Use limit/person",
"حذف": "Delete",
"حفظ": "Save",
"حفظ الاسم": "Save name",
"حفظ التعديلات": "Save changes",
"حفظ وتحديث البانر": "Save and update banner",
"خرج للتوصيل": "Out for delivery",
"خصم 20%": "20% off",
"دعم عبر واتساب": "Support via WhatsApp",
"دقيقة": "Minute",
"دور بالاسم أو رقم الهاتف...": "Search by name or phone...",
"دور على قطعة...": "Search for an item...",
"دي الطلبات اللي عملتها من المتصفح ده. تقدر تتابع حالة كل طلب أول بأول.": "These are the orders you placed. You can follow each order's status step by step.",
"ذهبي": "Gold",
"رجوع": "Back",
"رجوع للموقع": "Back to the site",
"رقم الهاتف": "Phone number",
"رمادي": "Gray",
"روابط سريعة": "Quick links",
"زيتي": "Olive",
"ساعة": "Hour",
"سجّل دخول بحساب جوجل المصرّح له.": "Sign in with the authorized Google account.",
"سجّل دخولك بضغطة واحدة باستخدام حساب جوجل لتجربة تسوق أفضل وحفظ منتجاتك المفضلة والمشاركة في التقييمات.": "Sign in with one tap using your Google account for a better shopping experience, saved favorites and the ability to post reviews.",
"سماوي": "Sky blue",
"شاركنا رأيك ✍️": "Share your opinion ✍️",
"شفتهم مؤخراً": "Recently viewed",
"صور إضافية": "Extra images",
"صُنع بعناية في مصر": "Made with care in Egypt",
"طلباتي": "My orders",
"طلبك جاهز": "Your order is ready",
"عربة التسوق": "Shopping cart",
"عرض الصورة": "View image",
"عرض المزيد": "Show more",
"عرض طلباتي": "View my orders",
"فتح لوحة التحكم": "Open dashboard",
"فريق الدعم متاح لمساعدتك في الطلبات والاستفسارات": "Our support team is available to help with orders and questions",
"فلتر السعر": "Price filter",
"قيد الانتظار": "Pending",
"قيد التجهيز": "Preparing",
"قيمة الخصم:": "Discount value:",
"كحلي": "Navy",
"كل الطلبات": "All orders",
"كود الخصم": "Discount code",
"لا توجد تقييمات بعد": "No reviews yet",
"لا يوجد وصف لهذا المنتج.": "No description for this product.",
"لغة التطبيق": "App language",
"لو صفحة واتساب ماتفتحتش لوحدها، دوس على الزرار وكمّل الإرسال عشان نأكّد طلبك.": "If WhatsApp doesn't open by itself, tap the button and finish sending so we can confirm your order.",
"لوحة الإدارة": "Admin panel",
"لوحة التحكم": "Dashboard",
"مثال: 1 (فارغ = بلا حد)": "e.g. 1 (empty = no limit)",
"مثال: 50": "e.g. 50",
"مثال: SALE20": "e.g. SALE20",
"مثال: غسيل بالماء البارد": "e.g. cold water wash",
"مثال: غسيل بالماء البارد، لا تجفف": "e.g. cold water wash, do not tumble dry",
"مثال: قطن 100%": "e.g. 100% cotton",
"مثال: قميص أبيض كلاسيك": "e.g. classic white shirt",
"مثال: مصر": "e.g. Egypt",
"مدة العرض (ساعة : دقيقة : ثانية)": "Offer duration (hours : minutes : seconds)",
"مرحباً بك في MR Store": "Welcome to MR Store",
"مشاركة": "Share",
"ملغية ❌": "Cancelled ❌",
"نسبة الخصم": "Discount rate",
"نسبة الخصم (%)": "Discount rate (%)",
"نص الختم (Stamp)": "Stamp text",
"نص زر الشراء": "Buy button text",
"هاتف: 01027883297": "Phone: 01027883297",
"هل أنت متأكد من تنفيذ هذا الإجراء؟": "Are you sure you want to do this?",
"واتساب متاح يوميًا 10ص – 10م": "WhatsApp available daily 10 AM – 10 PM",
"وجهتك لأحدث صيحات الموضة الرجالي. جودة تستاهل، وأسعار في متناول الجميع.": "Your destination for the latest men's fashion. Quality you deserve, prices within everyone's reach.",
"وردي": "Pink",
"وصف المنتج": "Product description",
"وضع ليلي / نهاري": "Dark / light mode",
"يتم حفظ اختيارك على هذا الجهاز.": "Your choice is saved on this device.",
"■ إيقاف العرض": "■ Stop offer",
"▶ تشغيل العرض": "▶ Start offer",
"⚡ إعداد الفلاش سيل": "⚡ Flash sale setup",
"⭐ ضعيف": "⭐ Poor",
"⭐⭐ مقبول": "⭐⭐ Fair",
"⭐⭐⭐ جيد": "⭐⭐⭐ Good",
"⭐⭐⭐⭐ جيد جداً": "⭐⭐⭐⭐ Very good",
"⭐⭐⭐⭐⭐ ممتاز": "⭐⭐⭐⭐⭐ Excellent",
"(وانت اللي هتبعت الرسالة).": "(you are the one who sends the message).",
"أخرى": "Other",
"أسعار الشحن": "Shipping rates",
"أسوان": "Aswan",
"أسيوط": "Asyut",
"أقل استبدال (نقطة)": "Minimum redemption (points)",
"إجراء": "Action",
"إرسال": "Send",
"إرسال الطلب": "Submit request",
"إزاي تقيس؟": "How to measure?",
"إشعار واتساب": "WhatsApp notification",
"إضافة": "Add",
"إضافة عنوان": "Add address",
"إضافة موظف": "Add staff member",
"إلغاء مخزون المتغيرات (الرجوع لرقم واحد للمنتج)": "Disable variant stock (go back to a single number per product)",
"احفظ العنوان ده للمرة الجاية": "Save this address for next time",
"استبدال": "Exchange",
"استرجاع": "Return",
"اسم العنوان (المنزل/العمل)": "Address name (home/work)",
"افتح واتساب": "Open WhatsApp",
"افتراضي": "Default",
"اكتب رد…": "Write a reply…",
"الأحدث": "Newest",
"الأرخص": "Cheapest",
"الأغلى": "Most expensive",
"الأقصر": "Shortest",
"الأكثر مبيعاً": "Best sellers",
"الإجمالي": "Total",
"الإجمالي المطلوب": "Total due",
"الإسكندرية": "Alexandria",
"الإسماعيلية": "Ismailia",
"الإيراد": "Revenue",
"الاستبدال والاسترجاع": "Exchange & returns",
"الاسم": "Name",
"البحر الأحمر": "Red Sea",
"البحيرة": "Beheira",
"البريد الإلكتروني": "Email",
"الترتيب": "Sort",
"الترتيب: الافتراضي": "Sort: Default",
"الجيزة": "Giza",
"الخصر (سم)": "Waist (cm)",
"الخصر:": "Waist:",
"الخصم": "Discount",
"الدعم": "Support",
"الدقهلية": "Dakahlia",
"الدور": "Role",
"السبب": "Reason",
"السطر الأول عناوين الأعمدة، وباقي السطور صفوف، القيم مفصولة بفاصلة. سيبه فاضي للجدول الافتراضي.": "The first line is the column headers, the other lines are rows, values separated by commas. Leave empty for the default table.",
"السعر": "Price",
"السعر الافتراضي (ج.م)": "Default price (EGP)",
"السلة فارغة": "The cart is empty",
"السويس": "Suez",
"الشحن": "Shipping",
"الشرقية": "Sharqia",
"الشهر": "Month",
"الصدر (سم)": "Chest (cm)",
"الصدر:": "Chest:",
"الطلب": "Order",
"الطول (سم)": "Length (cm)",
"الطول:": "Length:",
"العناوين المحفوظة": "Saved addresses",
"العنوان": "Address",
"الغربية": "Gharbia",
"الفيوم": "Fayoum",
"القاهرة": "Cairo",
"القطع": "Pieces",
"القليوبية": "Qalyubia",
"القياسات تقريبية، لو بين مقاسين اختار الأكبر.": "Measurements are approximate; if between two sizes, choose the larger.",
"القيمة": "Value",
"الكمية": "Quantity",
"الكمية الإجمالية = مجموع المتغيرات. لو سبت كله صفر هيتقفل البيع.": "Total quantity = sum of variants. If you leave everything at zero, selling is blocked.",
"الكمية الحالية:": "Current quantity:",
"المبيعات الشهرية": "Monthly sales",
"المبيعات اليومية (آخر 14 يوم)": "Daily sales (last 14 days)",
"المتغيرات": "Variants",
"المجموع الفرعي": "Subtotal",
"المقاس غير مناسب": "Size doesn't fit",
"المنتج مختلف عن الصورة": "Product differs from the photo",
"المنوفية": "Monufia",
"المنيا": "Minya",
"الموضوع": "Subject",
"الموظف": "Staff member",
"الموظف لازم يكون سجّل دخول للتطبيق مرة واحدة على الأقل بنفس الإيميل.": "The staff member must have signed in to the app at least once with the same email.",
"النقاط بتتمنح تلقائياً لما الطلب يتحول لـ \"تم التوصيل\"، وبتتخصم لو الطلب اتلغى أو اترجع.": "Points are awarded automatically when an order becomes \"Delivered\", and deducted if the order is cancelled or returned.",
"النهارده": "Today",
"النوع": "Type",
"الهاتف": "Phone",
"الوادي الجديد": "New Valley",
"باستخدامك للتطبيق وإتمام الطلب فأنت موافق على الأسعار والتوفر وقت الطلب. المتجر يحتفظ بحق إلغاء الطلب في حالة عدم توفر المنتج أو خطأ واضح في السعر، وهنبلغك بذلك.": "By using the app and placing an order you accept the prices and availability at the time of the order. The store may cancel an order if the product is unavailable or there is an obvious pricing error, and we will let you know.",
"بتنزّل ملف JSON فيه المنتجات والمخزون والطلبات والكوبونات والتقييمات والإعدادات. خدها قبل أي تغيير كبير.": "Downloads a JSON file with products, inventory, orders, coupons, reviews and settings. Take one before any big change.",
"بتنقل كميات المنتجات القديمة لنظام المخزون الجديد (آمن، بينشئ الناقص بس).": "Moves the old product quantities to the new inventory system (safe, it only creates what is missing).",
"بدء الترحيل": "Start migration",
"بنجمع بس البيانات اللازمة لتنفيذ طلبك (الاسم، الهاتف، العنوان، البريد). مش بنبيع بياناتك لأي طرف. بياناتك متخزنة على خوادم Firebase وبتتحمى بقواعد أمان. تقدر تطلب تعديل أو حذف بياناتك بالتواصل معانا.": "We only collect the data needed to fulfil your order (name, phone, address, email). We never sell your data. Your data is stored on Firebase servers and protected by security rules. You can ask us to edit or delete your data by contacting us.",
"بنشحن لكل محافظات مصر. تكلفة الشحن بتظهر قبل تأكيد الطلب حسب المحافظة. مدة التوصيل المتوقعة من 2 لـ 5 أيام عمل. الدفع عند الاستلام.": "We ship to all governorates in Egypt. The shipping cost is shown before you confirm the order, depending on the governorate. Expected delivery: 2 to 5 working days. Cash on delivery.",
"بني سويف": "Beni Suef",
"بورسعيد": "Port Said",
"بيانات العميل": "Customer details",
"تأكد من الاتصال وعدم حجب الإعلانات.": "Check your connection and that ads are not blocked.",
"تالف": "Damaged",
"تحريك لأسفل": "Move down",
"تحريك لأعلى": "Move up",
"تذاكر الدعم": "Support tickets",
"تذاكري": "My tickets",
"تراجع": "Undo",
"ترحيل البيانات القديمة لسجلات مستقلة": "Migrate legacy data to separate records",
"تسجيل الدخول بجوجل غير متاح حالياً.": "Google sign-in is currently unavailable.",
"تشغيل": "Run",
"تصحيح خطأ": "Error correction",
"تعديل": "Edit",
"تعذر تحميل السجل (محتاج صلاحية).": "Couldn't load the log (permission needed).",
"تفاصيل (اختياري)": "Details (optional)",
"تفعيل حساب الشحن": "Enable shipping charges",
"تقدر تطلب استبدال أو استرجاع خلال 14 يوم من التسليم، والمنتج يكون بحالته الأصلية. اطلب من داخل تفاصيل الطلب في التطبيق، وهنراجع طلبك ونرد عليك.": "You can request an exchange or return within 14 days of delivery, with the product in its original condition. Request it from the order details in the app and we'll review your request and reply.",
"تقليل": "Decrease",
"تم استلام الطلب": "Order received",
"تم الاسترجاع/الاستبدال": "Returned/exchanged",
"تمت الإضافة للعربة": "Added to cart",
"تمت الموافقة": "Approved",
"تهيئة المخزون": "Initialize inventory",
"توقيف": "Pause",
"جاري المتابعة": "In progress",
"جاري مزامنة طلباتك... ⏳": "Syncing your orders... ⏳",
"جرد": "Stock count",
"جنوب سيناء": "South Sinai",
"حالة الطلب": "Order status",
"حذف (أدمن)": "Delete (admin)",
"حذف نهائي 🗑️": "Delete permanently 🗑️",
"حفظ الإعدادات": "Save settings",
"حوالين أضيق نقطة في الوسط.": "Around the narrowest point of the waist.",
"خدماتي": "My services",
"خدمة عملاء": "Customer service",
"دمياط": "Damietta",
"رد": "Reply",
"رسالتك": "Your message",
"رقم الهاتف غير صحيح": "The phone number is invalid",
"زيادة": "Increase",
"سبب آخر": "Other reason",
"سوهاج": "Sohag",
"سياسة الاستبدال والاسترجاع": "Exchange & return policy",
"سياسة الخصوصية": "Privacy policy",
"سياسة الشحن": "Shipping policy",
"شحن مجاني لو الطلب ≥ (0 = معطّل)": "Free shipping if order ≥ (0 = disabled)",
"شروط الاستخدام": "Terms of use",
"شمال سيناء": "North Sinai",
"صورة (اختياري)": "Photo (optional)",
"طريقة الدفع: عند الاستلام. شكراً لتسوقك من MR Store ❤️": "Payment method: cash on delivery. Thank you for shopping at MR Store ❤️",
"طلبات استبدال/استرجاع": "Exchange/return requests",
"طلبات الاستبدال/الاسترجاع": "Exchange/return requests",
"ظاهر": "Visible",
"عدد الطلبات": "Number of orders",
"عروض اليوم": "Today's deals",
"عنوان التوصيل": "Delivery address",
"عنوان محفوظ": "Saved address",
"عيب في المنتج": "Product defect",
"غير ملغية": "Not cancelled",
"فاتورة طلب": "Order invoice",
"فحص": "Check",
"فحص الإعدادات": "Settings check",
"قرب ينفد": "Low stock",
"قنا": "Qena",
"قيد المراجعة": "Under review",
"قيمة الطلبات الجارية": "Value of open orders",
"قيمة النقطة (ج.م)": "Point value (EGP)",
"كفر الشيخ": "Kafr El Sheikh",
"كل الألوان": "All colors",
"كل المقاسات": "All sizes",
"كوبون غير صالح": "Invalid coupon",
"لا بيانات": "No data",
"لا توجد تذاكر.": "No tickets.",
"لا توجد عناوين محفوظة. هتقدر تحفظ عنوان وانت بتأكد طلبك.": "No saved addresses. You can save one while confirming your order.",
"لا يوجد موظفون (المالك محدد بالإيميل في القواعد).": "No staff members (the owner is defined by email in the rules).",
"لسه مفيش حاجة في العربة.": "Nothing in the cart yet.",
"لفّ الشريط حوالين أعرض جزء في الصدر وهو مشدود بدون ضغط.": "Wrap the tape around the widest part of the chest, snug but not tight.",
"لو الموضوع مستعجل:": "If it's urgent:",
"مبيعات محققة": "Realized sales",
"مبيعات محققة (بعد التسليم)": "Realized sales (after delivery)",
"متاح فقط": "In stock only",
"متغيرات": "Variants",
"متوسط قيمة الطلب": "Average order value",
"مخزون المتغيرات": "Variant stock",
"مدير": "Manager",
"مرتجع": "Returned",
"مرتجعة": "Returned",
"مرفوض": "Rejected",
"مسح الفلاتر": "Clear filters",
"مسلّمة بدون مرتجع": "Delivered without returns",
"مش مسموح بعرض السجل.": "You're not allowed to view the log.",
"مشاركة المنتج": "Share product",
"مشاركة عبر واتساب": "Share via WhatsApp",
"مطروح": "Matrouh",
"مغلقة": "Closed",
"مفتوحة": "Open",
"مفعّل": "Enabled",
"ملغي": "Cancelled",
"من أعلى الكتف لحد نهاية القطعة.": "From the top of the shoulder to the end of the garment.",
"منتجات مشابهة": "Similar products",
"موظف طلبات": "Orders staff",
"موظف مخزون": "Inventory staff",
"نسخ الرابط": "Copy link",
"نسخة احتياطية": "Backup",
"نشط ✓": "Active ✓",
"نفد": "Out of stock",
"نفذت الكمية": "Out of stock",
"نفذت الكمية 😔": "Out of stock 😔",
"نقطة لكل (ج.م)": "One point per (EGP)",
"هاتف وواتساب: 01027883297 — متاح يوميًا من 10 ص حتى 10 م. تقدر كمان تفتح تذكرة دعم من الإعدادات.": "Phone & WhatsApp: 01027883297 — available daily 10 AM to 10 PM. You can also open a support ticket from Settings.",
"وارد جديد": "New stock received",
"وصل حديثاً": "New arrivals",
"وصلني منتج غلط": "I received the wrong product",
"يحوّل المنتجات والطلبات والتقييمات والكوبونات من المصفوفة القديمة لسجل لكل عنصر (مطلوب لتفعيل التحقق الصارم من الأسعار في القواعد). هيطلب نسخة احتياطية الأول.": "Converts products, orders, reviews and coupons from the old array to one record per item (required to enable strict price validation in the rules). It will ask for a backup first.",
"يلا نتصفح المنتجات؟": "Shall we browse the products?",
"— الكمية الجديدة": "— new quantity",
"— عنوان جديد —": "— New address —",
"ألغى العميل هذا الطلب": "The customer cancelled this order",
"الأسبوع": "Week",
"الدعم والمرتجعات": "Support & returns",
"التقارير": "Reports",
"الموظفون": "Staff",
"المخزون": "Inventory",
"سجل النشاط": "Activity log",
"أدوات النظام": "System tools",
"إعدادات المتجر": "Store settings",
"نظام النقاط": "Points system",
"نقاطي": "My points",
"تفعيل الإشعارات": "Enable notifications",
"الدعم وتذاكري": "Support & my tickets",
"سجل حركة المخزون": "Inventory movement log",
"تصدير CSV": "Export CSV",
"التقرير CSV": "Report CSV",
"تنزيل الفاتورة": "Download invoice",
"تنزيل نسخة احتياطية": "Download backup",
"طلبات CSV/Excel": "Orders CSV/Excel",
"صفوف الصفحة الرئيسية (بالترتيب)": "Home page rows (in order)",
"السياسات (سيبها فاضية لاستخدام النص الافتراضي)": "Policies (leave empty to use the default text)",
"دليل المقاسات": "Size guide",
"نبّهني لو السعر نزل أو المنتج رجع": "Notify me if the price drops or it's back in stock",
"التنبيه شغّال — إلغاء": "Alert is on — cancel",
"طباعة / حفظ PDF": "Print / Save as PDF",
"فاتورة": "Invoice",
"واتساب": "WhatsApp",
"الفاتورة": "Invoice",
"دعم": "Support",
"استبدال / استرجاع": "Exchange / Return",
"إلغاء الطلب": "Cancel order",
"إرجاع للمخزون": "Return to stock",
"اختار المقاس واللون الأول 👇": "Choose the size and color first 👇",
"اختار منتج واحد على الأقل": "Choose at least one product",
"اختر تقييماً ✕": "Choose a rating ✕",
"اختر عدد النجوم أولاً ✕": "Choose the number of stars first ✕",
"اكتب إيميل صحيح": "Enter a valid email",
"اكتب المحافظة والعنوان بالتفصيل": "Enter the governorate and the detailed address",
"اكتب الموضوع والرسالة": "Enter the subject and the message",
"اكتب بريدك الإلكتروني الأول وبعدين اضغط \"نسيت كلمة المرور\".": "Enter your email first, then tap \"Forgot password\".",
"اكتب تعليقاً مختصراً على الأقل ✕": "Write a short comment at least ✕",
"اكتب رأيك أولاً ✕": "Write your opinion first ✕",
"اكتب كمية صحيحة": "Enter a valid quantity",
"اكتب كود بحروف إنجليزي/أرقام فقط ✕": "Enter a code using English letters/numbers only ✕",
"الإشعارات اللحظية مش مفعّلة في النسخة دي من التطبيق": "Push notifications aren't enabled in this version of the app",
"الاختيار ده غير متاح للمنتج": "This option isn't available for the product",
"الاستبدال متاح بعد التسليم بس": "Exchange is available after delivery only",
"الاسم ده محجوز، جرّب اسم تاني ✗": "This name is taken, try another ✗",
"الاسم ده محجوز، جرّب اسم تاني.": "This name is taken, try another.",
"الاسم لازم يكون حرفين على الأقل ✗": "The name must be at least 2 characters ✗",
"الاسم لازم يكون حرفين على الأقل.": "The name must be at least 2 characters.",
"البريد الإلكتروني غير مسجل. أنشئ حساباً جديداً أولاً.": "This email isn't registered. Create a new account first.",
"البريد ده مسجل قبل كده، سجّل دخولك.": "This email is already registered, please log in.",
"البريد أو كلمة المرور غلط. لو مسجل بجوجل استخدم زر جوجل، أو اضغط \"نسيت كلمة المرور\".": "Wrong email or password. If you signed up with Google use the Google button, or tap \"Forgot password\".",
"الصورة كبيرة جداً — اختار صورة أقل من 5MB": "The image is too large — choose one under 5MB",
"الطلب الملغي مينفعش يتفعّل تاني — اطلب من العميل طلب جديد": "A cancelled order can't be reactivated — ask the customer to place a new order",
"الطلبات كتير دلوقتي، حاول تاني بعد لحظات.": "Many orders right now, please try again in a moment.",
"الكوبون ده انتهت صلاحيته ✕": "This coupon has expired ✕",
"الكود ده موجود بالفعل ✕": "This code already exists ✕",
"المخزون المتوفر لا يكفي!": "Available stock isn't enough!",
"المخزون المتوفر لا يكفي للكمية المطلوبة!": "Available stock isn't enough for the requested quantity!",
"المستخدم ده مش مسجل في التطبيق لسه": "This user isn't registered in the app yet",
"المنتج ده مخزونه بالمتغيرات — عدّل من زر \"متغيرات\"": "This product's stock is tracked by variants — edit it from the \"Variants\" button",
"المنتج ده ملوش مقاسات/ألوان": "This product has no sizes/colors",
"المنتج غير متاح حالياً": "The product is currently unavailable",
"المنتج مش موجود": "The product doesn't exist",
"بنحفظ طلبك وبنحجز الكمية…": "Saving your order and reserving the quantity…",
"تحقق من اتصالك بالإنترنت أو أعد تشغيل التطبيق.": "Check your internet connection or restart the app.",
"ترجّع القطع المرتجعة للمخزون؟": "Return the returned items to stock?",
"ترحيل البيانات": "Data migration",
"تسجيل الدخول بالبريد غير مفعّل في Firebase.": "Email sign-in isn't enabled in Firebase.",
"تعذر الإضافة": "Couldn't add",
"تعذر الحذف": "Couldn't delete",
"تعذر تحديث المخزون": "Couldn't update the stock",
"تعذر تسجيل الدخول الآمن. تأكد من الاتصال وحاول تاني.": "Secure sign-in failed. Check your connection and try again.",
"تعذر تسجيل الدخول الآمن. حاول تاني.": "Secure sign-in failed. Please try again.",
"تعذر تفعيل الإشعارات": "Couldn't enable notifications",
"تعذر حجز الاسم — تأكد من الاتصال": "Couldn't reserve the name — check your connection",
"تعذر حفظ الطلب. السلة زي ما هي — تأكد من الاتصال وحاول تاني.": "Couldn't save the order. Your cart is unchanged — check your connection and try again.",
"تعذر رفع الصور على Storage — اتحفظت داخل قاعدة البيانات": "Couldn't upload images to Storage — saved inside the database instead",
"تعذر رفع الصورة — هنكمل من غيرها": "Couldn't upload the photo — continuing without it",
"تعذر الحفظ — تأكد من الاتصال وحاول تاني": "Couldn't save — check your connection and try again",
"تم إرسال طلبك — هنراجعه ونرد عليك ✓": "Your request was sent — we'll review it and reply ✓",
"تم إلغاء التنبيه": "Alert cancelled",
"تم إلغاء الطلب ✓": "Order cancelled ✓",
"تم إنشاء الحساب بنجاح! جاري الدخول...": "Account created successfully! Signing you in...",
"تم إيقاف الفلاش سيل ✓": "Flash sale stopped ✓",
"تم الحذف ✓": "Deleted ✓",
"تم الرد ✓": "Reply sent ✓",
"تم تحديث البانر بنجاح ✓": "Banner updated successfully ✓",
"تم تحديث المخزون ✓": "Stock updated ✓",
"تم تحديث حالة الطلب ✓": "Order status updated ✓",
"تم تحديث طلب الاسترجاع ✓": "Return request updated ✓",
"تم تسجيل الخروج": "Logged out",
"تم تسجيل الدخول بنجاح ✓": "Logged in successfully ✓",
"تم تسجيل الدخول كمدير ✓": "Logged in as admin ✓",
"تم تشغيل الفلاش سيل ✓": "Flash sale started ✓",
"تم تطبيق الكوبون بنجاح! ✓": "Coupon applied successfully! ✓",
"تم تعديل المنتج بنجاح ✓": "Product updated successfully ✓",
"تم تعديل تعليقك ✓": "Your comment was updated ✓",
"تم تعديل تقييمك ✓": "Your review was updated ✓",
"تم تغيير الإطار ✓": "Frame changed ✓",
"تم تغيير الاسم بنجاح ✓": "Name changed successfully ✓",
"تم تغيير الصورة بنجاح ✓": "Photo changed successfully ✓",
"تم تغيير حالة المنتج ✓": "Product status changed ✓",
"تم تفعيل الإشعارات ✓": "Notifications enabled ✓",
"تم تنزيل النسخة الاحتياطية ✓": "Backup downloaded ✓",
"تم حذف التعليق ✓": "Comment deleted ✓",
"تم حذف التقييم ✓": "Review deleted ✓",
"تم حذف الطلب بنجاح ✓": "Order deleted successfully ✓",
"تم حذف الكوبون ✓": "Coupon deleted ✓",
"تم حذف المنتج ✓": "Product deleted ✓",
"تم حذف تعليقك ✓": "Your comment was deleted ✓",
"تم حذف تقييمك ✓": "Your review was deleted ✓",
"تم حفظ أسعار الشحن ✓": "Shipping rates saved ✓",
"تم حفظ إعدادات المتجر ✓": "Store settings saved ✓",
"تم حفظ العنوان ✓": "Address saved ✓",
"تم نسخ رابط المنتج ✓": "Product link copied ✓",
"تم ✓": "Done ✓",
"تمت إضافة الكوبون بنجاح ✓": "Coupon added successfully ✓",
"تمت إضافة المنتج بنجاح ✓": "Product added successfully ✓",
"تمت إضافة الموظف ✓": "Staff member added ✓",
"تمت إضافة تقييمك ✓": "Your review was added ✓",
"تمت الإضافة للعربة ✓": "Added to cart ✓",
"تمت المراجعة ✓": "Checked ✓",
"جاري رفع الصورة...": "Uploading the image...",
"جاري رفع الصور…": "Uploading images…",
"جاري التحميل…": "Loading…",
"حدث خطأ أثناء الحفظ ✕": "An error occurred while saving ✕",
"حدث خطأ أثناء رفع الصورة ✕": "An error occurred while uploading the image ✕",
"حدث خطأ في تسجيل الدخول بجوجل.": "An error occurred during Google sign-in.",
"حدث خطأ، تحقق من الاتصال وحاول مرة تانية.": "An error occurred, check your connection and try again.",
"حدد مدة للعرض ✕": "Set a duration for the offer ✕",
"حذف التعليق": "Delete comment",
"حذف التقييم": "Delete review",
"حذف الطلب": "Delete order",
"حذف الكوبون": "Delete coupon",
"حذف المنتج": "Delete product",
"حذف تعليقك": "Delete your comment",
"حذف تقييمك": "Delete your review",
"حذف موظف": "Delete staff member",
"رصيد النقاط اتغيّر — الغي استخدام النقاط أو حدّث الصفحة وحاول تاني.": "Your points balance changed — turn off using points or refresh the page and try again.",
"سبق وأضفت تقييمك للمتجر ✕": "You already reviewed the store ✕",
"سجل دخولك عشان تقدر تحفظ المنتجات اللي بتعجبك ❤️": "Log in to save the products you like ❤️",
"سجّل خروج وادخل تاني عشان تبعت تذكرة": "Log out and back in to send a ticket",
"سجّل دخول بحسابك الأول.": "Log in to your account first.",
"سجّل دخول بحسابك لعرض النقاط": "Log in to your account to view your points",
"سجّل دخولك الأول": "Log in first",
"سجّل دخولك الأول عشان تستخدم الكوبون ✕": "Log in first to use the coupon ✕",
"سجّل دخولك الأول عشان تضيف للعربة 🛍️": "Log in first to add to the cart 🛍️",
"سجّل دخولك الأول عشان تكمّل الطلب 🛍️": "Log in first to complete your order 🛍️",
"سجّل دخولك الأول ✕": "Log in first ✕",
"شكراً على تقييمك ✓": "Thanks for your review ✓",
"صيغة البريد الإلكتروني غير صحيحة.": "The email format is invalid.",
"طلبك لسه متأكدش حفظه (مفيش اتصال). اضغط \"إعادة المحاولة\" وهنكمّل من غير ما نكرر الطلب.": "Your order isn't confirmed saved yet (no connection). Tap \"Retry\" and we'll continue without duplicating the order.",
"طلبك لسه متأكدش حفظه (مفيش اتصال). اضغط \"إعادة المحاولة\" وهنكمّل من غير ما نكرر الطلب": "Your order isn't confirmed saved yet (no connection). Tap \"Retry\" and we'll continue without duplicating the order.",
"كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل.": "The password is weak, use at least 6 characters.",
"كلمة المرور غلط، جرّب تاني.": "Wrong password, try again.",
"كلمة المرور لازم تكون 6 أحرف على الأقل.": "The password must be at least 6 characters.",
"كلمتا المرور مش متطابقتين.": "The passwords don't match.",
"كوبون غير صالح ✕": "Invalid coupon ✕",
"لازم توافق على الإشعارات من إعدادات الجهاز": "You need to allow notifications in the device settings",
"لسه مقدرناش نأكد حفظ الطلب (مفيش اتصال ثابت). طلبك متخزن على جهازك ومتحفظش كمكرر. اضغط \"إعادة المحاولة\" أو استنى لحد ما النت يرجع.": "We couldn't confirm the order was saved yet (no stable connection). Your order is stored on your device and won't be duplicated. Tap \"Retry\" or wait until the internet is back.",
"لو الإيميل مسجل هيوصلك رابط إعادة تعيين كلمة المرور.": "If the email is registered you'll receive a password reset link.",
"لوحة الإدارة محتاجة تفعيل Firebase Authentication (راجع الدليل)": "The admin panel needs Firebase Authentication enabled (see the guide)",
"متأكد إنك عايز تحذف المنتج ده نهائياً؟ الإجراء ده مش قابل للرجوع.": "Are you sure you want to permanently delete this product? This can't be undone.",
"متأكد إنك عايز تلغي الطلب ده؟": "Are you sure you want to cancel this order?",
"محاولات كتير. استنى شوية وجرّب تاني.": "Too many attempts. Wait a bit and try again.",
"مش قادر ينسخ الرابط ✕": "Couldn't copy the link ✕",
"مش مسموح": "Not allowed",
"مش مسموح بتغيير الاسم دلوقتي — سجّل دخول تاني": "Changing the name isn't allowed right now — log in again",
"مش مسموح بحفظ الطلب. سجّل خروج وادخل تاني وحاول.": "Saving the order isn't allowed. Log out, log back in and try again.",
"مش مسموح لحسابك بتغيير حالة الطلبات": "Your account isn't allowed to change order statuses",
"مش مسموح لحسابك بحذف الطلبات": "Your account isn't allowed to delete orders",
"مش مسموح لحسابك بالعملية دي": "Your account isn't allowed to do this",
"مش ممكن تلغي الطلب ده دلوقتي": "This order can't be cancelled right now",
"مفيش اتصال بالإنترنت.": "No internet connection.",
"مفيش اتصال حالياً — التعديل متخزن وهيتبعت أول ما النت يرجع": "No connection right now — the change is stored and will be sent when the internet is back",
"مفيش بيانات قديمة تحتاج ترحيل ✓": "No legacy data needs migrating ✓",
"من فضلك اكتب الإيميل وكلمة المرور.": "Please enter your email and password.",
"نسبة الخصم لازم تكون بين 1 و 100 ✕": "The discount must be between 1 and 100 ✕",
"هتنزل نسخة احتياطية الأول وبعدين نرحّل. نكمل؟": "You'll download a backup first, then we migrate. Continue?",
"هذا القسم مخصص لحسابات الإدارة فقط": "This section is for admin accounts only",
"هل أنت متأكد من حذف هذا الطلب نهائياً؟ الإجراء ده مش قابل للرجوع.": "Are you sure you want to permanently delete this order? This can't be undone.",
"هل تريد حذف تعليقك نهائياً؟ مش هتقدر ترجعه.": "Do you want to permanently delete your comment? You can't undo this.",
"هل تريد حذف تقييمك نهائياً؟": "Do you want to permanently delete your review?",
"هل تريد حذف هذا التعليق نهائياً؟": "Do you want to permanently delete this comment?",
"هل تريد حذف هذا التقييم نهائياً؟": "Do you want to permanently delete this review?",
"هل تريد حذف هذا الكوبون نهائياً؟": "Do you want to permanently delete this coupon?",
"هننبهك لو السعر نزل أو المنتج رجع 🔔": "We'll notify you if the price drops or the item is back 🔔",
"هيتم إلغاء الطلب وإرجاع الكمية للمخزون. متأكد؟": "The order will be cancelled and the quantity returned to stock. Sure?",
"هيتم سحب كل صلاحياته. متأكد؟": "All of their permissions will be removed. Sure?",
"يجب تسجيل الدخول لإضافة تقييم!": "You must log in to add a review!",
"يجب تسجيل الدخول لرؤية مفضلتك ❤️": "You must log in to see your favorites ❤️",
"يرجى اختيار صورة للمنتج": "Please choose a product image",
"نسبة الخصم لازم تكون": "The discount must be",
"متاح": "In stock",
"أعد كتابة كلمة المرور": "Re-enter the password",
"أنشئ حساباً": "Create an account",
"أهلاً بيك": "Welcome",
"أو سجّل بـ": "Or sign in with",
"إظهار كلمة المرور": "Show password",
"إنشاء الحساب": "Create account",
"استرجاع خلال 14 يوم": "Returns within 14 days",
"الاسم اللي هيظهر للناس": "The name shown to others",
"تأكيد كلمة المرور": "Confirm password",
"جاري الإنشاء...": "Creating...",
"جاري التحقق...": "Verifying...",
"حساب جديد": "New account",
"دخول للمتجر": "Enter the store",
"دعم عبر واتساب يومياً": "WhatsApp support daily",
"سجّل بياناتك وابدأ التسوق": "Enter your details and start shopping",
"سجّل دخولك عشان تكمل التسوق": "Log in to continue shopping",
"سجّل دخولك واستمتع بتجربة تسوق مختلفة — حفظ المفضلة، متابعة الطلبات، وأكتر.": "Log in and enjoy a different shopping experience — saved favorites, order tracking, and more.",
"عندك حساب بالفعل؟": "Already have an account?",
"سجّل دخولك": "Log in",
"كلمة المرور": "Password",
"ليس لديك حساب؟": "Don't have an account?",
"نسيت كلمة المرور؟": "Forgot password?",
"MR Store | تسجيل الدخول": "MR Store | Log in",
"6 أحرف على الأقل": "At least 6 characters"
};
  /* عبارات فيها أرقام/أسماء متغيرة: {n} رقم، {s} نص */
  var PATTERNS = [
["التعليقات ({n})", "Comments ({n})"],
["رد المتجر على {s}", "Store reply to {s}"],
["{s} · معدّل", "{s} · edited"],
["{n} ج.م", "EGP {n}"],
["{n} جنيه", "EGP {n}"],
["{n} ج", "EGP {n}"],
[
"{n} تقييم",
"{n} reviews"
],
[
"{n} مرة",
"{n} uses"
],
[
"{n} يوم",
"{n} days"
],
[
"{n} أيام",
"{n} days"
],
[
"{n} يوم) انتهت",
"{n} days) has ended"
],
[
"مدة الاستبدال/الاسترجاع ({n} يوم) انتهت",
"The exchange/return period ({n} days) has ended"
],
[
"طلب #{n}",
"Order #{n}"
],
[
"رقم الطلب: #{n}",
"Order number: #{n}"
],
[
"فاتورة #{n}",
"Invoice #{n}"
],
[
"الطلب #{n} لم يكتمل (الكمية غير متاحة)",
"Order #{n} wasn't completed (quantity unavailable)"
],
[
"تم تأكيد طلبك #{n} ✓",
"Your order #{n} is confirmed ✓"
],
[
"طلب استبدال / استرجاع — #{n}",
"Exchange / return request — #{n}"
],
[
"الدعم — طلب #{n}",
"Support — order #{n}"
],
[
"استفسار عن الطلب #{n}",
"Question about order #{n}"
],
[
"تعديل مخزون: {s}",
"Edit stock: {s}"
],
[
"مخزون المتغيرات: {s}",
"Variant stock: {s}"
],
[
"التاريخ: {s}",
"Date: {s}"
],
[
"المتجر / {s}",
"Store / {s}"
],
[
"خصم {n}%",
"{n}% off"
],
[
"متوفر — {n} قطعة",
"In stock — {n} pcs"
],
[
"متوفر: {n}",
"In stock: {n}"
],
[
"متوفر — {n} قطعة بس",
"In stock — only {n} pcs"
],
[
"المتاح {n} قطعة بس من الاختيار ده",
"Only {n} left for this choice"
],
[
"نقاطك: {n} (الحد الأدنى للاستبدال {n})",
"Your points: {n} (minimum to redeem {n})"
],
[
"نقاطك: {n}",
"Your points: {n}"
],
[
"استخدم نقاطي ({n} نقطة ≈ {s})",
"Use my points ({n} points ≈ {s})"
],
[
"خصم النقاط ({n} نقطة)",
"Points discount ({n} points)"
],
[
"تنبيه مخزون: {n} منتج قرب ينفد أو نفد",
"Stock alert: {n} product(s) low or out of stock"
],
[
"تم تهيئة المخزون لـ {n} منتج",
"Inventory initialized for {n} product(s)"
],
[
"⚠️ قرب ينفد (≤ {n}): {s}",
"⚠️ Low stock (≤ {n}): {s}"
],
[
"❌ نفد: {s}",
"❌ Out of stock: {s}"
],
[
"التالي: {s}",
"Next: {s}"
],
[
"مسجل كـ: {s} ({s})",
"Signed in as: {s} ({s})"
],
[
"عدد المنتجات في السلة {n}",
"Items in cart: {n}"
],
[
"جديد: {n}",
"New: {n}"
],
[
"منتج × {n}",
"Product × {n}"
],
[
"{s} × {n}",
"{s} × {n}"
],
[
"المقاس: {s} · اللون: {s}",
"Size: {s} · Color: {s}"
],
[
"المقاس: {s}",
"Size: {s}"
],
[
"اللون: {s}",
"Color: {s}"
],
[
"{s} / {s}",
"{s} / {s}"
],
[
"تم حذف {n} منتج غير متوفر من عربتك تلقائياً",
"{n} unavailable item(s) were removed from your cart automatically"
],
[
"الكمية المتاحة من \"{s}\" {n} فقط — عدّل الكمية وحاول تاني.",
"Only {n} of \"{s}\" available — adjust the quantity and try again."
],
[
"\"{s}\" نفدت الكمية.",
"\"{s}\" is out of stock."
],
[
"المنتج \"{s}\" لم يعد متاحاً.",
"The product \"{s}\" is no longer available."
],
[
"المتاح {n} قطعة بس من الاختيار ده",
"Only {n} pcs left for this choice"
],
[
"اختار المقاس/اللون للمنتج \"{s}\"",
"Choose the size/color for \"{s}\""
],
[
"المنتج \"{s}\" لم يعد متاحاً",
"The product \"{s}\" is no longer available"
],
[
"الكمية المتاحة من \"{s}\" {n} فقط",
"Only {n} of \"{s}\" available"
],
[
"اتشال \"{s}\" من العربة",
"\"{s}\" removed from the cart"
],
[
"وصلت للحد الأقصى ({n} مرة) لهذا الكوبون ✕",
"You reached the maximum ({n} uses) for this coupon ✕"
],
[
"تم إرسال تذكرتك {s} ✓",
"Your ticket {s} was sent ✓"
],
[
"فاضل {n} يوم عشان تغير اسمك",
"{n} day(s) left before you can change your name"
],
[
"تم حفظ اسمك! تقدر تغيّره تاني بعد {n} أيام ✓",
"Name saved! You can change it again after {n} days ✓"
],
[
"متاح بعد {n} يوم",
"Available after {n} days"
],
[
"🔔 {s} نزل سعره لـ {s}",
"🔔 {s} dropped in price to {s}"
],
[
"🔔 {s} رجع متوفر!",
"🔔 {s} is back in stock!"
],
[
"{s} نزل سعره لـ {s}",
"{s} dropped in price to {s}"
],
[
"المنتجات {n}",
"Products {n}"
],
[
"ألغى العميل هذا الطلب في {s}",
"The customer cancelled this order on {s}"
],
[
"طلب {s} ({s}) — {s}",
"{s} request ({s}) — {s}"
],
[
"↩️ طلب استبدال ({s}) — {s}",
"↩️ Exchange request ({s}) — {s}"
],
[
"↩️ طلب استرجاع ({s}) — {s}",
"↩️ Return request ({s}) — {s}"
],
[
"طلب استبدال: {s}",
"Exchange request: {s}"
],
[
"طلب استرجاع: {s}",
"Return request: {s}"
],
[
"ألغيت الطلب ده — {s}",
"You cancelled this order — {s}"
],
[
"تم إلغاء الطلب — {s}",
"Order cancelled — {s}"
],
[
"{n} نقطة",
"{n} points"
],
[
"بتكسب نقطة كل {n} ج.م بعد تسليم الطلب. كل نقطة بقيمة {n} ج.م (حد أدنى {n} نقطة).",
"You earn 1 point for every EGP {n} after the order is delivered. Each point is worth EGP {n} (minimum {n} points)."
],
[
"✅ {s}",
"✅ {s}"
],
[
"❌ {s}",
"❌ {s}"
],
[
"✅ Firebase Auth متصل",
"✅ Firebase Auth connected"
],
[
"✅ مسجل دخول بـ Firebase (uid موجود)",
"✅ Signed in with Firebase (uid present)"
],
[
"✅ صلاحية الإدارة متحقق منها: {s}",
"✅ Admin role verified: {s}"
],
[
"✅ قراءة المخزون",
"✅ Reading inventory"
],
[
"✅ قراءة الموظفين (قواعد الأمان مفعّلة)",
"✅ Reading staff (security rules active)"
],
[
"✅ وضع الانتقال: {s}",
"✅ Transition mode: {s}"
],
[
"مفتوح (غيّر requireFirebaseAuth=true بعد نشر القواعد)",
"open (set requireFirebaseAuth=true after publishing the rules)"
],
[
"مقفول (Auth إجباري)",
"closed (Auth required)"
]
];

  /* الأكثر تحديداً الأول (النص الثابت الأطول أولاً) */
  var phCount = function (s) { return (s.match(/\{[ns]\}/g) || []).length; };
  PATTERNS = PATTERNS.slice().sort(function (a, b) { return (b[0].replace(/\{[ns]\}/g, '').length - a[0].replace(/\{[ns]\}/g, '').length) || (phCount(a[0]) - phCount(b[0])); });
  var compiled = PATTERNS.map(function (p) {
    var re = p[0].replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{n\}/g, '([\\d\u0660-\u0669][\\d\u0660-\u0669.,\u066B\u066C]*)').replace(/\{s\}/g, '(.+?)');
    return [new RegExp('^' + re + '$'), p[1]];
  });
  var latinDigits = function (s) { return s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }).replace(/\u066B/g, '.').replace(/\u066C/g, ','); };
  var cache = Object.create(null);

  /* رموز/إيموجي/مسافات على أطراف النص (مش جزء من الترجمة) */
  var EDGE = new RegExp('^([\\s\\u2190-\\u2BFF\\uFE0F\\u200D\\u2026\\u{1F000}-\\u{1FFFF}]*)([\\s\\S]*?)([\\s\\u2190-\\u2BFF\\uFE0F\\u200D\\u2026\\u{1F000}-\\u{1FFFF}]*)$', 'u');
  function lookupCore(text) {
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
    var m = EDGE.exec(text);
    if (m && m[2] && (m[1] || m[3]) && Object.prototype.hasOwnProperty.call(DICT, m[2])) return m[1] + DICT[m[2]] + m[3];
    for (var i = 0; i < compiled.length; i++) {
      var r = compiled[i][0].exec(text);
      if (r) {
        var idx = 0;
        return compiled[i][1].replace(/\{[ns]\}/g, function (ph) {
          var v = r[++idx]; if (v == null) return '';
          return ph === '{n}' ? latinDigits(v) : (AR.test(v) ? I.tr(v) : v);
        });
      }
    }
    return null;
  }
  /* ترجمة نص (بتحافظ على المسافات الطرفية) */
  I.tr = function (text) {
    if (text == null) return text;
    var s = String(text);
    if (!AR.test(s) && !ARDIG.test(s)) return s;
    var lead = (/^\s*/.exec(s) || [''])[0], trail = (/\s*$/.exec(s) || [''])[0];
    var core = s.trim().replace(/\s+/g, ' ');
    var hit = cache[core];
    if (hit === undefined) { var t = lookupCore(core); hit = t == null ? (ARDIG.test(core) ? latinDigits(core) : core) : t; cache[core] = hit; }
    return lead + hit + trail;
  };
  MR.t = function (s) { return I.lang() === 'en' ? I.tr(s) : s; };

  /* ---------------- تطبيق الترجمة على الصفحة ---------------- */
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var textMap = new WeakMap(), attrMap = new WeakMap();
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, NOSCRIPT: 1 };

  function doText(n) {
    var p = n.parentNode; if (p && SKIP[p.nodeName]) return;
    var v = n.nodeValue, en = I.lang() === 'en', e = textMap.get(n);
    if (en) {
      if (!AR.test(v) && !ARDIG.test(v)) return;
      if (e && v === e.t) return;
      var t = I.tr(v); e = { o: v, t: t }; if (t !== v) { n.nodeValue = t; textMap.set(n, e); }
    } else if (e && v === e.t) { n.nodeValue = e.o; textMap.delete(n); }
  }
  function doAttrs(el) {
    var en = I.lang() === 'en', rec = attrMap.get(el) || {};
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute || !el.hasAttribute(a)) return;
      var v = el.getAttribute(a), e = rec[a];
      if (en) {
        if (!AR.test(v) && !ARDIG.test(v)) return;
        if (e && v === e.t) return;
        var t = I.tr(v); if (t !== v) { rec[a] = { o: v, t: t }; el.setAttribute(a, t); }
      } else if (e && v === e.t) { el.setAttribute(a, e.o); delete rec[a]; }
    });
    attrMap.set(el, rec);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (root.nodeName === 'SCRIPT' || root.nodeName === 'STYLE') return; doAttrs(root); }
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else if (n.nodeName !== 'SCRIPT' && n.nodeName !== 'STYLE') doAttrs(n); }
  }
  I.apply = function () { walk(document.documentElement); };
  I.setLang = function (l) {
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* no-op */ }
    document.documentElement.lang = l; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';
    I.apply();
    if (MR.emit) MR.emit('lang:changed', l);
  };

  var started = false;
  I.start = function () {
    if (started) return; started = true;
    if (I.lang() === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
    I.apply();
    try {
      new MutationObserver(function (recs) {
        if (I.lang() !== 'en') return;
        recs.forEach(function (r) {
          if (r.type === 'characterData') doText(r.target);
          else if (r.type === 'attributes') doAttrs(r.target);
          else r.addedNodes.forEach(function (n) { walk(n); });
        });
      }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    } catch (e) { /* no-op */ }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', I.start); else I.start();
})();
