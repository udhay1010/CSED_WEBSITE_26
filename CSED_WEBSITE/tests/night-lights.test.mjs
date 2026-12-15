import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNightLightSampler } from '../src/utils/nightLights.js';
import { createParticleGeometry } from '../src/scene/Particles/ParticleGeometry.js';

test('night lights reject the blue base, sample settlements, and wrap the dateline', () => {
  const width = 36, height = 18, pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) { pixels[i] = 12; pixels[i + 1] = 15; pixels[i + 2] = 38; pixels[i + 3] = 255; }
  const city = (9 * width + 18) * 4;
  pixels.set([255, 240, 200, 255], city);
  const sample = createNightLightSampler(pixels, width, height);
  assert.ok(sample(-5, 5) > 0.9, 'white/yellow settlement light is bright');
  assert.equal(sample(55, 95), 0, 'blue remote land stays dark');
  assert.equal(sample(0, -180), sample(0, 180));
  assert.equal(sample(90, -540), sample(90, 180));
  assert.ok(Number.isFinite(sample(-90, 0)));
});

test('night illumination adds an attribute without changing geographic samples or colors', () => {
  const plain = createParticleGeometry(() => true, 2000);
  const lit = createParticleGeometry(() => true, 2000, (lat, lon) => lat > 0 && lon > 0 ? 0.9 : 0.05);
  for (const name of ['position', 'aColor', 'aSize', 'aOcean', 'aScatter']) assert.deepEqual(lit.getAttribute(name).array, plain.getAttribute(name).array);
  const lights = lit.getAttribute('aNight'), map = lit.getAttribute('aMap');
  for (let i = 0; i < lights.count; i++) assert.ok(Math.abs(lights.getX(i) - (map.getX(i) > 0 && map.getY(i) > 0 ? 0.9 : 0.05)) < 1e-6);
  plain.dispose(); lit.dispose();
});
