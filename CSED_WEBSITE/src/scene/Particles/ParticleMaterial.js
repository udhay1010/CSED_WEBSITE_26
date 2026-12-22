import * as THREE from 'three';
import vertexShader from '../../shaders/particleVertex.glsl';
import fragmentShader from '../../shaders/particleFragment.glsl';
import { INTRO_SPARK_ORIGIN } from './globeIntro';

export function createParticleMaterial(halo = false) {
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false,
    uniforms: {
      uCopyRects: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
      uCopyRectCount: { value: 0 }, uCopyOpacity: { value: 0 }, uScreenSize: { value: new THREE.Vector2() },
      uReference: { value: 0 }, uSignal: { value: new THREE.Vector2() }, uSignalOrigin: { value: new THREE.Vector3(...INTRO_SPARK_ORIGIN) },
      uPixelRatio: { value: 1 }, uColorInvert: { value: 0 }, uScale: { value: 1 }, uHalo: { value: halo ? 1 : 0 },
      uScatter: { value: 0 }, uViewport: { value: new THREE.Vector2() }, uReveal: { value: Math.PI + 0.1 },
      uReducedMotion: { value: 0 },
      uSurfaceOpacity: { value: 1 },
      uTime: { value: 0 },
    },
  });
}
