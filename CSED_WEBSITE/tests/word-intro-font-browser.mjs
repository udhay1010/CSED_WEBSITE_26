import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.route('**/*.ttf*', async route => {
    await new Promise(resolve => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.addInitScript(() => {
    window.introFontDraws = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
      if (['C', 'S', 'E', 'D'].includes(text)) {
        window.introFontDraws.push({ text, ready: document.fonts.check(this.font, text), font: this.font });
      }
      return fillText.call(this, text, ...args);
    };
  });
  await page.goto('http://127.0.0.1:5173');
  await page.waitForFunction(() => window.introFontDraws.length >= 8);
  const draws = await page.evaluate(() => window.introFontDraws);
  assert.ok(draws.every(draw => draw.ready), `intro drew before its font loaded: ${JSON.stringify(draws.filter(draw => !draw.ready))}`);
  assert.equal(draws.length, 8, 'each letter is built once, without a font-ready redraw');
  await page.locator('.word-intro').waitFor({ state: 'detached', timeout: 8500 });
  console.log('PASS: delayed fonts never produce fallback lettering or a second glyph build.');
} finally {
  await browser.close();
}
