import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector2, Vector3 } from 'three';
import { useIntroStore } from '../../store/introStore';
import { getSignalRadius, INTRO_SPARK_ORIGIN } from './globeIntro';

const source = new Vector3(...INTRO_SPARK_ORIGIN);
const tangent = new Vector3(0, 1, 0).cross(source).normalize();
const bitangent = source.clone().cross(tangent).normalize();
const vertex = `
  uniform float uRadius;
  uniform float uPixelRatio;
  uniform vec2 uScreenSize;
  uniform vec3 uSource;
  uniform vec3 uTangent;
  uniform vec3 uBitangent;
  varying float vAlpha;
  varying float vGlow;
  void main() {
    vec3 around = uTangent * cos(position.x) + uBitangent * sin(position.x);
    vec3 center = uSource * cos(uRadius) + around * sin(uRadius);
    vec3 radial = -uSource * sin(uRadius) + around * cos(uRadius);
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(center * 1.002, 1.0);
    vec4 derivative = projectionMatrix * modelViewMatrix * vec4(radial * 1.002, 0.0);
    vec2 screenDerivative = (derivative.xy * clip.w - clip.xy * derivative.w) / (clip.w * clip.w) * uScreenSize * 0.5;
    // A gently irregular three-row band keeps its width throughout the camera move.
    float spacing = min(0.02, 3.0 / max(20.0, length(screenDerivative)));
    float radius = max(0.0, uRadius + position.y * spacing);
    vec3 direction = uSource * cos(radius) + around * sin(radius);
    vec4 view = modelViewMatrix * vec4(direction * 1.002, 1.0);
    float facing = dot(normalize(normalMatrix * direction), normalize(-view.xyz));
    float alpha = position.z > 0.5 ? 0.045 : 0.12;
    float variation = 0.65 + 0.35 * (0.5 + 0.5 * sin(position.x * 7.0 + sin(position.x * 3.0)));
    vAlpha = smoothstep(0.0, 0.08, facing) * alpha * variation;
    vGlow = position.z;
    gl_Position = projectionMatrix * view;
    gl_PointSize = (position.z > 0.5 ? 19.0 : 9.0) * uPixelRatio;
  }`;
const fragment = `
  uniform float uOpacity;
  varying float vAlpha;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    // Both layers fade from their centre; there is no solid particle core.
    float profile = exp(-d * d * (vGlow > 0.5 ? 12.0 : 18.0)) * (1.0 - smoothstep(0.28, 0.5, d));
    float alpha = profile * vAlpha * uOpacity;
    if (alpha < 0.001) discard;
    gl_FragColor = vec4(1.0, 0.035, 0.095, alpha);
  }`;

export default function SignalRipple({ compact }) {
  const points = useRef(), material = useRef();
  const positions = useMemo(() => {
    const samples = compact ? 320 : 640, values = new Float32Array(samples * 3 * 2 * 3);
    let offset = 0;
    for (let i = 0; i < samples; i++) for (let row = -1; row <= 1; row++) {
      for (const glow of [1, 0]) {
        values[offset++] = (i + (row + 1) * 0.34 + Math.sin(i * 73.1 + row * 19.7) * 0.25) / samples * Math.PI * 2;
        values[offset++] = row + Math.sin((i * 3 + row) * 127.1) * 0.55;
        values[offset++] = glow;
      }
    }
    return values;
  }, [compact]);
  useFrame(({ gl, size }) => {
    const motion = useIntroStore.getState().introMotion;
    const progress = motion?.ripple ?? 0;
    points.current.visible = Boolean(motion && progress > 0 && progress < 1);
    material.current.uniforms.uRadius.value = getSignalRadius(progress);
    material.current.uniforms.uPixelRatio.value = gl.getPixelRatio();
    material.current.uniforms.uScreenSize.value.set(size.width, size.height);
    material.current.uniforms.uOpacity.value = Math.min(1, progress * 25) * (1 - Math.max(0, (progress - 0.75) / 0.25));
  });
  return <points ref={points} name="signal-ripple" frustumCulled={false} renderOrder={2}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false}
      uniforms={{ uRadius: { value: 0 }, uPixelRatio: { value: 1 }, uScreenSize: { value: new Vector2(1, 1) }, uOpacity: { value: 0 }, uSource: { value: source }, uTangent: { value: tangent }, uBitangent: { value: bitangent } }} />
  </points>;
}
