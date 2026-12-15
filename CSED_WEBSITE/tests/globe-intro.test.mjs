import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getIntroCameraPose, getSignalRadius, getIntroStarPosition, GLOBE_INTRO_DURATION, INTRO_SPARK_ORIGIN, VELLORE } from '../src/scene/Particles/globeIntro.js';
import { CAMERA_DISTANCE, GLOBE_VIEW_ROTATION, getGlobePose } from '../src/scene/Particles/particleConfig.js';
import { Euler, Vector3 } from 'three';
import { createParticleGeometry } from '../src/scene/Particles/ParticleGeometry.js';

test('flyover starts outside Vellore and returns exactly to the existing landing camera', () => {
  assert.equal(GLOBE_INTRO_DURATION, 6.5);
  for (const [width, height] of [[1536, 1024], [390, 844], [320, 568], [844, 390]]) {
    const home = getGlobePose(width, height);
    const start = getIntroCameraPose(width, height, 0);
    const normal = new Vector3(...INTRO_SPARK_ORIGIN).applyEuler(new Euler(...GLOBE_VIEW_ROTATION));
    const beacon = normal.multiplyScalar(home.radius).add(new Vector3(0, home.y, 0));
    assert.ok(new Vector3(...start.position).distanceTo(beacon) < home.radius * 0.6);
    for (let p = 0; p <= 1; p += 0.02) {
      const pose = getIntroCameraPose(width, height, p);
      const distance = new Vector3(...pose.position).distanceTo(new Vector3(0, home.y, 0));
      assert.ok(distance > home.radius, 'the camera never enters Earth');
      assert.ok([...pose.position, ...pose.target].every(Number.isFinite));
    }
    const final = getIntroCameraPose(width, height, 1);
    assert.ok(Math.abs(final.position[1]) < 1e-10);
    assert.deepEqual([final.position[0], final.position[2]], [0, CAMERA_DISTANCE]);
    assert.deepEqual(final.target, [0, 0, 0]);
  }
});

test('the signal front expands once and never extinguishes a covered region', () => {
  assert.equal(getSignalRadius(0), 0); assert.equal(getSignalRadius(1), Math.PI);
  for (const angle of [0.01, 0.1, 0.4, 0.8, 1.5, 3]) {
    let lit = false;
    for (let p = 0; p <= 1.001; p += 0.01) {
      const covered = getSignalRadius(p) >= angle;
      assert.ok(!lit || covered); lit = covered;
    }
    assert.ok(lit);
  }
});

test('the single beacon and wave origin are anchored to Vellore', () => {
  const [x, y, z] = INTRO_SPARK_ORIGIN;
  assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-12);
  assert.ok(Math.abs(Math.asin(y) * 180 / Math.PI - VELLORE.latitude) < 1e-10);
  assert.ok(Math.abs(Math.atan2(-z, x) * 180 / Math.PI - VELLORE.longitude) < 1e-10);
});

test('spark stars travel outward once and retain their original destinations', () => {
  for (const [width, height] of [[1536, 1024], [390, 844]]) {
    for (const [x, y] of [[0, 0], [width * 0.8, height * 0.6], [width / 2, height * 0.9]]) {
      assert.deepEqual(getIntroStarPosition(x, y, width, height, 0), { x: width / 2, y: height * 0.65, opacity: 0 });
      assert.deepEqual(getIntroStarPosition(x, y, width, height, 1), { x, y, opacity: 1 });
      let previous = 0;
      for (let p = 0; p <= 1; p += 0.05) {
        const star = getIntroStarPosition(x, y, width, height, p);
        const distance = Math.hypot(star.x - width / 2, star.y - height * 0.65);
        assert.ok(distance >= previous - 1e-8); previous = distance;
      }
    }
  }
});

test('map coordinates retain every geographic sample and the existing Earth surface', () => {
  const geometry = createParticleGeometry(() => true, 5000);
  const map = geometry.getAttribute('aMap');
  const sphere = geometry.getAttribute('position');
  assert.equal(map.count, sphere.count);
  for (let index = 0; index < map.count; index++) {
    const longitude = map.getX(index) * Math.PI;
    const latitude = map.getY(index) * Math.PI / 2;
    assert.ok(Math.abs(map.getX(index)) <= 1 && Math.abs(map.getY(index)) <= 1);
    const radius = Math.hypot(sphere.getX(index), sphere.getY(index), sphere.getZ(index));
    assert.ok(Math.abs(sphere.getX(index) / radius - Math.cos(latitude) * Math.cos(longitude)) < 1e-6);
    assert.ok(Math.abs(sphere.getY(index) / radius - Math.sin(latitude)) < 1e-6);
    assert.ok(Math.abs(sphere.getZ(index) / radius + Math.cos(latitude) * Math.sin(longitude)) < 1e-6);
  }
  geometry.dispose();
});
