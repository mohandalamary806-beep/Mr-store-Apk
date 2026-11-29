const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const MOCK = fs.readFileSync(path.join(__dirname, 'fbmock.js'), 'utf8');
async function launch(root, opts = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
  if (opts.rules) {
    const { makeSim } = require('./rulesim');
    const sim = makeSim(require('../firebase/database.rules.json'));
    await page.exposeFunction('__rsWrite', (tree, updates, auth) => { try { return sim.checkWrite(JSON.parse(tree), JSON.parse(updates), JSON.parse(auth)); } catch (e) { return 'SIM ERROR ' + e.message; } });
    await page.exposeFunction('__rsRead', (tree, path, auth, query) => { try { return sim.checkRead(JSON.parse(tree), path, JSON.parse(auth), JSON.parse(query)); } catch (e) { return 'SIM ERROR ' + e.message; } });
    await page.addInitScript(() => { window.__RULES_ON = true; });
  }
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('file://')) return route.continue();
    if (/gstatic\.com\/firebasejs\/8\.10\.1\/firebase-app\.js/.test(url)) return route.fulfill({ contentType: 'application/javascript', body: MOCK });
    if (/gstatic\.com\/firebasejs\/8\.10\.1\/firebase-(database|auth|messaging|storage)\.js/.test(url)) return route.fulfill({ contentType: 'application/javascript', body: '/* mock: provided by app script */' });
    return route.abort();
  });
  return { browser, ctx, page, errors };
}
const fileUrl = (root, f) => 'file://' + path.join(root, 'www', f);
module.exports = { launch, fileUrl };
