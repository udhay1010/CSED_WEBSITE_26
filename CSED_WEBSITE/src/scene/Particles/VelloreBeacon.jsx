import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useIntroStore } from '../../store/introStore';
import { INTRO_SPARK_ORIGIN } from './globeIntro';
import { getAboutScatter } from './particleConfig';

const position = new Float32Array(INTRO_SPARK_ORIGIN.map(value => value * 1.003));
const vertex = `
  uniform float uPixelRatio;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = 32.0 * uPixelRatio;
  }`;
const fragment = `
  uniform float uOpacity;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float glow = exp(-d * d * 28.0) * 0.9;
    float core = 1.0 - smoothstep(0.035, 0.105, d);
    float alpha = (core + glow) * uOpacity * (1.0 - smoothstep(0.4, 0.5, d));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(mix(vec3(1.0, 0.025, 0.08), vec3(1.0, 0.9, 0.85), core), alpha);
  }`;

export default function VelloreBeacon() {
  const material = useRef();
  useFrame(({ gl }) => {
    const { introMotion, scrollProgress } = useIntroStore.getState();
    material.current.uniforms.uOpacity.value = (introMotion?.spark ?? 1) * Math.max(0, 1 - getAboutScatter(scrollProgress) / 0.25);
    material.current.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });
  return <points name="vellore-beacon" frustumCulled={false} renderOrder={10}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[position, 3]} /></bufferGeometry>
    <shaderMaterial ref={material} uniforms={{ uOpacity: { value: 0 }, uPixelRatio: { value: 1 } }}
      vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false} depthTest={false} />
  </points>;
}
