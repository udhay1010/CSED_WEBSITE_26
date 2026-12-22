import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const output = '.local-artifacts/hero-scroll';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [], results = [];
try {
  for (const [name, width, height] of [['desktop', 1536, 1024], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173');
    await page.waitForFunction(async () => (await import('/src/store/introStore.js')).useIntroStore.getState().globeReady);
    await page.waitForTimeout(1800);
    await page.evaluate(async () => {
      document.documentElement.style.scrollBehavior = 'auto';
      const { _roots } = await import(performance.getEntriesByType('resource').find(resource => resource.name.includes('/@react-three_fiber.js')).name);
      window.heroScrollRoot = _roots.get(document.querySelector('[data-globe-stage] canvas')).store;
    });
    const metrics = () => page.evaluate(() => {
      const title = document.querySelector('#hero-title').getBoundingClientRect();
      const nav = document.querySelector('nav').getBoundingClientRect();
      const details = document.querySelector('.hero-details');
      let dimming;
      window.heroScrollRoot.getState().scene.traverse(object => { if (object.isPoints && object.material.uniforms.uCopyOpacity) dimming = object.material.uniforms.uCopyOpacity.value; });
      const rect = details.getBoundingClientRect();
      return { detailsTop: rect.top, detailsBottom: rect.bottom, y: scrollY, titleBottom: title.bottom, navbarBottom: nav.bottom, navbarHeight: nav.height, opacity: Number(getComputedStyle(details).opacity), inert: details.inert, dimming };
    });
    const scroll = async y => {
      await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(100);
      return metrics();
    };
    const initial = await metrics();
    const aboutTop = await page.locator('#about').evaluate(el => el.getBoundingClientRect().top + scrollY);
    const atProgress = p => aboutTop - height + p * (height - 80);
    await scroll(atProgress(0.2));
    const tint = await page.evaluate(async () => {
      const { getGlobeScreenEllipse } = await import('/src/scene/Particles/particleConfig.js');
      const root = window.heroScrollRoot.getState(), atmosphere = root.scene.getObjectByName('globe-atmosphere');
      const gl = root.gl.getContext(), count = gl.drawingBufferWidth * gl.drawingBufferHeight * 4;
      const withRim = new Uint8Array(count), withoutRim = new Uint8Array(count);
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, withRim);
      atmosphere.visible = false;
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, withoutRim);
      atmosphere.visible = true;
      const outer = root.scene.children[0];
      const earth = getGlobeScreenEllipse(innerWidth, innerHeight, { radius: outer.scale.x, y: outer.position.y }), ratio = gl.drawingBufferWidth / innerWidth;
      let interiorRed = 0, rimRed = 0, interiorPixels = 0;
      for (let i = 0; i < count; i += 4) {
        const pixel = i / 4, x = (pixel % gl.drawingBufferWidth) / ratio, y = innerHeight - Math.floor(pixel / gl.drawingBufferWidth) / ratio;
        const inside = ((x - earth.x) / earth.radiusX) ** 2 + ((y - earth.y) / earth.radiusY) ** 2 < 0.85;
        const red = Math.max(0, withRim[i] - withoutRim[i]);
        if (inside) { interiorRed += red; interiorPixels++; } else rimRed += red;
      }
      return { interiorRed, rimRed, interiorPixels };
    });
    await page.screenshot({ path: `${output}/${name}-neutral-scroll.png` });
    assert.ok(tint.interiorPixels > 1000 && tint.interiorRed === 0 && tint.rimRed > 0, `${name}: atmosphere lights only the rim and never fills Earth: ${JSON.stringify(tint)}`);
    const before = await scroll(atProgress(0.45));
    assert.equal(before.opacity, 1); assert.equal(before.inert, false);
    const held = await scroll(atProgress(0.575));
    assert.ok(held.opacity > 0.999 && !held.inert, 'copy stays fully visible through the first expansion peak');
    assert.ok(held.detailsTop > held.navbarBottom && held.detailsBottom < height, 'both lines and buttons remain onscreen');
    await page.screenshot({ path: `${output}/${name}-full-earth-copy.png` });
    const middle = await scroll(atProgress(0.675));
    assert.ok(Math.abs(middle.opacity - 0.5) < 0.02, 'copy fades with the second-half star scatter');
    assert.ok(Math.abs(middle.dimming - middle.opacity) < 0.02, 'particle dimming tracks the visible copy');
    const cleared = await scroll(atProgress(1));
    assert.equal(cleared.opacity, 0); assert.equal(cleared.inert, true); assert.equal(cleared.dimming, 0);
    await page.screenshot({ path: `${output}/${name}-scatter-complete.png` });
    const beyond = await scroll(atProgress(1) + 80);
    assert.equal(beyond.opacity, 0);
    const reverse = await scroll(atProgress(0.675));
    assert.ok(Math.abs(reverse.opacity - middle.opacity) < 0.02, 'reverse scrolling restores the same intermediate fade');
    const restored = await scroll(0);
    assert.equal(restored.opacity, 1); assert.equal(restored.inert, false); assert.equal(restored.dimming, 1);
    assert.ok(await page.getByRole('link', { name: 'Our initiatives' }).isVisible());
    results.push({ name, tint, before, held, middle, cleared, beyond, reverse, restored });
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log('PASS: desktop/tablet/mobile neutral globe, full-Earth copy hold and scatter-driven fade, hidden-control accessibility, local particle dimming, and reverse scrolling.');
} finally { await browser.close(); }
