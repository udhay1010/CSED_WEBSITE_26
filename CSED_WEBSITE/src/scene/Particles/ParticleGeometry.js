import * as THREE from 'three';
import { PARTICLE_COUNT } from './particleConfig.js';

// Reuse the original attributes, but submit only the eventual stars once the
// Earth surface is gone. Keep a tiny tolerance for GLSL float rounding.
export function createStarGeometry(surface) {
  const scatter = surface.getAttribute('aScatter');
  const indices = [];
  for (let index = 0; index < scatter.count; index++) {
    const height = Math.max(0, Math.min(1, (scatter.getY(index) + 1) / 1.8));
    const density = 0.0002 + 0.0108 * height ** 3;
    if (scatter.getZ(index) >= 1 - density - 0.000001) indices.push(index);
  }
  const stars = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(surface.attributes)) stars.setAttribute(name, attribute);
  stars.setIndex(indices);
  stars.boundingSphere = surface.boundingSphere;
  return stars;
}

function sample(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// Restore the orderly equal-area surface; retain independent, subpixel radial variation.
export function createParticleGeometry(isLand, count = PARTICLE_COUNT, nightLights = () => 0) {
  const positions = [], colors = [], sizes = [], oceans = [], scatter = [], map = [], coasts = [], lights = [];
  const twinkles = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const random = sample(i);
    const y = 1 - 2 * (i + 0.5) / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * goldenAngle + (random - 0.5) * 0.007;
    const x = ring * Math.cos(angle), z = ring * Math.sin(angle);
    const lat = Math.asin(y) * 180 / Math.PI;
    const lon = Math.atan2(-z, x) * 180 / Math.PI;
    const land = isLand(lat, lon);
    if (!land && random > 0.42) continue;
    // Color selection must not bias the surface height into separate red/white layers.
    const radius = 0.9996 + sample(i + 900001) * 0.0008;
    positions.push(x * radius, y * radius, z * radius);
    const red = !land && random < 0.2;
    const brightness = red ? 0.95 + random * 0.05 : 0.8 + random * 0.25;
    if (!land && !red) colors.push(0.24, 0.1, 0.13);
    else colors.push(red ? brightness : brightness * 0.96, red ? 0.025 : brightness * 0.97, red ? 0.055 : brightness);
    sizes.push(1.45 + random * 0.95);
    oceans.push(land ? 0 : 1);
    lights.push(land ? nightLights(lat, lon) : 0);
    coasts.push(land && (!isLand(Math.min(89.99, lat + 0.45), lon) || !isLand(Math.max(-89.99, lat - 0.45), lon) || !isLand(lat, (lon + 180.45) % 360 - 180) || !isLand(lat, (lon + 539.55) % 360 - 180)) ? 1 : 0);
    map.push(lon / 180, lat / 90);
    scatter.push(sample(i + 200001) * 2 - 1, sample(i + 400001) * 1.8 - 1, sample(i + 600001));
    twinkles.push(sample(i + 7100001), sample(i + 7200001), sample(i + 7300001), sample(i + 7400001));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aOcean', new THREE.Float32BufferAttribute(oceans, 1));
  geometry.setAttribute('aScatter', new THREE.Float32BufferAttribute(scatter, 3));
  geometry.setAttribute('aTwinkle', new THREE.Float32BufferAttribute(twinkles, 4));
  geometry.setAttribute('aMap', new THREE.Float32BufferAttribute(map, 2));
  geometry.setAttribute('aCoast', new THREE.Float32BufferAttribute(coasts, 1));
  geometry.setAttribute('aNight', new THREE.Float32BufferAttribute(lights, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
