/* اختبارات قواعد قاعدة البيانات على Firebase Emulator (غير مُشغَّلة في بيئة التطوير هنا — شغّلها قبل النشر):
     cd firebase/tests && npm i && npx firebase emulators:exec --only database "npm test" --project demo-mrstore
   لازم تكون في جذر المشروع وفيه firebase.json (بيشاور على firebase/database.rules.json). */
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const RULES = fs.readFileSync(path.join(__dirname, '..', 'database.rules.json'), 'utf8');
const OWNER = 'mrstore010011@gmail.com';
let env;
const ctx = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).database();
const seed = async fn => env.withSecurityRulesDisabled(async c => fn(c.database()));
const order = (uid, key, items = { 0: { id: 2, name: 'x', price: 250, qty: 1 } }, extra = {}) => ({ id: 1, name: 'n', phone: '010', city: 'c', address: 'addr12', items, total: 250, status: 'pending', uid, customerAuthId: 'u@t.com', qtyByProduct: { 2: 1 }, qtyByVariant: { 2: { '|': 1 } }, ...extra });

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-mrstore', database: { rules: RULES } }); });
afterAll(async () => env.cleanup());
beforeEach(async () => { await env.clearDatabase(); await seed(db => db.ref().set({ products: { 2: { id: 2, name: 'p', price: 250 } }, inventory: { 2: { total: 3 } }, coupons: { SALE: { code: 'SALE', discount: 10 } }, orders: { oA: order('uidA', 'oA') }, staff: { uidStaffInv: { role: 'inventory' }, uidStaffOrd: { role: 'orders' } }, points: { uidA: { balance: 100 } } })); });

test('anonymous can read catalog but not orders', async () => {
  const anon = env.unauthenticatedContext().database();
  await assertSucceeds(anon.ref('products').get());
  await assertFails(anon.ref('orders').get());
});
test('customer reads own order, not others', async () => {
  const a = ctx('uidA', 'a@t.com'), b = ctx('uidB', 'b@t.com');
  await assertSucceeds(a.ref('orders/oA').get());
  await assertFails(b.ref('orders/oA').get());
  await assertSucceeds(a.ref('orders').orderByChild('uid').equalTo('uidA').get());
  await assertFails(a.ref('orders').get());                              // no listing of everyone's orders
});
test('customer cannot create an order for someone else or with non-pending status', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertFails(a.ref('orders/oX').set(order('uidB', 'oX')));
  await assertFails(a.ref('orders/oX').set(order('uidA', 'oX', undefined, { status: 'delivered' })));
});
test('atomic order + stock decrement succeeds; wrong decrement is rejected', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertSucceeds(a.ref().update({ 'orders/oN': order('uidA', 'oN'), 'inventory/2/total': 2, 'inventory/2/lastOrder': 'oN' }));
  await assertFails(a.ref().update({ 'orders/oM': order('uidA', 'oM'), 'inventory/2/total': 0, 'inventory/2/lastOrder': 'oM' }));   // took 2 for a 1-qty order
});
test('stock cannot be changed without an order of the same user', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertFails(a.ref('inventory/2/total').set(0));
  await assertFails(a.ref('inventory/2/total').set(99));
});
test('inventory staff can write stock but not change orders', async () => {
  const s = ctx('uidStaffInv', 's@t.com');
  await assertSucceeds(s.ref('inventory/2/total').set(10));
  await assertFails(s.ref('orders/oA/status').set('delivered'));
});
test('orders staff can change status; customers cannot (except cancel while pending)', async () => {
  await assertSucceeds(ctx('uidStaffOrd', 'o@t.com').ref('orders/oA/status').set('shipped'));
  const a = ctx('uidA', 'a@t.com');
  await assertSucceeds(a.ref('orders/oA/status').set('cancelled'));
  await seed(db => db.ref('orders/oA/status').set('shipped'));
  await assertFails(a.ref('orders/oA/status').set('cancelled'));
});
test('only owner (verified email) is admin; unverified owner email is not', async () => {
  await assertSucceeds(ctx('uidOwner', OWNER, true).ref('products/9').set({ id: 9, name: 'n', price: 1 }));
  await assertFails(ctx('uidFake', OWNER, false).ref('products/9').set({ id: 9, name: 'n', price: 1 }));
  await assertFails(ctx('uidA', 'a@t.com').ref('products/9').set({ id: 9, name: 'n', price: 1 }));
});
test('staff registry is private; users cannot grant themselves roles', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertFails(a.ref('staff').get());
  await assertFails(a.ref('staff/uidA').set({ role: 'owner' }));
  await assertSucceeds(a.ref('staff/uidA').get());
});
test('points: customer can only spend them together with their own order', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertFails(a.ref('points/uidA/balance').set(1000));
  await assertSucceeds(a.ref().update({ 'orders/oP': order('uidA', 'oP', undefined, { pointsUsed: 40 }), 'points/uidA/balance': 60, 'points/uidA/lastOrder': 'oP' }));
});
test('coupons: single code readable, list is not', async () => {
  const a = ctx('uidA', 'a@t.com');
  await assertSucceeds(a.ref('coupons/SALE').get());
  await assertFails(a.ref('coupons').get());
});
test('passwordHash can never be written to users', async () => {
  await assertFails(ctx('uidA', 'a@t.com').ref('users/uidA').set({ name: 'x', passwordHash: 'h' }));
});
test('activity log is append-only', async () => {
  const o = ctx('uidOwner', OWNER);
  await assertSucceeds(o.ref('activityLog/l1').set({ ts: 1, action: 'x' }));
  await assertFails(o.ref('activityLog/l1').set({ ts: 2, action: 'y' }));
});
