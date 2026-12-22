varying vec3 vColor;
varying float vAlpha;
varying float vOcean;
varying float vFacing;
varying float vScatter;
varying float vPulse;
varying float vStarRelease;
uniform float uColorInvert;
uniform float uHalo;
uniform float uReference;
void main() {
  float reference = uReference * (1.0 - vScatter) * (1.0 - vStarRelease);
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5 || vAlpha < 0.01) discard;
  if (uHalo > 0.5) {
    float white = step(0.2, vColor.g) * (1.0 - vOcean);
    vec3 glow = mix(vec3(1.0, 0.045, 0.1), vec3(1.0, 0.6, 0.65), white);
    glow = mix(glow, vColor, max(vScatter, vStarRelease));
    glow = mix(glow, vec3(1.0, 0.07, 0.13), min(1.0, vPulse));
    glow = mix(glow, vec3(1.0), reference * (1.0 - vOcean) * (1.0 - min(1.0, vPulse)));
    float horizon = pow(1.0 - clamp(vFacing, 0.0, 1.0), 28.0) * reference;
    glow = mix(glow, vec3(1.0, 0.025, 0.065), horizon);
    gl_FragColor = vec4(glow, exp(-d * d * 20.0) * vAlpha * 0.6);
    return;
  }
  float alpha = (1.0 - smoothstep(0.18, 0.5, d)) * vAlpha;
  float white = step(0.2, vColor.g) * (1.0 - vOcean);
  vec3 color = mix(vColor, vec3(0.022), white * uColorInvert);
  if (vOcean > 0.5) {
    float red = 1.0 - step(0.03, vColor.g);
    color = mix(vColor, vec3(0.022), (1.0 - red) * uColorInvert);
    // Water stays sparse and neutral, with a near-side gradient rather than bright filler.
    alpha *= mix(0.4 + 0.2 * vFacing, 0.7, red);
  } else {
    // The luminous edge comes from the geographic surface, not an opaque outline.
    float horizon = pow(1.0 - vFacing, 18.0) * (1.0 - uColorInvert) * (1.0 - vStarRelease);
    vec3 edgeColor = mix(mix(vec3(1.0, 0.18, 0.25), vec3(1.0, 0.8, 0.82), white), vec3(1.0, 0.025, 0.065), reference);
    color = mix(color, edgeColor, horizon * mix(0.4, 0.9, reference));
    alpha = min(1.0, alpha * (1.0 + horizon * 0.8));
  }
  color = mix(color, vec3(1.0, 0.14, 0.2), min(0.9, vPulse));
  alpha = min(1.0, alpha * (1.0 + vPulse));
  gl_FragColor = vec4(color, alpha);
}
