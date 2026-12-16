import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const output = '.local-artifacts/globe-intro';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [], results = [];
try {
  for (const [name, width, height] of [['desktop', 1536, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      window.introStore = (await import('/src/store/introStore.js')).useIntroStore;
      window.introSamples = [];
      const sample = () => {
        const state = window.introStore.getState();
        const motion = state.introMotion;
        const root = window.introRoot?.getState();
        window.introSamples.push({ time: performance.now(), motion: motion ? { camera: motion.camera, spark: motion.spark, ripple: motion.ripple } : null, world: root ? [...root.scene.children[0].position.toArray(), ...root.scene.children[0].scale.toArray()] : null, camera: root?.camera.position.toArray(), title: Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-title')), copy: Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-details')), scroll: scrollY });
        if (document.documentElement.hasAttribute('data-globe-intro')) requestAnimationFrame(sample);
      };
      sample();
    });
    await page.waitForFunction(() => window.introStore.getState().globeReady && window.introStore.getState().introMotion);
    const before = await page.evaluate(async () => {
      const { _roots } = await import(performance.getEntriesByType('resource').find(entry => entry.name.includes('/@react-three_fiber.js')).name);
      const canvas = document.querySelector('[data-globe-stage] canvas');
      canvas.testMarker = 'persistent';
      window.introRoot = _roots.get(canvas).store;
      const ids = [];
      window.introRoot.getState().scene.traverse(object => { if (object.isPoints && object.geometry.getAttribute('aMap')) ids.push(object.geometry.uuid); });
      return { ids, camera: window.introStore.getState().introMotion.camera, world: [...window.introRoot.getState().scene.children[0].position.toArray(), ...window.introRoot.getState().scene.children[0].scale.toArray()] };
    });
    assert.ok(before.camera < 0.1, 'opening begins in the close Vellore view');
    assert.equal(await page.locator('#hero-title').evaluate(element => getComputedStyle(element).opacity), '0');
    await page.waitForFunction(() => window.introStore.getState().introMotion?.spark > 0.85, null, { polling: 10 });
    const sparkOnly = await page.evaluate(() => {
      const root = window.introRoot.getState();
      let radius;
      root.scene.traverse(object => { if (object.isPoints && object.material.uniforms.uReveal) radius = object.material.uniforms.uReveal.value; });
      return radius;
    });
    assert.equal(sparkOnly, 0, 'only Vellore is illuminated before the ripple starts');
    await page.screenshot({ path: `${output}/${name}-spark.png` });
    const beacon = await page.evaluate(() => {
      const marker = window.introRoot.getState().scene.getObjectByName('vellore-beacon');
      const position = marker.geometry.getAttribute('position');
      const x = position.getX(0), y = position.getY(0), z = position.getZ(0), r = Math.hypot(x, y, z);
      marker.updateWorldMatrix(true, false);
      const screen = marker.localToWorld(new marker.position.constructor(x, y, z)).project(window.introRoot.getState().camera);
      return { count: position.count, latitude: Math.asin(y / r) * 180 / Math.PI, longitude: Math.atan2(-z, x) * 180 / Math.PI, screen: { x: screen.x, y: screen.y } };
    });
    assert.equal(beacon.count, 1, 'one beacon, not a patch of surface particles');
    assert.ok(Math.abs(beacon.latitude - 12.9165) < 1e-4 && Math.abs(beacon.longitude - 79.1325) < 1e-4);
    assert.ok(Math.abs(beacon.screen.x) < 0.9 && Math.abs(beacon.screen.y) < 0.9, 'Vellore is visible inside the close-up at both sizes');
    await page.waitForFunction(() => window.introStore.getState().introMotion?.ripple > 0.18);
    await page.screenshot({ path: `${output}/${name}-particle-ripple.png` });
    const wavePixels = await page.evaluate(() => {
      const root = window.introRoot.getState(), materials = [];
      root.scene.traverse(object => { if (object.isPoints && object.material.uniforms.uSignal) materials.push(object.material); });
      const gl = root.gl.getContext(), count = gl.drawingBufferWidth * gl.drawingBufferHeight * 4;
      const partial = new Uint8Array(count), dark = new Uint8Array(count), later = new Uint8Array(count), full = new Uint8Array(count);
      const ring = root.scene.getObjectByName('signal-ripple');
      const beacon = root.scene.getObjectByName('vellore-beacon');
      const ringVisible = ring.visible, beaconVisible = beacon.visible;
      ring.visible = false; beacon.visible = false;
      const signals = materials.map(material => material.uniforms.uSignal.value.clone());
      const reveals = materials.map(material => material.uniforms.uReveal.value);
      materials.forEach(material => material.uniforms.uSignal.value.set(0, 0));
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, partial);
      materials.forEach(material => { material.uniforms.uReveal.value = 0; });
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, dark);
      materials.forEach((material, i) => { material.uniforms.uReveal.value = reveals[i] + 0.2; });
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, later);
      materials.forEach(material => { material.uniforms.uReveal.value = 3.2; });
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, full);
      materials.forEach((material, i) => { material.uniforms.uSignal.value.copy(signals[i]); material.uniforms.uReveal.value = reveals[i]; });
      ring.visible = ringVisible; beacon.visible = beaconVisible;
      let partialEnergy = 0, fullEnergy = 0, extinguished = 0;
      for (let i = 0; i < count; i++) {
        if (i % 4 === 3) continue;
        partialEnergy += Math.max(0, partial[i] - dark[i]);
        fullEnergy += Math.max(0, full[i] - dark[i]);
        if (partial[i] > dark[i] + 5 && later[i] < partial[i] - 2) extinguished++;
      }
      return { partialEnergy, fullEnergy, extinguished, ringVisible, ringPoints: ring.geometry.getAttribute('position').count };
    });
    assert.ok(wavePixels.partialEnergy > 100 && wavePixels.fullEnergy > wavePixels.partialEnergy * 1.05, `only passed land is illuminated (${JSON.stringify(wavePixels)})`);
    assert.equal(wavePixels.extinguished, 0, 'passed land remains illuminated when the front advances');
    assert.ok(wavePixels.ringVisible && wavePixels.ringPoints >= 1200, 'thin ripple follows the geographic surface with its own particles');
    assert.equal(await page.locator('.globe-intro-ripple').count(), 0, 'no overlay ring canvas');
    await page.waitForFunction(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--intro-title')) > 0.85);
    await page.screenshot({ path: `${output}/${name}-content-entry.png` });
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-globe-intro'));
    const evidence = await page.evaluate(async () => {
      const root = window.introRoot.getState();
      const { getGlobePose, getGlobeScreenEllipse } = await import('/src/scene/Particles/particleConfig.js');
      const ids = [];
      let pose, yaw, lean;
      root.scene.traverse(object => {
        if (object.isPoints && object.geometry.getAttribute('aMap')) {
          ids.push(object.geometry.uuid);
          const outer = object.parent.parent.parent;
          pose = { x: outer.position.x, y: outer.position.y, radius: outer.scale.x };
          yaw = object.parent.rotation.y;
          lean = object.parent.parent.rotation.z;
        }
      });
      const title = document.querySelector('#hero-title').getBoundingClientRect();
      const earth = getGlobeScreenEllipse(innerWidth, innerHeight);
      const details = document.querySelector('.hero-details').getBoundingClientRect();
      return { ids, pose, expected: getGlobePose(innerWidth, innerHeight), yaw, lean, finalCamera: root.camera.position.toArray(), finalCameraRotation: root.camera.rotation.toArray().slice(0, 3), titleOverlap: title.bottom - (earth.y - earth.radiusY), titleHeight: title.height, detailsBottom: details.bottom, samples: window.introSamples, complete: window.introStore.getState().introComplete, persistent: document.querySelector('[data-globe-stage] canvas').testMarker, overflow: document.documentElement.scrollWidth > innerWidth };
    });
    assert.deepEqual(evidence.ids, before.ids, 'the same particles become the map and Earth');
    for (const key of ['x', 'y', 'radius']) assert.ok(Math.abs(evidence.pose[key] - evidence.expected[key]) < 1e-6, 'intro settles to the original hero pose');
    assert.ok(evidence.complete && evidence.persistent === 'persistent' && !evidence.overflow);
    assert.deepEqual(evidence.finalCamera, [0, 0, 40], 'camera returns to the unchanged landing view');
    assert.ok(evidence.finalCameraRotation.every(value => Math.abs(value) < 1e-10));
    assert.ok(Math.abs(evidence.lean) < 1e-10, 'reference view has no axial lean');
    assert.ok(evidence.titleOverlap > 0 && evidence.titleOverlap < evidence.titleHeight * 0.2, 'globe overlaps only a small lower edge of the legible title');
    assert.ok(evidence.detailsBottom < height, 'supporting text and controls fit inside the viewport');
    const layers = await page.evaluate(() => ({
      home: getComputedStyle(document.querySelector('#home')).zIndex,
      title: Number(getComputedStyle(document.querySelector('#hero-title')).zIndex),
      globe: Number(getComputedStyle(document.querySelector('[data-globe-stage]')).zIndex),
      details: Number(getComputedStyle(document.querySelector('.hero-details')).zIndex),
    }));
    assert.equal(layers.home, 'auto', 'Home does not trap the title above the globe');
    assert.ok(layers.title < layers.globe && layers.globe < layers.details, 'globe is in front of CSED and behind supporting copy');
    const lighting = await page.evaluate(async () => {
      const { createNightLightSampler } = await import('/src/utils/nightLights.js');
      const image = new Image(); image.src = '/earth-night-lights.png'; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      const sample = createNightLightSampler(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      const root = window.introRoot.getState(), materials = [];
      root.scene.traverse(object => { if (object.isPoints && object.material.uniforms.uCopyOpacity) materials.push(object.material); });
      const rects = materials[0].uniforms.uCopyRects.value.slice(0, materials[0].uniforms.uCopyRectCount.value);
      const fraction = rects.reduce((area, rect) => area + (rect.z - rect.x) * (rect.w - rect.y), 0) / (innerWidth * innerHeight);
      const gl = root.gl.getContext(), count = gl.drawingBufferWidth * gl.drawingBufferHeight * 4;
      const dimmed = new Uint8Array(count), normal = new Uint8Array(count);
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, dimmed);
      materials.forEach(material => { material.uniforms.uCopyOpacity.value = 0; });
      root.gl.render(root.scene, root.camera);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, normal);
      materials.forEach(material => { material.uniforms.uCopyOpacity.value = 1; });
      let changed = 0;
      for (let i = 0; i < count; i += 4) if (normal[i] > dimmed[i] + 5) changed++;
      return { delhi: sample(28.6139, 77.209), tokyo: sample(35.6762, 139.6503), newYork: sample(40.7128, -74.006), sahara: sample(25, 15), amazon: sample(-5, -65), maskRects: rects.length, fraction, changed, backdrop: getComputedStyle(document.querySelector('.hero-details'), '::before').content };
    });
    assert.ok(lighting.delhi > lighting.sahara + 0.1 && lighting.tokyo > lighting.amazon + 0.1 && lighting.newYork > lighting.amazon + 0.1, `real night-light texture highlights settlements: ${JSON.stringify(lighting)}`);
    assert.ok(lighting.maskRects > 0 && lighting.fraction < 0.16 && lighting.changed > 0, 'particles dim locally below the actual text lines');
    assert.equal(lighting.backdrop, 'none', 'no broad text backdrop');
    await page.waitForTimeout(500);
    const heldYaw = await page.evaluate(() => {
      let yaw;
      window.introRoot.getState().scene.traverse(object => { if (object.isPoints && object.geometry.getAttribute('aMap')) yaw = object.parent.rotation.y; });
      return yaw;
    });
    assert.equal(heldYaw, evidence.yaw, 'globe does not revolve while landing is idle');
    assert.ok(evidence.samples.every(sample => sample.scroll === 0));
    for (const sample of evidence.samples) if (sample.world) assert.deepEqual(sample.world, before.world, 'Earth never moves or scales during the camera flyover');
    assert.ok(evidence.samples.some(sample => sample.motion?.spark > 0.9 && sample.motion.ripple === 0 && sample.copy === 0), 'Vellore leads the opening before any land or content appears');
    assert.ok(evidence.samples.every(sample => !sample.motion || sample.motion.ripple > 0 || sample.copy === 0), 'content stays hidden until the spark launches the ripple');
    assert.ok(evidence.samples.some(sample => sample.title > 0.85 && sample.copy === 0), 'CSED reveal precedes navigation and supporting content');
    assert.ok(evidence.samples.some(sample => sample.motion?.camera > 0.2 && sample.motion.camera < 0.8), 'camera pulls back while Earth remains still');
    assert.equal(await page.locator('[data-globe-stage] canvas').count(), 1, 'one persistent WebGL scene');
    const duration = evidence.samples.at(-1).time - evidence.samples[0].time;
    // Sampling begins during the 0.8s spark hold, after page/module initialization.
    // The opening itself remains 6.5s; allow that unobserved initial hold here.
    assert.ok(duration > 5650 && duration < 7000, `bounded observed opening duration: ${duration}`);
    assert.equal(await page.getByRole('button', { name: 'Skip opening animation' }).count(), 0);
    assert.equal(await page.locator('#hero-title').textContent(), 'CSED');
    await page.screenshot({ path: `${output}/${name}-settled.png` });
    await page.evaluate(() => document.getElementById('events').scrollIntoView({ behavior: 'instant' }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-globe-intro'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-globe-intro')), true, 'Escape does not cancel the opening');
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-globe-intro'), null, { timeout: 11000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.mouse.wheel(0, 250);
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-globe-intro'));
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => scrollY > 0), 'native scrolling bypasses the opening without locking');
    const bypassCamera = await page.evaluate(async () => {
      const { _roots } = await import(performance.getEntriesByType('resource').find(entry => entry.name.includes('/@react-three_fiber.js')).name);
      return _roots.get(document.querySelector('[data-globe-stage] canvas')).store.getState().camera.position.toArray();
    });
    assert.deepEqual(bypassCamera, [0, 0, 40], 'early scrolling restores the camera before About');
    await page.goto('http://127.0.0.1:5173/#about');
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-globe-intro')), false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:5173/');
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-globe-intro')), false);
    assert.equal(await page.locator('[data-site-content]').evaluate(element => getComputedStyle(element).opacity), '1');
    results.push({ name, before, beacon, wavePixels, lighting, ...evidence });
    await page.close();
  }
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); };
  });
  await fallback.goto('http://127.0.0.1:5173/');
  await fallback.waitForFunction(() => !document.documentElement.hasAttribute('data-globe-intro'), null, { timeout: 2000 });
  assert.ok(await fallback.getByRole('heading', { level: 1 }).isVisible());
  await fallback.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log('PASS: desktop/mobile Vellore-only spark, persistent ripple illumination, stationary Earth, camera flyover, unchanged landing, reload, Escape, native scroll, reduced motion and WebGL fallback.');
} finally { await browser.close(); }
