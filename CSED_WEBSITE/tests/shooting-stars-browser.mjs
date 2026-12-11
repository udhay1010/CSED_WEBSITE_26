import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const output = '.local-artifacts/shooting-stars';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
try {
  for (const [name, width, height] of [['desktop', 1536, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.shootingSamples = [];
      const stroke = CanvasRenderingContext2D.prototype.stroke;
      CanvasRenderingContext2D.prototype.stroke = function(...args) {
        if (this.canvas.classList.contains('shooting-stars')) {
          window.shootingSamples.push({ section: this.canvas.closest('#home, #about').id, alpha: this.globalAlpha, time: performance.now() });
        }
        return stroke.apply(this, args);
      };
    });
    await page.goto('http://127.0.0.1:5173');
    assert.equal(await page.locator('.shooting-stars').count(), 2);
    for (const section of ['home', 'about']) {
      if (section === 'about') await page.locator('#about').evaluate(element => element.scrollIntoView({ behavior: 'instant' }));
      await page.waitForFunction(section => window.shootingSamples.some(sample => sample.section === section && sample.alpha > 0.3), section, { timeout: 14000, polling: 50 });
      const layer = await page.locator(`#${section} .shooting-stars`).evaluate(canvas => ({
        pointerEvents: getComputedStyle(canvas).pointerEvents,
        zIndex: Number(getComputedStyle(canvas).zIndex),
        hidden: canvas.getAttribute('aria-hidden'),
      }));
      assert.deepEqual(layer, { pointerEvents: 'none', zIndex: 1, hidden: 'true' });
      await page.screenshot({ path: `${output}/${name}-${section}.png` });
    }
    const homeFrames = await page.evaluate(() => window.shootingSamples.filter(sample => sample.section === 'home').length);
    await page.waitForTimeout(1800);
    assert.equal(await page.evaluate(() => window.shootingSamples.filter(sample => sample.section === 'home').length), homeFrames, 'off-screen Home animation stops');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(100);
    const stopped = await page.evaluate(() => window.shootingSamples.length);
    await page.waitForTimeout(10000);
    assert.equal(await page.evaluate(() => window.shootingSamples.length), stopped, 'reduced motion cancels current and future shooting stars');
    assert.ok(await page.locator('#about .shooting-stars').evaluate(canvas => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      return !pixels.some((value, index) => index % 4 === 3 && value !== 0);
    }), 'reduced motion clears the trail');
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS: desktop/mobile shooting stars in Home and About, non-interactive background layers, off-screen pause, and reduced motion.');
} finally {
  await browser.close();
}
