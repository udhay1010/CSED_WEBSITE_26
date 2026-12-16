import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide } from 'three';
import { CAMERA_DISTANCE, GLOBE_VIEW_ROTATION, getGlobePose, getAboutScatter } from './particleConfig';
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
  varying vec3 vViewPosition;
  varying vec3 vCenter;
  varying float vRadius;
  void main() {
    float impact = length(cross(normalize(vViewPosition), vCenter));
    // The atmosphere is a rim, including when the depth-only core dissolves.
    if (impact < vRadius) discard;
    float altitude = max(0.0, impact / vRadius - 1.0);
    float edge = exp(-pow(altitude / 0.003, 1.4)) * 0.16;
    float haze = exp(-pow(altitude / 0.016, 1.2)) * 0.26;
    gl_FragColor = vec4(1.0, 0.015, 0.045, (edge + haze) * uOpacity);
  }`;

export default function GlobeMesh({ isLand, nightLights, compact, reducedMotion }) {
  const outer = useRef(), spin = useRef(), axis = useRef(), core = useRef(), atmosphere = useRef(), connections = useRef();
  useFrame(({ size, camera }) => {
    const state = useIntroStore.getState();
    const p = state.scrollProgress;
    const motion = state.introMotion;
    const scatter = getAboutScatter(p);
    const pose = getGlobePose(size.width, size.height, p);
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
    core.current.material.colorWrite = true;
    core.current.visible = scatter === 0;
    connections.current.visible = false;
    atmosphere.current.uniforms.uOpacity.value = Math.max(0, 1 - scatter * 4) * (motion ? Math.min(1, motion.ripple * 2) : 1);
  }, -1);
  return (
    <group ref={outer}>
      <mesh ref={core}>
        <sphereGeometry args={[0.998, 192, 128]} />
        {/* Depth-only core hides far-side links without painting over the page. */}
        <meshBasicMaterial color="#050505" colorWrite={false} />
      </mesh>
      <group ref={axis}>
        {/* Centre 90°E after accounting for the existing axial tilt and hero camera angle. */}
        <group ref={spin} rotation={GLOBE_VIEW_ROTATION}>
          <ParticleSystem isLand={isLand} nightLights={nightLights} compact={compact} />
          <VelloreBeacon />
          <SignalRipple compact={compact} />
          <group ref={connections}><GlobeConnections isLand={isLand} reducedMotion={reducedMotion} /></group>
        </group>
      </group>
      <mesh name="globe-atmosphere">
        <sphereGeometry args={[1.025, 192, 128]} />
        <shaderMaterial ref={atmosphere} uniforms={{ uOpacity: { value: 1 } }} vertexShader={atmosphereVertex} fragmentShader={atmosphereFragment} transparent depthWrite={false} side={BackSide} />
      </mesh>
    </group>
  );
}
