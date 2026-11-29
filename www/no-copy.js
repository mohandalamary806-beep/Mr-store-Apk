/* MR Store — حماية خفيفة وواضحة الهدف:
   - منع قائمة "حفظ الصورة" بالضغط المطوّل وسحب الصور.
   - منع تحديد النص على عناصر الواجهة فقط (أزرار/تنقل) عشان الضغط ميعملش تحديد بالغلط.
   النصوص المهمة (رقم الطلب، كود الخصم، العنوان، الوصف، الفاتورة) قابلة للتحديد والنسخ — ده مهم لسهولة الاستخدام وإمكانية الوصول. */
(function () {
  'use strict';
  var CHROME = 'button, nav, .bottom-nav, .btn, .icon-btn, .filter-tab, [role="button"]';
  var IMAGES = 'img, picture, .product-img, .pd-thumb';
  function within(node, sel) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest && el.closest(sel));
  }
  document.addEventListener('contextmenu', function (e) { if (within(e.target, IMAGES)) e.preventDefault(); }, true);
  document.addEventListener('dragstart', function (e) { if (within(e.target, IMAGES + ', a')) e.preventDefault(); }, true);
  document.addEventListener('selectstart', function (e) { if (within(e.target, CHROME)) e.preventDefault(); }, true);
})();
