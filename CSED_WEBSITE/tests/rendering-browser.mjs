import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.TEST_URL || 'http://127.0.0.1:5174';
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.renderingWork = { events: 0, earthPoints: 0, earthMaxPoints: 0 };
      for (const Type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
        if (!Type) continue;
        for (const method of ['drawArrays', 'drawElements']) {
          const original = Type.prototype[method];
          Type.prototype[method] = function (...args) {
            if (this.canvas.closest('#events')) window.renderingWork.events++;
            else if (args[0] === this.POINTS) {
              const count = method === 'drawArrays' ? args[2] : args[1];
              window.renderingWork.earthPoints += count;
              window.renderingWork.earthMaxPoints = Math.max(window.renderingWork.earthMaxPoints, count);
            }
            return original.apply(this, args);
          };
        }
      }
    });
    await page.goto(url);
    await page.waitForTimeout(2400);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const sample = async () => {
      await page.evaluate(() => { window.renderingWork = { events: 0, earthPoints: 0, earthMaxPoints: 0 }; });
      await page.waitForTimeout(400);
      return page.evaluate(() => ({ ...window.renderingWork }));
    };
    const expectAnimating = async () => {
      await page.evaluate(() => { window.renderingWork.events = 0; });
      await page.waitForFunction(() => window.renderingWork.events > 36, null, { timeout: 10000 });
    };
    const navigate = async id => {
      await page.mouse.wheel(0, 1);
      await page.evaluate(id => {
        window.scrollTo({ top: scrollY + document.getElementById(id).getBoundingClientRect().top - 80, behavior: 'instant' });
      }, id);
      await page.waitForTimeout(350);
    };
    const home = await sample();
    assert.equal(home.events, 0, 'offscreen Events must not render on Home');
    assert.ok(home.earthMaxPoints >= (width < 768 ? 10000 : 40000), 'the original Earth particle detail is retained');
    await navigate('about');
    const about = await sample();
    assert.equal(about.events, 0, 'offscreen Events must not render on About');
    assert.ok(about.earthPoints > 0 && about.earthMaxPoints < 2000, 'About submits the sparse stars, not the dissolved Earth');
    await navigate('events');
    await expectAnimating();
    assert.equal(+(await page.locator('#events [data-story-content]').evaluate(element => getComputedStyle(element).opacity)), 1);
    const bounds = await page.locator('#events canvas').boundingBox();
    for (const y of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      for (const x of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        if (await page.getByRole('dialog').count()) break;
        const pointY = bounds.y + bounds.height * y;
        if (pointY <= 90 || pointY >= height - 40) continue;
        await page.mouse.click(bounds.x + bounds.width * x, pointY);
        await page.waitForTimeout(40);
      }
      if (await page.getByRole('dialog').count()) break;
    }
    assert.equal(await page.getByRole('dialog').count(), 1, 'cards still open their reader');
    // Let the queued hover/resize frame finish before measuring steady-state pause.
    await page.waitForTimeout(500);
    assert.equal((await sample()).events, 0, 'the covered sphere pauses while reading');
    assert.equal(await page.evaluate(() => document.documentElement.style.overflow), 'hidden');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    await expectAnimating();
    await navigate('board');
    assert.equal((await sample()).events, 0, 'Events stops rendering after leaving its section');
    const previous = page.getByRole('radio', { name: '2025', exact: true });
    await previous.scrollIntoViewIfNeeded();
    await previous.click();
    await page.waitForFunction(() => document.querySelector('#board-title').textContent.includes('Who paved the path?'));
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}: offscreen pause, Earth ${home.earthMaxPoints} points, About ${about.earthMaxPoints} points, reader, resume and dynamic Board`);
    await page.close();
  }
} finally {
  await browser.close();
}
