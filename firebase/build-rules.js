#!/usr/bin/env node
/* يولّد database.rules.json من تعريفات واضحة (عشان نتجنب تكرار تعبيرات طويلة بالإيد).
   التشغيل:  node build-rules.js            → يكتب database.rules.json
   الإعدادات في الأعلى: STRICT_* مقفولة افتراضياً (فعّلها بعد ترحيل البيانات واختبار القواعد). */
const fs = require('fs'), path = require('path');

const OWNER_EMAILS = ['mrstore010011@gmail.com', 'mohandalamary806@gmail.com'];   // نفس emails الموجودة في www/mr-core.js
const STRICT_PRICES = false;   // true = القاعدة بتتحقق إن سعر كل صنف في الطلب = سعر المنتج الحالي (محتاج ترحيل المنتجات لسجلات بمفتاح id)
const STRICT_COUPONS = false;  // true = القاعدة بتتحقق إن نسبة الخصم في الطلب = نسبة الكوبون الفعلية

/* ---------- تعبيرات الصلاحيات ---------- */
const verified = 'auth.token.email_verified === true';
const ownerEmail = '(' + verified + ' && (' + OWNER_EMAILS.map(e => `auth.token.email === '${e}'`).join(' || ') + '))';
const role = r => `root.child('staff').child(auth.uid).child('role').val() === '${r}'`;
const isOwner = `(auth != null && (${ownerEmail} || ${role('owner')}))`;
const isManager = `(auth != null && (${ownerEmail} || ${role('owner')} || ${role('manager')}))`;
const canOrders = `(auth != null && (${ownerEmail} || ${role('owner')} || ${role('manager')} || ${role('orders')}))`;
const canInventory = `(auth != null && (${ownerEmail} || ${role('owner')} || ${role('manager')} || ${role('inventory')}))`;
const canSupport = `(auth != null && (${ownerEmail} || ${role('owner')} || ${role('manager')} || ${role('support')} || ${role('orders')}))`;
const canReviews = `(auth != null && (${ownerEmail} || ${role('owner')} || ${role('manager')} || ${role('support')}))`;
const isStaff = `(auth != null && (${ownerEmail} || root.child('staff').child(auth.uid).exists()))`;
const signedIn = 'auth != null';
/* صاحب الطلب: بالـ uid (الطلبات الجديدة) أو بالإيميل الموثق (الطلبات القديمة قبل ربط الـ uid) */
const ownsOrderParent = `(data.parent().child('uid').val() === auth.uid || (${verified} && data.parent().child('customerAuthId').val() === auth.token.email))`;
/* مفتاح الإيميل القديم (userProfiles/{emailKey}) = الإيميل بعد استبدال . و @ */
const emailKeyOfToken = `auth.token.email.replace('.', '_').replace('@', '__at__')`;
const legacyOwner = k => `(auth != null && ${verified} && auth.token.email != null && ${k} === ${emailKeyOfToken})`;

/* ---------- العقد ---------- */
const rules = {
  rules: {
    '.read': false,
    '.write': false,

    /* ===== كتالوج عام ===== */
    products: {
      '.read': true,
      '.indexOn': ['sortOrder'],
      '$pid': {
        '.write': isManager,
        '.validate': "newData.hasChildren(['name','price']) && newData.child('price').isNumber() && newData.child('price').val() >= 0"
      }
    },
    banner: { '.read': true, '.write': isManager },
    flashSale: { '.read': true, '.write': isManager },
    /* إعدادات المتجر (شحن/نقاط/سياسات/صفوف الرئيسية/دليل المقاسات): قراءة عامة، كتابة المدير */
    settings: { '.read': true, '.write': isManager },
    productStats: { '.read': true, '$pid': { '.write': canOrders } },
    watchers: { '$pid': { '$uid': { '.write': `${signedIn} && $uid === auth.uid` } } },
    cartMeta: { '$uid': { '.read': `${signedIn} && $uid === auth.uid`, '.write': `${signedIn} && $uid === auth.uid` } },
    productLikes: {
      '.read': true,
      '$pid': { '.write': signedIn, '.validate': "newData.isNumber() && newData.val() >= 0 && (!data.exists() || (newData.val() - data.val() <= 1 && data.val() - newData.val() <= 1))" }
    },

    /* ===== المخزون =====
       الإدارة: كتابة كاملة. العميل: ينقص الكمية فقط وبالتزامن مع طلب بتاعه في نفس العملية الذرية
       (الخصم لازم = كمية الطلب بالظبط، والكمية السابقة لازم تفضل زي ما قرأها العميل → مفيش بيع زيادة). */
    inventory: {
      '.read': true,
      '$pid': {
        '.write': canInventory,
        total: {
          '.write': `${signedIn} && data.isNumber() && newData.isNumber() && newData.val() >= 0 && newData.parent().child('lastOrder').isString() && ` +
            `newData.parent().parent().parent().child('orders').child(newData.parent().child('lastOrder').val()).child('uid').val() === auth.uid && ` +
            `data.val() - newData.val() === newData.parent().parent().parent().child('orders').child(newData.parent().child('lastOrder').val()).child('qtyByProduct').child($pid).val()`
        },
        lastOrder: {
          '.write': `${signedIn} && newData.isString() && newData.parent().parent().parent().child('orders').child(newData.val()).child('uid').val() === auth.uid && !root.child('orders').child(newData.val()).exists()`
        },
        v: {
          '$vk': {
            '.write': `${signedIn} && data.isNumber() && newData.isNumber() && newData.val() >= 0 && newData.parent().parent().child('lastOrder').isString() && ` +
              `data.val() - newData.val() === newData.parent().parent().parent().parent().child('orders').child(newData.parent().parent().child('lastOrder').val()).child('qtyByVariant').child($pid).child($vk).val()`
          }
        }
      }
    },
    inventoryLog: {
      '.read': canInventory,
      '.indexOn': ['ts'],
      '$id': { '.write': `!data.exists() && (${canInventory} || (${signedIn} && newData.child('reason').val() === 'order' && newData.child('by').val() === auth.uid))` }
    },

    /* ===== الطلبات ===== */
    orders: {
      /* قراءة القائمة: الموظفين، أو استعلام العميل عن طلباته هو بس */
      '.read': `${canOrders} || (${canSupport}) || (${signedIn} && query.orderByChild === 'uid' && query.equalTo === auth.uid) || ` +
               `(${signedIn} && ${verified} && query.orderByChild === 'customerAuthId' && query.equalTo === auth.token.email)`,
      '.indexOn': ['uid', 'customerAuthId', 'id'],
      '$oid': {
        /* !data.exists(): بيسمح بفحص "هل الطلب ده اتحفظ؟" (منع التكرار) من غير ما يكشف أي بيانات */
        '.read': `!data.exists() || data.child('uid').val() === auth.uid || (${verified} && data.child('customerAuthId').val() === auth.token.email)`,
        /* إنشاء: العميل بس، بملكيته، بحالة pending، وبمعرّف جديد (مفيش تعديل لطلب موجود) */
        '.write': `${canOrders} || (${signedIn} && !data.exists() && newData.exists() && newData.child('uid').val() === auth.uid && newData.child('status').val() === 'pending')`,
        '.validate': "newData.hasChildren(['id','name','phone','city','address','items','total','status']) && newData.child('total').isNumber() && newData.child('total').val() >= 0 && newData.child('name').isString() && newData.child('name').val().length <= 100 && newData.child('address').val().length <= 300",
        /* العميل: إلغاء طلبه وهو pending بس + طلب استبدال/استرجاع بعد التسليم */
        status: { '.write': `${canOrders} || (${signedIn} && ${ownsOrderParent} && data.val() === 'pending' && newData.val() === 'cancelled')` },
        cancelledAt: { '.write': `${signedIn} && ${ownsOrderParent} && data.parent().child('status').val() === 'pending'` },
        cancelledBy: { '.write': `${signedIn} && ${ownsOrderParent} && data.parent().child('status').val() === 'pending'` },
        cancelledTs: { '.write': `${signedIn} && ${ownsOrderParent} && data.parent().child('status').val() === 'pending'` },
        returnRequest: {
          '.write': `${canSupport} || (${signedIn} && ${ownsOrderParent} && data.parent().child('status').val() === 'delivered' && !data.exists())`
        },
        'items': { '$i': STRICT_PRICES ? {
          '.validate': "newData.child('price').val() === root.child('products').child(newData.child('id').val() + '').child('price').val() && newData.child('qty').isNumber() && newData.child('qty').val() > 0"
        } : { '.validate': "newData.child('qty').isNumber() && newData.child('qty').val() > 0 && newData.child('qty').val() <= 50" } }
      }
    },

    /* ===== الكوبونات: قراءة كوبون بكوده بس (مفيش تعداد)، والإدارة بتكتب ===== */
    coupons: { '.read': `${canOrders} || ${isManager}`, '$code': { '.read': true, '.write': isManager } },
    couponUsage: {
      '.read': isManager,
      '$code': { '$ukey': {
        '.read': `${signedIn} && $ukey === auth.uid`,
        '.write': `${signedIn} && $ukey === auth.uid && newData.isNumber() && (!data.exists() ? newData.val() === 1 : newData.val() === data.val() + 1)`
      } }
    },

    /* ===== التقييمات ===== */
    reviews: {
      '.read': true, '.indexOn': ['prodId'],
      '$rid': {
        '.write': `${canReviews} || (${signedIn} && ((!data.exists() && newData.child('uid').val() === auth.uid) || (data.exists() && (data.child('uid').val() === auth.uid || (${verified} && data.child('userEmail').val() === auth.token.email)))))`,
        '.validate': "newData.child('rating').isNumber() && newData.child('rating').val() >= 1 && newData.child('rating').val() <= 5 && newData.child('text').isString() && newData.child('text').val().length <= 600 && newData.child('id').isNumber()"
      }
    },
    /* تعليقات المنتجات: comments/{productId}/{commentKey}. صاحب التعليق يعدّل النص ويحذفه؛ الرد من الإدارة بس. */
    comments: {
      '$pid': {
        '.read': true,
        '$cid': {
          '.write': `${canReviews} || (${signedIn} && ((!data.exists() && newData.child('uid').val() === auth.uid && !newData.hasChild('reply')) || (data.exists() && !newData.exists() && (data.child('uid').val() === auth.uid || (${verified} && data.child('userEmail').val() === auth.token.email)))))`,
          '.validate': "newData.child('text').isString() && newData.child('text').val().length > 0 && newData.child('text').val().length <= 300 && newData.child('ts').isNumber()",
          text: { '.write': `${signedIn} && (data.parent().child('uid').val() === auth.uid || (${verified} && data.parent().child('userEmail').val() === auth.token.email)) && newData.isString() && newData.val().length <= 300` },
          edited: { '.write': `${signedIn} && (data.parent().child('uid').val() === auth.uid || (${verified} && data.parent().child('userEmail').val() === auth.token.email))` },
          reply: { '.write': canReviews }
        }
      }
    },
    siteReviews: {
      '.read': true,
      '$rid': { '.write': `${canReviews} || (${signedIn} && ((!data.exists()) || data.child('uid').val() === auth.uid || (${verified} && data.child('userEmail').val() === auth.token.email)))`, '.validate': "newData.child('text').isString() && newData.child('text').val().length <= 600" }
    },

    /* ===== المستخدمين (مفتاحهم uid؛ المفتاح القديم بالإيميل قراءة فقط للترحيل) ===== */
    users: {
      '.read': isStaff, '.indexOn': ['email'],
      '$k': {
        '.read': `${signedIn} && ($k === auth.uid || ${legacyOwner('$k')})`,
        '.write': `${signedIn} && $k === auth.uid`,
        '.validate': "!newData.hasChild('passwordHash')"
      }
    },
    userProfiles: {
      '$k': {
        '.read': `${signedIn} && ($k === auth.uid || ${legacyOwner('$k')}) || ${isStaff}`,
        '.write': `${signedIn} && $k === auth.uid`
      }
    },
    userCarts: { '$k': { '.read': `${signedIn} && ($k === auth.uid || ${legacyOwner('$k')})`, '.write': `${signedIn} && $k === auth.uid` } },
    addresses: { '$uid': { '.read': `${signedIn} && $uid === auth.uid`, '.write': `${signedIn} && $uid === auth.uid` } },
    /* النقاط: الإدارة بس بتمنح. العميل يقدر ينقّص رصيده بس بالتزامن مع طلب بتاعه (الخصم = pointsUsed في الطلب بالظبط). */
    points: {
      '$uid': {
        '.read': `${signedIn} && $uid === auth.uid || ${canOrders}`,
        '.write': canOrders,
        balance: {
          '.write': `${signedIn} && $uid === auth.uid && data.isNumber() && newData.isNumber() && newData.val() >= 0 && newData.parent().child('lastOrder').isString() && ` +
            `newData.parent().parent().parent().child('orders').child(newData.parent().child('lastOrder').val()).child('uid').val() === auth.uid && ` +
            `data.val() - newData.val() === newData.parent().parent().parent().child('orders').child(newData.parent().child('lastOrder').val()).child('pointsUsed').val()`
        },
        lastOrder: {
          '.write': `${signedIn} && $uid === auth.uid && newData.isString() && newData.parent().parent().parent().child('orders').child(newData.val()).child('uid').val() === auth.uid && !root.child('orders').child(newData.val()).exists()`
        }
      }
    },
    takenNames: {
      '.read': false,
      '$n': {
        '.read': true,
        '.write': `${signedIn} && (!data.exists() || data.val() === auth.uid || data.val() === auth.token.email) && (!newData.exists() || newData.val() === auth.uid)`
      }
    },

    /* ===== الدعم ===== */
    tickets: {
      '.read': `${canSupport} || (${signedIn} && query.orderByChild === 'uid' && query.equalTo === auth.uid)`,
      '.indexOn': ['uid', 'createdAt'],
      '$tid': {
        '.read': `data.child('uid').val() === auth.uid`,
        '.write': `${canSupport} || (${signedIn} && ((!data.exists() && newData.child('uid').val() === auth.uid) || (data.exists() && data.child('uid').val() === auth.uid)))`,
        '.validate': "newData.child('message').isString() && newData.child('message').val().length <= 1500"
      }
    },

    /* ===== الإدارة ===== */
    staff: { '.read': isOwner, '$uid': { '.read': `${signedIn} && $uid === auth.uid`, '.write': isOwner } },
    activityLog: {
      '.read': isManager, '.indexOn': ['ts'],
      '$id': { '.write': `${isStaff} && !data.exists()` }   /* إضافة فقط — مفيش تعديل ولا حذف */
    },
    fcmTokens: { '$uid': { '.read': `${signedIn} && $uid === auth.uid`, '.write': `${signedIn} && $uid === auth.uid` } }
  }
};

fs.writeFileSync(path.join(__dirname, 'database.rules.json'), JSON.stringify(rules, null, 2) + '\n');
console.log('wrote database.rules.json (STRICT_PRICES=%s, STRICT_COUPONS=%s)', STRICT_PRICES, STRICT_COUPONS);
