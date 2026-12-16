attribute float aSize;
attribute vec3 aColor;
attribute float aOcean;
attribute vec3 aScatter;
attribute vec2 aMap;
attribute float aCoast;
attribute float aNight;
uniform float uReveal;
uniform vec2 uSignal;
uniform vec3 uSignalOrigin;
uniform float uReference;
uniform vec4 uCopyRects[16];
uniform int uCopyRectCount;
uniform float uCopyOpacity;
uniform vec2 uScreenSize;
varying float vPulse;
uniform float uScatter;
uniform vec2 uViewport;
uniform float uPixelRatio;
uniform float uScale;
uniform float uHalo;
uniform float uColorInvert;
varying vec3 vColor;
varying float vAlpha;
varying float vOcean;
varying float vFacing;
varying float vScatter;
void main() {
  float starDensity = mix(0.0002, 0.011, pow(clamp((aScatter.y + 1.0) / 1.8, 0.0, 1.0), 3.0));
  float selectedStar = step(1.0 - starDensity, aScatter.z);
  // Clear the dense surface in place before the sparse About stars travel outward.
  float surfaceFade = 1.0 - smoothstep(0.0, 0.12, uScatter);
  float scatter = selectedStar * smoothstep(0.08, 1.0, uScatter);
  float reference = uReference * (1.0 - scatter);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  // Subpixel surface jitter breaks up the map's regular sampling only in the close-up.
  mv.xy += (aScatter.xy * 0.035) * reference;
  vec3 normal = normalize(normalMatrix * normalize(position));
  float facing = dot(normal, normalize(-mv.xyz));
  vScatter = scatter;
  // Independent depth variation keeps the selected stars from settling on one flat plane.
  float depth = 30.0 + fract(sin(dot(aScatter.xy, vec2(12.9898, 78.233))) * 43758.5453) * 25.0;
  vec4 star = vec4(aScatter.xy * uViewport * 0.5 * depth / 40.0, -depth, 1.0);
  mv = mix(mv, star, scatter);
  mv.xy += normalize(star.xy + vec2(0.001)) * uViewport * 0.08 * sin(scatter * 3.14159265);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * clamp(40.0 / -mv.z, 0.65, 1.8) * uScale;
  vAlpha = smoothstep(-0.005, 0.012, facing);
  vColor = aColor;
  vOcean = aOcean;
  vFacing = max(facing, 0.0);
  float starAlpha = selectedStar * (0.95 + aScatter.x * 0.05);
  vAlpha = mix(vAlpha, starAlpha, scatter);
  vColor = mix(vColor, mix(vec3(1.0), vec3(1.0, 0.55, 0.62), step(0.5, aScatter.x)), scatter);
  vOcean = mix(vOcean, 0.0, scatter);
  gl_PointSize = mix(gl_PointSize, (3.4 + aScatter.y * 0.8) * uPixelRatio, scatter);
  vPulse = 0.0;
  float signalAngle = acos(clamp(dot(normalize(position), uSignalOrigin), -1.0, 1.0));
  if (uScatter == 0.0 && uSignal.y > 0.0 && uSignal.y < 1.0) {
    float inner = max(0.0, uReveal - signalAngle);
    float wave = exp(-inner / 0.025) * step(signalAngle, uReveal);
    wave *= smoothstep(0.0, 0.035, uSignal.y) * (1.0 - smoothstep(0.7, 1.0, uSignal.y));
    float grain = 0.25 + 0.75 * fract(aSize * 17.7 + aScatter.z * 77.0);
    vPulse = wave * grain * 0.45 * smoothstep(0.0, 0.12, facing);
    vAlpha = max(vAlpha, min(1.0, vPulse));
  }
  if (uHalo > 0.5) {
    float red = 1.0 - step(0.03, aColor.g);
    float white = step(0.2, aColor.g) * (1.0 - aOcean);
    float rim = exp(-vFacing * 14.0);
    vAlpha *= (rim * 0.55 + red * 0.5 + white * 0.12) * mix(1.0, 0.5, aOcean) * (1.0 - uColorInvert * 0.65);
    gl_PointSize *= mix(4.5, 6.5, red);
    vAlpha *= 1.0 - smoothstep(0.0, 0.6, uScatter);
    vAlpha = mix(vAlpha, starAlpha * 0.65, scatter);
    gl_PointSize = mix(gl_PointSize, (3.4 + aScatter.y * 0.8) * uPixelRatio * 4.0, scatter);
    vAlpha = max(vAlpha, vPulse * 0.8);
    if (vAlpha < 0.01 && uScatter == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
  }
  if (reference > 0.0) {
    float grain = 0.7 + 0.3 * aScatter.z;
    float retained = max(aCoast, mix(step(0.28, aScatter.z), step(0.78, aScatter.z), aOcean));
    retained = max(retained, step(0.06, aNight) * (1.0 - aOcean));
    float landLight = 2.0 * (uHalo > 0.5 ? 0.015 + aNight * 0.35 : 0.12 + aCoast * 0.13 + aNight * 0.75);
    float waterLight = uHalo > 0.5 ? 0.03 : 0.22;
    float luminosity = max(mix(landLight, waterLight, aOcean), min(0.9, vPulse * 0.7));
    float referenceAlpha = smoothstep(-0.005, 0.012, facing) * retained * grain * luminosity;
    vAlpha = mix(vAlpha, referenceAlpha, reference);
    float lightSize = uHalo > 0.5 ? 0.45 + aNight * 0.7 : 0.6 + aNight * 0.65 + aCoast * 0.1;
    gl_PointSize *= mix(1.0, lightSize, reference);
    vColor = mix(vColor, mix(vec3(1.0, 0.07, 0.12), vec3(1.0), 1.0 - aOcean), reference);
    float horizon = pow(1.0 - clamp(vFacing, 0.0, 1.0), 28.0) * smoothstep(0.0, 0.035, facing) * reference;
    vColor = mix(vColor, vec3(1.0, 0.025, 0.065), horizon);
    vAlpha = max(vAlpha, horizon * retained * (uHalo > 0.5 ? 0.18 : 0.65));
    gl_PointSize *= 1.0 + horizon * 0.25;
  }
  if (uCopyOpacity > 0.0) {
    vec2 screen = (gl_Position.xy / gl_Position.w * vec2(0.5, -0.5) + 0.5) * uScreenSize;
    float cover = 0.0;
    for (int i = 0; i < 16; i++) {
      if (i >= uCopyRectCount) break;
      vec4 rect = uCopyRects[i];
      vec2 outside = max(max(rect.xy - screen, screen - rect.zw), vec2(0.0));
      cover = max(cover, 1.0 - smoothstep(2.0, 7.0, length(outside)));
    }
    vAlpha *= 1.0 - cover * uCopyOpacity * 0.94;
  }
  // Passed land remains illuminated; only land ahead of the front stays dark.
  if (uReveal < 3.2 && uScatter == 0.0) {
    float revealed = uReveal <= 0.0 ? 0.0 : smoothstep(signalAngle - 0.003, signalAngle + 0.003, uReveal);
    vAlpha *= revealed;
  }
  // The few released stars brighten as the dense surface disappears, avoiding a dark gap.
  vAlpha = max(vAlpha, starAlpha * smoothstep(0.0, 0.25, uScatter) * (uHalo > 0.5 ? 0.65 : 1.0));
  // Apply after reference lighting and halos so neither can revive discarded surface dots.
  vAlpha *= mix(surfaceFade, 1.0, selectedStar);
  if (vAlpha < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
}
