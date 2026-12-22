import { getGlobeScreenEllipse, getGlobePose, getGlobeSurfaceOpacity } from '../scene/Particles/particleConfig.js';

export function maskGlobeFromCanvas(ctx, width, height, canvasTop, progress, pose) {
  const opacity = getGlobeSurfaceOpacity(progress);
  if (opacity === 0) return;
  const earth = getGlobeScreenEllipse(width, height, pose ?? getGlobePose(width, height, progress));
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = opacity;
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'black';
  ctx.beginPath();
  ctx.ellipse(earth.x, earth.y - canvasTop, earth.radiusX, earth.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
