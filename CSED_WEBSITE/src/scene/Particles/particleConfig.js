export const PARTICLE_COUNT = 160000;
export const GLOBE_RADIUS = 1;
export const AXIAL_TILT = 10;
export const GLOBE_ROTATION_SPEED = 0;
export const CAMERA_DISTANCE = 40;
export const CAMERA_FOV = 45;
export const GLOBE_VIEW_ROTATION = [-0.55, -3.05, 0];

// Frame the actual sphere's tangent, rather than its equatorial plane.
export function getGlobePose(width, height) {
  const halfHeight = CAMERA_DISTANCE * Math.tan(CAMERA_FOV * Math.PI / 360);
  const mobile = width < 768;
  const homeRadius = Math.min(halfHeight * 1.5, halfHeight * width / height * 1.95);
  const q = (1 - 2 * (mobile ? 0.43 : 0.42)) * halfHeight / CAMERA_DISTANCE;
  const homeY = q * CAMERA_DISTANCE - homeRadius * Math.sqrt(1 + q * q);
  return {
    radius: homeRadius,
    x: 0,
    y: homeY,
  };
}

export function getGlobeScreenEllipse(width, height, pose = getGlobePose(width, height)) {
  const { radius, y } = pose;
  const distanceSquared = CAMERA_DISTANCE * CAMERA_DISTANCE;
  const denominator = distanceSquared - radius * radius;
  const scale = height / (2 * CAMERA_DISTANCE * Math.tan(CAMERA_FOV * Math.PI / 360));
  return {
    x: width / 2,
    y: height / 2 - distanceSquared * y / denominator * scale,
    radiusX: CAMERA_DISTANCE * radius / Math.sqrt(denominator) * scale,
    radiusY: CAMERA_DISTANCE * radius * Math.sqrt(denominator + y * y) / denominator * scale,
  };
}

// Retained for the unused legacy intro timeline.
export const TIMING = { SPAWN: 0, SPLIT: 0.5, SCATTER_END: 2.5, FORM_START: 3, FORM_END: 5.5, HERO_FADE: 4, SETTLED: 6 };
