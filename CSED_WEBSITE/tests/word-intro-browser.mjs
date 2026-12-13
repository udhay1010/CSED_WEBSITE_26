import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const output = '.local-artifacts/word-intro';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [], results = [];
try {
  for (const [name, width, height] of [['desktop', 1536, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text()); });
    await page.addInitScript(() => {
      window.introFrames = [];
      window.introInk = [];
      window.introWords = new Set();
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(...args) {
        if (this.canvas.closest('.word-intro') && window.introStartTime === undefined) window.introStartTime = performance.now();
        return drawImage.apply(this, args);
      };
      new MutationObserver(() => {
        if (window.introStartTime !== undefined && window.introEndTime === undefined && !document.querySelector('.word-intro')) window.introEndTime = performance.now();
      }).observe(document, { childList: true, subtree: true });
      window.introDirections = { curved: 0, vertical: 0 };
      const measureText = CanvasRenderingContext2D.prototype.measureText;
      CanvasRenderingContext2D.prototype.measureText = function(text) {
        if (['community', 'inclusion', 'listen', 'question', 'learn', 'build', 'impact', 'social entrepreneurship'].includes(text)) window.introWords.add(text);
        return measureText.call(this, text);
      };
      const rotate = CanvasRenderingContext2D.prototype.rotate;
      CanvasRenderingContext2D.prototype.rotate = function(angle) {
        if (Math.abs(Math.cos(angle)) < 0.1) window.introDirections.vertical++;
        else if (Math.abs(Math.sin(angle)) > 0.15) window.introDirections.curved++;
        return rotate.call(this, angle);
      };
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
        if (['C', 'S', 'E', 'D'].includes(text)) window.introInk.push({ letter: text, color: this.fillStyle });
        if (['community', 'inclusion', 'listen', 'question', 'learn', 'build', 'impact', 'social entrepreneurship'].includes(text)) window.introWords.add(text);
        return fillText.call(this, text, ...args);
      };
      const sample = time => {
        const canvas = document.querySelector('.word-intro canvas');
        const pageScale = Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-page-scale')) || 1;
        const copy = Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-copy')) || 0;
        const earthBottom = document.querySelector('[data-globe-stage]')?.getBoundingClientRect().bottom;
        const earthCanvasBottom = document.querySelector('[data-globe-stage] canvas')?.getBoundingClientRect().bottom;
        const earthOpacity = Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-earth')) || 0;
        window.introFrames.push({ time: performance.now(), y: scrollY, active: !!canvas, zoom: Number(canvas?.dataset.zoom || 0), wordOpacity: Number(canvas?.dataset.opacity || 0), copy, earthOpacity, earthBottom, earthCanvasBottom, pageScale, pending: !!document.documentElement.dataset.wordIntro });
        if (time < 10000) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const scene = () => page.evaluate(async () => {
      const resources = performance.getEntriesByType('resource');
      const { _roots } = await import(resources.find(entry => entry.name.includes('/@react-three_fiber.js')).name);
      const root = _roots.get(document.querySelector('[data-globe-stage] canvas')).store.getState();
      let spin, outer;
      const ids = [];
      root.scene.traverse(object => {
        if (object.isPoints && object.geometry.getAttribute('aSize')) { spin = object.parent; outer = spin.parent.parent; ids.push(object.geometry.uuid); }
      });
      return { ids, yaw: spin.rotation.y, pose: [outer.position.x, outer.position.y, outer.scale.x], canvas: document.querySelector('[data-globe-stage] canvas').testMarker };
    });
    await page.goto('http://127.0.0.1:5173');
    await page.locator('.word-intro canvas').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Skip opening animation' }).count(), 0);
    await page.evaluate(() => { document.querySelector('[data-globe-stage] canvas').testMarker = 'persistent'; });
    const before = await scene();
    assert.equal(await page.locator('.hero-actions').evaluate(element => getComputedStyle(element).visibility), 'hidden');
    assert.equal(await page.locator('[data-site-content]').evaluate(element => getComputedStyle(element).opacity), '0', 'landing copy waits for the word animation');
    assert.deepEqual(await page.locator('.word-intro').evaluate(element => ({
      background: getComputedStyle(element).backgroundColor,
      veil: getComputedStyle(element, '::before').content,
      earth: getComputedStyle(document.querySelector('[data-globe-stage]')).opacity,
    })), { background: 'rgba(0, 0, 0, 0)', veil: 'none', earth: '0' }, 'transparent intro keeps Earth hidden until the hero reveal');
    assert.deepEqual(await page.locator('.word-intro').evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return [bounds.width, bounds.height];
    }), [width, height], 'intro fills the viewport independently of the landing content');
    await page.screenshot({ path: `${output}/${name}-start.png` });
    await page.waitForFunction(() => Number(document.querySelector('.word-intro canvas')?.dataset.words) > 0.95);
    const zoom = await page.locator('.word-intro canvas').evaluate(canvas => Number(canvas.dataset.zoom));
    assert.ok(zoom > 1.2);
    await page.screenshot({ path: `${output}/${name}-words.png` });
    await page.waitForFunction(() => Number(document.querySelector('.word-intro canvas')?.dataset.zoom) > 3);
    await page.screenshot({ path: `${output}/${name}-portal.png` });
    await page.waitForFunction(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-copy')) > 0.2);
    assert.ok(await page.locator('.word-intro canvas').evaluate(canvas => Number(canvas.dataset.opacity) > 0.1), 'hero fades in while CSED is still visible');
    await page.screenshot({ path: `${output}/${name}-handoff.png` });
    await page.locator('.word-intro').waitFor({ state: 'detached', timeout: 2500 });
    const after = await scene();
    assert.deepEqual(after.ids, before.ids, 'the existing Earth geometry is never replaced');
    assert.deepEqual(after.pose, before.pose, 'intro never moves or rescales Earth');
    assert.equal(after.canvas, 'persistent');
    assert.ok(after.yaw > before.yaw && after.yaw - before.yaw < 0.26, 'Earth keeps its existing rotation speed and Asia-facing orientation');
    const evidence = await page.evaluate(() => {
      const frames = window.introFrames;
      const first = { time: window.introStartTime };
      const last = { time: window.introEndTime };
      const style = getComputedStyle(document.documentElement);
      const zoomFrames = frames.filter(frame => frame.active && frame.zoom > 0);
      const zooms = zoomFrames.map(frame => frame.zoom);
      const rates = zoomFrames.slice(6).map((frame, index) => Math.log(frame.zoom / zoomFrames[index].zoom) * 1000 / (frame.time - zoomFrames[index].time));
      const scales = frames.filter(frame => frame.active).map(frame => frame.pageScale);
      return { duration: last.time - first.time, forwardOnly: zooms.every((zoom, index) => index === 0 || zoom >= zooms[index - 1]), maxZoom: Math.max(...zooms), maxZoomRate: Math.max(...rates), landingZoomsIn: Math.min(...scales) < 0.9 && Math.max(...scales) > 0.99 && scales.every((scale, index) => index === 0 || scale >= scales[index - 1]), allTop: frames.every(frame => frame.y === 0), ink: window.introInk, red: style.getPropertyValue('--red').trim(), neutral: style.getPropertyValue('--white').trim(), words: [...window.introWords], overflow: document.documentElement.scrollWidth > innerWidth };
    });
    assert.ok(evidence.duration <= 6250 && evidence.duration >= 6000, `intro takes 6–6.25 seconds (measured ${evidence.duration}ms)`);
    assert.ok(await page.evaluate(() => window.introFrames.every(frame => !frame.active || Math.abs(frame.earthOpacity - frame.copy) < 0.001)), 'Earth and hero copy reveal together throughout the intro');
    assert.ok(evidence.allTop && !evidence.overflow);
    assert.ok(evidence.forwardOnly && evidence.maxZoom > 10, 'camera-like movement goes through the text and never zooms back out');
    assert.ok(evidence.maxZoomRate < 2.2, 'zoom accelerates continuously without the late rush through the letters');
    assert.ok(evidence.landingZoomsIn, 'landing moves forward from behind the text');
    assert.ok(await page.evaluate(() => {
      const overlap = window.introFrames.filter(frame => frame.active && frame.copy > 0.01 && frame.wordOpacity > 0.01);
      const duration = overlap.at(-1).time - overlap[0].time;
      return duration > 1650 && duration < 2100 && overlap.every(frame => Math.abs(frame.copy + frame.wordOpacity - 1) < 0.01);
    }), 'CSED and hero crossfade together during the final 2 seconds');
    assert.ok(await page.evaluate(() => window.introFrames.every(frame => !frame.active || frame.copy < 0.05 || Math.abs(frame.earthBottom - innerHeight) < 1)), 'Earth remains anchored to the viewport bottom throughout the reveal');
    assert.ok(await page.evaluate(() => window.introFrames.every(frame => !frame.active || frame.copy < 0.05 || Math.abs(frame.earthCanvasBottom - innerHeight) < 1)), 'the renderer does not double-scale or clip its canvas during the reveal');
    assert.equal(await page.locator('[data-site-content]').evaluate(element => getComputedStyle(element).transform), 'none', 'landing resolves to its unchanged layout');
    assert.ok(evidence.ink.some(ink => ink.letter === 'D' && ink.color === evidence.red));
    assert.ok(evidence.ink.some(ink => ink.letter === 'C' && ink.color === evidence.neutral));
    assert.equal(evidence.words.length, 8);
    assert.ok(await page.evaluate(() => window.introDirections.curved > 50 && window.introDirections.vertical > 50), 'words follow curves and vertical letter strokes');
    assert.equal(await page.locator('#hero-title').textContent(), 'CSED');
    assert.equal(await page.locator('.hero-actions').evaluate(element => getComputedStyle(element).visibility), 'visible');
    await page.screenshot({ path: `${output}/${name}-settled.png` });
    await page.evaluate(() => document.getElementById('events').scrollIntoView({ behavior: 'instant' }));
    await page.reload();
    await page.locator('.word-intro').waitFor();
    assert.equal(await page.evaluate(() => scrollY), 0, 'normal reload returns to Home before replaying');
    await page.locator('.word-intro').waitFor({ state: 'detached', timeout: 8500 });
    assert.ok(await page.evaluate(() => window.introFrames.every(frame => frame.y === 0)), 'normal reload stays at top throughout the complete intro');
    await page.screenshot({ path: `${output}/${name}-reload-settled.png` });
    await page.reload();
    await page.locator('.word-intro').waitFor();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.word-intro').count(), 1, 'Escape does not cancel the animation');
    await page.locator('.word-intro').waitFor({ state: 'detached', timeout: 8500 });
    await page.reload();
    await page.locator('.word-intro').waitFor();
    await page.mouse.wheel(0, 200);
    await page.locator('.word-intro').waitFor({ state: 'detached' });
    await page.waitForTimeout(250);
    assert.ok(await page.evaluate(() => scrollY > 0), 'intro never traps native scrolling');
    await page.goto('http://127.0.0.1:5173/?deep=1#about');
    assert.equal(await page.locator('.word-intro').count(), 0, 'fresh section links bypass the intro');
    assert.ok(await page.locator('#about').evaluate(element => Math.abs(element.getBoundingClientRect().top - 80) < 2));
    await page.reload();
    await page.locator('.word-intro').waitFor();
    assert.equal(await page.evaluate(() => scrollY), 0, 'hash reload preserves the existing start-at-top rule');
    assert.ok(page.url().endsWith('#about'));
    await page.keyboard.press('Tab');
    await page.locator('.word-intro').waitFor({ state: 'detached' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    assert.equal(await page.locator('.word-intro').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-word-intro')), false);
    assert.equal(await page.locator('[data-globe-stage]').evaluate(element => getComputedStyle(element).opacity), '1');
    await page.screenshot({ path: `${output}/${name}-reduced.png` });
    results.push({ name, ...evidence });
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log('PASS: desktop/mobile 6.2-second word zoom, overlapping hero crossfade with synchronized Earth, no Earth cutoff, reload/top/hash behavior, native scroll and reduced motion.');
} finally { await browser.close(); }
