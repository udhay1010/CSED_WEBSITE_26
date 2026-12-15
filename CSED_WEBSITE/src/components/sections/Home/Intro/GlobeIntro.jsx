import { useLayoutEffect, useState } from 'react';
import gsap from 'gsap';
import { useIntroStore } from '../../../../store/introStore';
import { GLOBE_INTRO_DURATION } from '../../../../scene/Particles/globeIntro';
import './GlobeIntro.css';

export default function GlobeIntro() {
  const [eligible] = useState(() => document.documentElement.hasAttribute('data-globe-intro'));
  useLayoutEffect(() => {
    if (!eligible) return;
    const root = document.documentElement;
    root.dataset.globeIntro = 'pending';
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const introMotion = { camera: 0, spark: 0, ripple: 0, copy: 0, origin: { x: innerWidth / 2, y: innerHeight * 0.65 } };
    useIntroStore.setState({ introMotion, introComplete: false });
    root.style.setProperty('--intro-content-y', '18px');
    let finished = false;
    const reset = () => {
      root.removeAttribute('data-globe-intro');
      for (const name of ['earth', 'copy', 'content-y', 'title', 'details']) root.style.removeProperty(`--intro-${name}`);
      useIntroStore.setState({ introMotion: null, introComplete: true });
    };
    const timeline = gsap.timeline({ paused: true });
    timeline.set(root, { '--intro-earth': 1 }, 0)
      .to(introMotion, { spark: 1, duration: 0.45, ease: 'sine.out' }, 0)
      .to(introMotion, { ripple: 1, duration: 3.2, ease: 'none' }, 0.8)
      .to(introMotion, { camera: 1, duration: 4.3, ease: 'sine.inOut' }, 0.8)
      .to(root, { '--intro-title': 1, '--intro-content-y': '0px', duration: 1.3, ease: 'sine.inOut' }, 3.7)
      .to(root, { '--intro-copy': 1, '--intro-details': 1, duration: 1.2, ease: 'sine.inOut' }, 5.3)
      .to(introMotion, { copy: 1, duration: 1.2, ease: 'sine.inOut' }, 5.3);
    const startedAt = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      timeline.totalTime(Math.min(elapsed, GLOBE_INTRO_DURATION), true);
      if (elapsed >= GLOBE_INTRO_DURATION) finish();
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      timeline.kill(); gsap.ticker.remove(tick);
      clearTimeout(deadline); clearTimeout(readiness);
      controller.abort(); reset();
      window.dispatchEvent(new Event('resize'));
    };
    const deadline = setTimeout(finish, GLOBE_INTRO_DURATION * 1000 + 150);
    const readiness = setTimeout(() => { if (!useIntroStore.getState().globeReady) finish(); }, 700);
    const options = { signal: controller.signal, passive: true };
    window.addEventListener('scroll', () => { if (scrollY > 4) finish(); }, options);
    for (const event of ['wheel', 'touchmove', 'pointerdown', 'hashchange', 'pagehide', 'resize']) window.addEventListener(event, finish, options);
    window.addEventListener('keydown', event => {
      if (['Tab', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) finish();
    }, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); }, options);
    motion.addEventListener('change', () => { if (motion.matches) finish(); }, options);
    if (motion.matches) finish(); else gsap.ticker.add(tick);
    return () => {
      finished = true; timeline.kill(); gsap.ticker.remove(tick);
      clearTimeout(deadline); clearTimeout(readiness); controller.abort(); reset();
    };
  }, [eligible]);
  return null;
}
