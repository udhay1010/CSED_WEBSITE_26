import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as framing from '../src/scene/Particles/particleConfig.js';
import { createParticleGeometry, createStarGeometry } from '../src/scene/Particles/ParticleGeometry.js';
import { maskGlobeFromCanvas } from '../src/utils/globeStarMask.js';

test('Home horizon reveals a complete centered Earth before the second-half scatter', () => {
  assert.equal(typeof framing.getGlobePose, 'function', 'one shared camera-aware globe pose is required');
  for (const [width, height] of [[1536, 1024], [1024, 768], [768, 1024], [390, 844]]) {
    const d = framing.CAMERA_DISTANCE;
    const halfHeight = d * Math.tan(framing.CAMERA_FOV * Math.PI / 360);
    const home = framing.getGlobePose(width, height, 0);
    const q = (1 - 2 * (width < 768 ? 0.43 : 0.42)) * halfHeight / d;
    // The reference hemisphere rises beneath the CSED title.
    assert.ok(Math.abs((home.y - q * d) / Math.sqrt(1 + q * q) + home.radius) < 1e-7);
    assert.ok(Math.abs(home.radius - Math.min(halfHeight * 1.5, halfHeight * width / height * 1.95)) < 1e-7, 'curvature follows the responsive reference crop');
    let previous = home;
    for (let i = 1; i <= 45; i++) {
      const pose = framing.getGlobePose(width, height, i / 100);
      assert.equal(pose.x, 0, 'Earth stays horizontally centered');
      assert.ok(pose.y >= previous.y && pose.radius <= previous.radius);
      assert.equal(framing.getAboutScatter(i / 100), 0, 'surface remains intact throughout reveal');
      previous = pose;
    }
    const full = framing.getGlobePose(width, height, 0.45);
    const ellipse = framing.getGlobeScreenEllipse(width, height, full);
    assert.equal(full.y, 0);
    assert.ok(ellipse.y - ellipse.radiusY >= height * 0.14);
    assert.ok(ellipse.y + ellipse.radiusY <= height * 0.86);
    assert.ok(ellipse.x - ellipse.radiusX > 0 && ellipse.x + ellipse.radiusX < width);
    for (const progress of [0.45, 0.5, 0.7, 1]) {
      assert.deepEqual(framing.getGlobePose(width, height, progress), full);
    }
    const breath = framing.getGlobePose(width, height, 0.59375);
    assert.ok(Math.abs(breath.radius / full.radius - 1.03) < 1e-10, 'one restrained outward breath follows the full globe');
    assert.equal(framing.getGlobeSurfaceOpacity(0.55), 1, 'the dense surface survives the beginning of the breath');
    assert.ok(framing.getGlobePose(width, height, 0.65).radius > full.radius, 'the breath continues through the longer exhale');
    assert.ok(Math.abs(framing.getGlobeSurfaceOpacity(0.64375) - 0.5) < 1e-10);
    assert.equal(framing.getGlobeSurfaceOpacity(0.72), 0, 'only the selected stars remain after the surface release');
    assert.equal(framing.getAboutScatter(0.5), 0);
    assert.equal(framing.getAboutScatter(0.75), 0.5);
    assert.equal(framing.getAboutScatter(1), 1);
    assert.deepEqual(framing.getGlobePose(width, height, 0), home, 'reverse scroll is deterministic');
  }
});

test('landing star clipping follows the perspective Earth silhouette at desktop and mobile sizes', () => {
  for (const [width, height] of [[1536, 1024], [768, 1024], [390, 844]]) {
    const ellipse = framing.getGlobeScreenEllipse(width, height);
    const globe = framing.getGlobePose(width, height);
    const distance = framing.CAMERA_DISTANCE;
    const scale = 2 * distance * Math.tan(framing.CAMERA_FOV * Math.PI / 360) / height;
    assert.ok(Math.abs(ellipse.y - ellipse.radiusY - height * (width < 768 ? 0.43 : 0.42)) < 1e-7);
    for (let index = 0; index < 16; index++) {
      const angle = index * Math.PI / 8;
      const x = ellipse.radiusX * Math.cos(angle) * scale;
      const y = (height / 2 - ellipse.y - ellipse.radiusY * Math.sin(angle)) * scale;
      const discriminant = (distance * distance + globe.y * y) ** 2
        - (x * x + y * y + distance * distance) * (distance * distance + globe.y * globe.y - globe.radius * globe.radius);
      assert.ok(Math.abs(discriminant) < 1e-6, 'mask edge is tangent to the actual globe');
    }
  }
});

test('star exclusion follows the revealing Earth and releases only during second-half dissolution', () => {
  for (const [width, height] of [[1536, 1024], [390, 844]]) {
    const ellipse = framing.getGlobeScreenEllipse(width, height);
    const ctx = { save() {}, restore() {}, beginPath() {}, fill() {}, ellipse(...args) { this.edge = args; } };
    maskGlobeFromCanvas(ctx, width, height, -220, 0);
    assert.equal(ctx.edge[1], ellipse.y + 220, 'mask stays aligned in viewport coordinates');
    assert.equal(ctx.globalAlpha, 1);
    assert.equal(ctx.globalCompositeOperation, 'destination-out');
    maskGlobeFromCanvas(ctx, width, height, -220, 0.64375);
    assert.ok(Math.abs(ctx.globalAlpha - 0.5) < 1e-12, 'stars return progressively, not as a hard cutout');
    assert.equal(ctx.edge[1], height / 2 + 220, 'mask follows the fully revealed globe');
    ctx.edge = null;
    maskGlobeFromCanvas(ctx, width, height, -220, 0.72);
    assert.equal(ctx.edge, null, 'no stale exclusion after dissolution');
    maskGlobeFromCanvas(ctx, width, height, 0, 0);
    assert.equal(ctx.edge[1], ellipse.y, 'reverse scroll restores the original mask');
  }
});

test('About stars are stable, sparse and progressively denser toward the top at both particle budgets', () => {
  for (const count of [48000, framing.PARTICLE_COUNT]) {
    const geometry = createParticleGeometry(lat => lat > 0, count);
    const again = createParticleGeometry(lat => lat > 0, count);
    const scatter = geometry.getAttribute('aScatter');
    const starsOnly = createStarGeometry(geometry);
    const starIndices = new Set(starsOnly.index.array);
    assert.equal(geometry.index, null, 'the original Earth geometry stays intact');
    for (const name of Object.keys(geometry.attributes)) {
      assert.equal(starsOnly.attributes[name], geometry.attributes[name], 'stars reuse the original particle data');
    }
    const twinkle = geometry.getAttribute('aTwinkle');
    assert.equal(scatter.count, geometry.getAttribute('position').count);
    assert.deepEqual(scatter.array, again.getAttribute('aScatter').array);
    assert.equal(twinkle.count, scatter.count);
    assert.deepEqual(twinkle.array, again.getAttribute('aTwinkle').array);
    const quadrants = [0, 0, 0, 0];
    const bands = [0, 0, 0, 0];
    let stars = 0;
    let steady = 0, shortestPeriod = Infinity, longestPeriod = 0;
    const phaseBands = new Set();
    for (let index = 0; index < scatter.count; index++) {
      const x = scatter.getX(index), y = scatter.getY(index), seed = scatter.getZ(index);
      assert.ok(x >= -1 && x <= 1 && y >= -1 && y <= 0.8 && seed >= 0 && seed <= 1);
      const density = 0.0002 + 0.0108 * Math.max(0, Math.min(1, (y + 1) / 1.8)) ** 3;
      if (seed >= 1 - density) {
        assert.ok(starIndices.has(index), 'every selected star survives the sparse rendering path');
        stars++;
        if (twinkle.getZ(index) < 0.4) steady++;
        const period = 4.5 + twinkle.getY(index) * 14;
        shortestPeriod = Math.min(shortestPeriod, period);
        longestPeriod = Math.max(longestPeriod, period);
        phaseBands.add(Math.floor(twinkle.getX(index) * 8));
        quadrants[(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)]++;
        bands[Math.min(3, Math.floor((0.8 - y) / 1.8 * 4))]++;
      }
    }
    assert.ok(stars > scatter.count * 0.002 && stars < scatter.count * 0.004);
    assert.ok(starIndices.size >= stars && starIndices.size <= stars + 2, 'invisible Earth vertices are not submitted after dissolution');
    assert.ok(steady > stars * 0.25 && steady < stars * 0.55, 'a substantial part of the sky stays steady');
    assert.ok(shortestPeriod < 6 && longestPeriod > 17 && phaseBands.size === 8, 'selected stars have independent periods and phases');
    assert.ok(quadrants.every(count => count > 0));
    assert.ok(bands.every((count, index) => index === 0 || count < bands[index - 1]), `density decreases in each band from top to bottom: ${bands}`);
    assert.ok(bands[0] > bands[2] * 4 && bands[0] > bands[3] * 10 && bands[3] > 0, 'middle is sparse and bottom is nearly empty compared with the top');
    geometry.dispose(); again.dispose();
  }
});

test('particles are unique, stable, spherical and retain sparse oceans', () => {
  const geometry = createParticleGeometry(lat => lat > 0, 10000);
  const again = createParticleGeometry(lat => lat > 0, 10000);
  const points = geometry.getAttribute('position');
  assert.ok(points.count > 5000 && points.count < 7500);
  assert.deepEqual(points.array, again.getAttribute('position').array);
  const unique = new Set();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 0.00101);
    unique.add(`${x},${y},${z}`);
  }
  assert.equal(unique.size, points.count, 'no duplicate points creating white continental sheets');
  geometry.dispose(); again.dispose();
});

test('the globe has no automatic revolution', () => {
  assert.equal(framing.GLOBE_ROTATION_SPEED, 0);
});

test('every ordinary land particle is white without removing or moving surface samples', () => {
  const geometry = createParticleGeometry(() => true, 60000);
  const positions = geometry.getAttribute('position'), colors = geometry.getAttribute('aColor');
  assert.equal(positions.count, 60000);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 0.00101);
    const r = colors.getX(i), g = colors.getY(i), b = colors.getZ(i);
    assert.ok(g > 0.7 && b > 0.7 && Math.abs(r - g) < 0.02 && Math.abs(r - b) < 0.05, 'land surface is white at every geographic position');
  }
  geometry.dispose();
});

test('ocean structure is neutral-dominant and remains sparser than land', () => {
  const ocean = createParticleGeometry(() => false, 10000);
  const land = createParticleGeometry(() => true, 10000);
  const colors = ocean.getAttribute('aColor');
  const surface = ocean.getAttribute('aOcean');
  assert.ok(surface, 'ocean particles need a selective material treatment');
  let red = 0, neutral = 0;
  for (let i = 0; i < colors.count; i++) {
    assert.equal(surface.getX(i), 1);
    if (colors.getY(i) < 0.03) red++; else neutral++;
  }
  assert.ok(red / 10000 > 0.18 && red / 10000 < 0.22, 'restore the earlier visible ocean accents without inventing land');
  assert.ok(neutral / 10000 > 0.2, 'neutral samples preserve water structure');
  assert.ok(colors.count < land.getAttribute('position').count / 2, 'land remains geographically denser');
  assert.ok(neutral > red);
  assert.equal(land.getAttribute('aOcean').array.some(value => value !== 0), false);
  ocean.dispose(); land.dispose();
});
