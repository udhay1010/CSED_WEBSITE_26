import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { createParticleGeometry, createStarGeometry } from './ParticleGeometry';
import { createParticleMaterial } from './ParticleMaterial';
import { PARTICLE_COUNT, getAboutScatter, getGlobeSurfaceOpacity } from './particleConfig';
import { useIntroStore } from '../../store/introStore';
import { getSignalRadius, INTRO_SPARK_ORIGIN } from './globeIntro';

export default function ParticleSystem({ isLand, nightLights, compact, reducedMotion }) {
  const geometry = useMemo(() => createParticleGeometry(isLand, compact ? 48000 : PARTICLE_COUNT, nightLights), [isLand, nightLights, compact]);
  const starGeometry = useMemo(() => createStarGeometry(geometry), [geometry]);
  const material = useMemo(() => createParticleMaterial(), []);
  const haloMaterial = useMemo(() => createParticleMaterial(true), []);
  const points = useRef();
  const halo = useRef();
  const copyRanges = useRef([]);
  const copyDirty = useRef(true);
  const copyCount = useRef(0);
  useEffect(() => {
    // Measure individual text lines, never the wide hero container.
    const root = document.querySelector('.hero-details');
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      copyRanges.current.push(range);
    }
    const markDirty = () => { copyDirty.current = true; };
    const observer = new ResizeObserver(markDirty);
    observer.observe(root);
    window.addEventListener('scroll', markDirty, { passive: true });
    window.addEventListener('resize', markDirty);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', markDirty);
      window.removeEventListener('resize', markDirty);
      copyRanges.current = [];
    };
  }, []);
  const spark = useMemo(() => new Vector3(), []);
  useEffect(() => { useIntroStore.setState({ globeReady: true }); }, []);
  useEffect(() => () => { geometry.dispose(); starGeometry.dispose(); }, [geometry, starGeometry]);
  useEffect(() => () => { material.dispose(); haloMaterial.dispose(); }, [material, haloMaterial]);
  useFrame(({ gl, viewport, size, camera, clock }) => {
    const state = useIntroStore.getState();
    const progress = getAboutScatter(state.scrollProgress);
    const motion = useIntroStore.getState().introMotion;
    const copyOpacity = (motion?.copy ?? 1) * useIntroStore.getState().heroOpacity;
    const rects = material.uniforms.uCopyRects.value;
    if (copyOpacity > 0 && (motion || copyDirty.current)) {
      let rectCount = 0;
      for (const range of copyRanges.current) for (const rect of range.getClientRects()) {
        if (rectCount === rects.length || rect.width < 1 || rect.bottom < 0 || rect.top > size.height) continue;
        rects[rectCount++].set(rect.left - 3, rect.top - 3, rect.right + 3, rect.bottom + 3);
      }
      copyCount.current = rectCount;
      copyDirty.current = false;
    }
    const surfaceOpacity = getGlobeSurfaceOpacity(state.scrollProgress);
    if (motion) {
      points.current.updateWorldMatrix(true, false);
      spark.fromArray(INTRO_SPARK_ORIGIN).applyMatrix4(points.current.matrixWorld).project(camera);
      motion.origin.x = (spark.x + 1) * size.width / 2;
      motion.origin.y = (1 - spark.y) * size.height / 2;
    }
    for (const mesh of [points.current, halo.current]) {
      mesh.geometry = surfaceOpacity === 0 ? starGeometry : geometry;
      mesh.material.uniforms.uPixelRatio.value = gl.getPixelRatio();
      mesh.material.uniforms.uColorInvert.value = 0;
      mesh.material.uniforms.uScale.value = 1 - progress * 0.2;
      mesh.material.uniforms.uScatter.value = progress;
      mesh.material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
      mesh.material.uniforms.uSurfaceOpacity.value = surfaceOpacity;
      mesh.material.uniforms.uTime.value = reducedMotion ? 0 : clock.elapsedTime;
      mesh.material.uniforms.uViewport.value.set(viewport.width, viewport.height);
      mesh.material.uniforms.uReveal.value = motion ? getSignalRadius(motion.ripple) : Math.PI + 0.1;
      mesh.material.uniforms.uCopyRects.value = rects;
      mesh.material.uniforms.uCopyRectCount.value = copyOpacity > 0 ? copyCount.current : 0;
      mesh.material.uniforms.uCopyOpacity.value = copyOpacity;
      mesh.material.uniforms.uScreenSize.value.set(size.width, size.height);
      // Keep each surface particle's night-light look until it actually scatters.
      mesh.material.uniforms.uReference.value = 1;
      mesh.material.uniforms.uSignal.value.set(motion?.spark ?? 0, motion?.ripple ?? 0);
    }
  });
  return <>
    <points ref={halo} geometry={geometry} material={haloMaterial} frustumCulled={false} />
    <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
  </>;
}
