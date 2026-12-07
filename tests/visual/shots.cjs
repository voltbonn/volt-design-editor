// Screenshots of the start page and the editor with every template, for before/after comparison.
// usage: node tests/visual/shots.js <base-url> <out-dir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [base = 'http://localhost:8000/', out = 'shots'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}

async function home(page) {
  await page.goto(base);
  await page.waitForFunction(() => document.body.dataset.view === 'home', null, { timeout: 30000 });
  await settle(page);
}

(async () => {
  const b = await chromium.launch();
  const runs = [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  ];
  for (const [name, opts] of runs) {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'Europe/Berlin' });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-01-15T10:00:00+01:00')); // design names carry the time
    page.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
    await home(page);
    await page.screenshot({ path: path.join(out, `${name}-home.png`), fullPage: true });
    const n = await page.evaluate(() => TEMPLATES.length);
    for (let i = 0; i < n; i++) {
      await home(page);
      await page.evaluate(async (i) => {
        await __volt.createDesign(await __volt.templateDoc(i));
      }, i);
      await page.waitForFunction(() => document.body.dataset.view !== 'home', null, { timeout: 20000 });
      await settle(page);
      await page.screenshot({ path: path.join(out, `${name}-tpl${String(i).padStart(2, '0')}.png`) });
    }
    await ctx.close();
  }
  await b.close();
})();
