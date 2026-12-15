import { Euler, Vector3 } from 'three';
import { CAMERA_DISTANCE, GLOBE_VIEW_ROTATION, getGlobePose } from './particleConfig.js';

export const GLOBE_INTRO_DURATION = 6.5;
// Same longitude convention as the existing geographic particle samples.
export const VELLORE = { latitude: 12.9165, longitude: 79.1325 };
const latitude = VELLORE.latitude * Math.PI / 180, longitude = VELLORE.longitude * Math.PI / 180;
export const INTRO_SPARK_ORIGIN = [Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), -Math.cos(latitude) * Math.sin(longitude)];

// Deterministic destinations are retained; only their entrance travels outward.
export function getIntroStarPosition(x, y, width, height, ripple, origin = { x: width / 2, y: height * 0.65 }) {
  const distance = Math.min(1, Math.hypot(x - origin.x, y - origin.y) / Math.hypot(width, height));
  const t = Math.max(0, Math.min(1, (ripple - distance * 0.12) / (0.4 + distance * 0.45)));
  const travel = 1 - Math.pow(1 - t, 3);
  return { x: origin.x + (x - origin.x) * travel, y: origin.y + (y - origin.y) * travel, opacity: t };
}

export function getSignalRadius(progress) {
  return Math.PI * Math.pow(Math.max(0, Math.min(1, progress)), 2);
}

// Earth never moves. Only the camera position and its point of interest recede.
export function getIntroCameraPose(width, height, progress) {
  const p = Math.max(0, Math.min(1, progress));
  const home = getGlobePose(width, height);
  const rotation = new Euler(...GLOBE_VIEW_ROTATION);
  const normal = new Vector3(...INTRO_SPARK_ORIGIN).applyEuler(rotation);
  const north = new Vector3(-Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), Math.sin(latitude) * Math.sin(longitude)).applyEuler(rotation);
  const beacon = normal.clone().multiplyScalar(home.radius).add(new Vector3(0, home.y, 0));
  const distance = Math.min(6, home.radius * 0.42);
  const position = beacon.clone().addScaledVector(normal, distance).addScaledVector(north, -distance);
  const target = beacon.clone().addScaledVector(north, distance * 0.15);
  position.lerp(new Vector3(0, 0, CAMERA_DISTANCE), p);
  position.y += Math.sin(Math.PI * p) * 2;
  target.lerp(new Vector3(), p);
  return { position: position.toArray(), target: target.toArray() };
}
