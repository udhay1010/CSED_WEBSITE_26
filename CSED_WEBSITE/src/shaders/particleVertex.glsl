attribute float aSize;
attribute vec3 aColor;
attribute float aOcean;
attribute vec3 aScatter;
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
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 normal = normalize(normalMatrix * normalize(position));
  float facing = dot(normal, normalize(-mv.xyz));
  float scatter = smoothstep(0.0, 1.0, clamp((uScatter - aScatter.z * 0.18) / 0.82, 0.0, 1.0));
  vScatter = scatter;
  float depth = 30.0 + aScatter.z * 15.0;
  vec4 star = vec4(aScatter.xy * uViewport * 0.5 * depth / 40.0, -depth, 1.0);
  mv = mix(mv, star, scatter);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * clamp(40.0 / -mv.z, 0.65, 1.8) * uScale;
  vAlpha = smoothstep(-0.005, 0.012, facing);
  vColor = aColor;
  vOcean = aOcean;
  vFacing = max(facing, 0.0);
  float starDensity = mix(0.0002, 0.011, pow(clamp((aScatter.y + 1.0) / 1.8, 0.0, 1.0), 3.0));
  float starAlpha = step(1.0 - starDensity, aScatter.z) * (0.95 + aScatter.x * 0.05);
  vAlpha = mix(vAlpha, starAlpha, scatter);
  vColor = mix(vColor, mix(vec3(1.0), vec3(1.0, 0.55, 0.62), step(0.5, aScatter.x)), scatter);
  vOcean = mix(vOcean, 0.0, scatter);
  gl_PointSize = mix(gl_PointSize, (3.4 + aScatter.y * 0.8) * uPixelRatio, scatter);
  if (uHalo > 0.5) {
    float red = 1.0 - step(0.03, aColor.g);
    float white = step(0.2, aColor.g) * (1.0 - aOcean);
    float rim = exp(-vFacing * 14.0);
    vAlpha *= (rim * 0.55 + red * 0.5 + white * 0.12) * mix(1.0, 0.5, aOcean) * (1.0 - uColorInvert * 0.65);
    gl_PointSize *= mix(4.5, 6.5, red);
    vAlpha *= 1.0 - smoothstep(0.0, 0.6, uScatter);
    vAlpha = mix(vAlpha, starAlpha * 0.65, scatter);
    gl_PointSize = mix(gl_PointSize, (3.4 + aScatter.y * 0.8) * uPixelRatio * 4.0, scatter);
    if (vAlpha < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
  }
}
