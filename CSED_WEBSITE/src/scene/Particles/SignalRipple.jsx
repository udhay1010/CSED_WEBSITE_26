import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useIntroStore } from '../../store/introStore';
import { getSignalRadius, INTRO_SPARK_ORIGIN } from './globeIntro';

const source = new Vector3(...INTRO_SPARK_ORIGIN);
const tangent = new Vector3(0, 1, 0).cross(source).normalize();
const bitangent = source.clone().cross(tangent).normalize();
const vertex = `
  uniform float uRadius;
  uniform float uPixelRatio;
  uniform vec3 uSource;
  uniform vec3 uTangent;
  uniform vec3 uBitangent;
  varying float vAlpha;
  void main() {
    float radius = max(0.0, uRadius + position.y);
    vec3 direction = uSource * cos(radius) + (uTangent * cos(position.x) + uBitangent * sin(position.x)) * sin(radius);
    vec4 view = modelViewMatrix * vec4(direction * 1.002, 1.0);
    float facing = dot(normalize(normalMatrix * direction), normalize(-view.xyz));
    float alpha = position.z < 0.25 ? 1.1 : position.z < 0.75 ? 0.15 : 0.1;
    vAlpha = smoothstep(0.0, 0.08, facing) * alpha;
    gl_Position = projectionMatrix * view;
    gl_PointSize = (position.z < 0.25 ? 2.0 : 6.0) * uPixelRatio;
  }`;
const fragment = `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = exp(-d * d * 16.0) * vAlpha * uOpacity;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(1.0, 0.035, 0.095, alpha);
  }`;

export default function SignalRipple({ compact }) {
  const points = useRef(), material = useRef();
  const positions = useMemo(() => {
    const count = compact ? 1800 : 3600, values = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const innerGlow = i % 4 === 0, edgeGlow = i % 4 === 1;
      values[i * 3] = i / count * Math.PI * 2;
      values[i * 3 + 1] = innerGlow ? -0.006 - (Math.sin(i * 127.1) * 0.5 + 0.5) * 0.025 : 0;
      values[i * 3 + 2] = innerGlow ? 1 : edgeGlow ? 0.5 : 0;
    }
    return values;
  }, [compact]);
  useFrame(({ gl }) => {
    const motion = useIntroStore.getState().introMotion;
    const progress = motion?.ripple ?? 0;
    points.current.visible = Boolean(motion && progress > 0 && progress < 1);
    material.current.uniforms.uRadius.value = getSignalRadius(progress);
    material.current.uniforms.uPixelRatio.value = gl.getPixelRatio();
    material.current.uniforms.uOpacity.value = Math.min(1, progress * 25) * (1 - Math.max(0, (progress - 0.75) / 0.25));
  });
  return <points ref={points} name="signal-ripple" frustumCulled={false} renderOrder={2}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false}
      uniforms={{ uRadius: { value: 0 }, uPixelRatio: { value: 1 }, uOpacity: { value: 0 }, uSource: { value: source }, uTangent: { value: tangent }, uBitangent: { value: bitangent } }} />
  </points>;
}
