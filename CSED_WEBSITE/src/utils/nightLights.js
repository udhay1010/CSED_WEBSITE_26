// The texture is an equirectangular night-light map: west at -180°, north at 90°.
export function createNightLightSampler(pixels, width, height) {
  return (latitude, longitude) => {
    const x = Math.floor((((longitude + 180) % 360 + 360) % 360) / 360 * width);
    const y = Math.min(height - 1, Math.max(0, Math.floor((90 - latitude) / 180 * height)));
    let peak = 0, center = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const offset = (Math.min(height - 1, Math.max(0, y + dy)) * width + (x + dx + width) % width) * 4;
      // Reject the dim blue geographic base; retain the white/yellow settlement lights.
      const light = Math.max(0, (pixels[offset] * 0.55 + pixels[offset + 1] * 0.45) / 255 - 0.1) / 0.8;
      peak = Math.max(peak, light);
      if (dx === 0 && dy === 0) center = light;
    }
    return Math.pow(Math.min(1, center * 0.65 + peak * 0.35), 0.6);
  };
}
