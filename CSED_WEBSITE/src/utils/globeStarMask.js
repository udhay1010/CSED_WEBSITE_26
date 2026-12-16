import { getGlobeScreenEllipse, getGlobePose, getAboutScatter } from '../scene/Particles/particleConfig.js';

export function maskGlobeFromCanvas(ctx, width, height, canvasTop, progress, pose) {
  const dissolve = Math.max(0, Math.min(1, getAboutScatter(progress) / 0.12));
  if (dissolve === 1) return;
  const earth = getGlobeScreenEllipse(width, height, pose ?? getGlobePose(width, height, progress));
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1 - dissolve * dissolve * (3 - 2 * dissolve);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'black';
  ctx.beginPath();
  ctx.ellipse(earth.x, earth.y - canvasTop, earth.radiusX, earth.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
