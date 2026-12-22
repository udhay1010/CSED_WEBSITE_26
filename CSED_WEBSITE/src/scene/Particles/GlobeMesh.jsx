import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide } from 'three';
import { CAMERA_DISTANCE, GLOBE_VIEW_ROTATION, getGlobePose, getAboutScatter, getGlobeSurfaceOpacity } from './particleConfig';
import { useIntroStore } from '../../store/introStore';
import ParticleSystem from './ParticleSystem';
import GlobeConnections from './GlobeConnections';
import { getIntroCameraPose } from './globeIntro';
import VelloreBeacon from './VelloreBeacon';
import SignalRipple from './SignalRipple';

const atmosphereVertex = `
  varying vec3 vViewPosition;
  varying vec3 vCenter;
  varying float vRadius;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = view.xyz;
    vCenter = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vRadius = length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix * view;
  }`;
const atmosphereFragment = `
  uniform float uOpacity;
  uniform float uFog;
  uniform float uPhase;
  varying vec3 vViewPosition;
  varying vec3 vCenter;
  varying float vRadius;
  void main() {
    float impact = length(cross(normalize(vViewPosition), vCenter));
    if (uFog > 0.5) {
      float altitude = impact / vRadius - 1.0;
      if (altitude < -0.025) discard;
      float angle = atan(vViewPosition.y - vCenter.y, vViewPosition.x - vCenter.x);
      float fold = sin(angle * 3.0 + uPhase * 2.0) * 0.04
        + sin(angle * 7.0 - uPhase * 1.4) * 0.018;
      float width = 0.045 + uPhase * 0.17;
      float density = (altitude - 0.035 - uPhase * 0.1 - fold) / width;
      float cloud = exp(-density * density * 2.0);
      float gaps = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(angle * 4.0 + sin(angle * 9.0) + uPhase), 2.0);
      float innerFade = smoothstep(-0.025, 0.025, altitude);
      gl_FragColor = vec4(1.0, 0.025, 0.075, cloud * gaps * innerFade * uOpacity);
      return;
    }
    // The atmosphere is a rim, including when the depth-only core dissolves.
    if (impact < vRadius) discard;
    float altitude = max(0.0, impact / vRadius - 1.0);
    float edge = exp(-pow(altitude / 0.003, 1.4)) * 0.16;
    float haze = exp(-pow(altitude / 0.016, 1.2)) * 0.26;
    gl_FragColor = vec4(1.0, 0.015, 0.045, (edge + haze) * uOpacity);
  }`;

export default function GlobeMesh({ isLand, nightLights, compact, reducedMotion }) {
  const outer = useRef(), spin = useRef(), axis = useRef(), core = useRef(), atmosphere = useRef(), fog = useRef(), connections = useRef();
  useFrame(({ size, camera }) => {
    const state = useIntroStore.getState();
    const p = state.scrollProgress;
    const motion = state.introMotion;
    const scatter = getAboutScatter(p);
    const pose = getGlobePose(size.width, size.height, reducedMotion ? Math.min(p, 0.5) : p);
    const surfaceOpacity = getGlobeSurfaceOpacity(p);
    if (motion) {
      const view = getIntroCameraPose(size.width, size.height, motion.camera);
      camera.position.fromArray(view.position);
      camera.lookAt(...view.target);
    } else {
      camera.position.set(0, 0, CAMERA_DISTANCE);
      camera.rotation.set(0, 0, 0);
    }
    camera.updateMatrixWorld();
    outer.current.position.set(pose.x, pose.y, 0);
    outer.current.scale.setScalar(pose.radius);
    // Lift Vellore into the visible hemisphere for the reference close-up.
    spin.current.rotation.set(...GLOBE_VIEW_ROTATION);
    axis.current.rotation.z = 0;
    core.current.material.opacity = surfaceOpacity;
    core.current.material.depthWrite = surfaceOpacity === 1;
    core.current.visible = surfaceOpacity > 0;
    connections.current.visible = false;
    atmosphere.current.uniforms.uOpacity.value = surfaceOpacity * (motion ? Math.min(1, motion.ripple * 2) : 1);
    fog.current.uniforms.uPhase.value = scatter;
    fog.current.uniforms.uOpacity.value = reducedMotion ? 0 : Math.sin(Math.PI * Math.max(0, Math.min(1, (scatter - 0.1) / 0.8))) * 0.13;
    fog.current.visible = !reducedMotion && scatter > 0.1 && scatter < 0.9;
  }, -1);
  return (
    <group ref={outer}>
      <mesh ref={core} renderOrder={-1}>
        <sphereGeometry args={[0.998, 192, 128]} />
        {/* Occlude far-side particles while the core fades with the visible surface. */}
        <meshBasicMaterial color="#050505" transparent />
      </mesh>
      <group ref={axis}>
        {/* Centre 90°E after accounting for the existing axial tilt and hero camera angle. */}
        <group ref={spin} rotation={GLOBE_VIEW_ROTATION}>
          <ParticleSystem isLand={isLand} nightLights={nightLights} compact={compact} reducedMotion={reducedMotion} />
          <VelloreBeacon />
          <SignalRipple compact={compact} />
          <group ref={connections}><GlobeConnections isLand={isLand} reducedMotion={reducedMotion} /></group>
        </group>
      </group>
      <mesh name="globe-atmosphere">
        <sphereGeometry args={[1.025, 192, 128]} />
        <shaderMaterial ref={atmosphere} uniforms={{ uOpacity: { value: 1 }, uFog: { value: 0 }, uPhase: { value: 0 } }} vertexShader={atmosphereVertex} fragmentShader={atmosphereFragment} transparent depthWrite={false} side={BackSide} />
      </mesh>
      <mesh name="globe-release-fog">
        <sphereGeometry args={[1.45, 96, 64]} />
        <shaderMaterial ref={fog} visible={false} uniforms={{ uOpacity: { value: 0 }, uFog: { value: 1 }, uPhase: { value: 0 } }} vertexShader={atmosphereVertex} fragmentShader={atmosphereFragment} transparent depthWrite={false} side={BackSide} />
      </mesh>
    </group>
  );
}
