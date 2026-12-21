import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStarField(seed = 250154) {
  const rand = mulberry32(seed);
  const stars = [];

  const baseCount = 220;
  for (let i = 0; i < baseCount; i += 1) {
    const yBias = rand() < 0.58 ? rand() * 0.44 : 0.44 + rand() * 0.56;
    const y = Math.min(0.98, Math.max(0.02, yBias));
    const x = rand();
    const radius = 0.55 + rand() * 1.1;
    const baseOpacity = 0.14 + rand() * 0.34;
    const hasGlow = rand() < 0.24;
    const glowRadius = hasGlow ? radius * (3.8 + rand() * 2.6) : 0;
    const phase = rand() * Math.PI * 2;
    stars.push({
      id: `star-${i}`,
      x,
      y,
      radius,
      baseOpacity,
      hasGlow,
      glowRadius,
      phase,
    });
  }

  // Extra star coverage in the upper 30-40%, smoothly tapering toward the middle
  const upperCount = 100;
  for (let i = 0; i < upperCount; i += 1) {
    const y = 0.02 + Math.pow(rand(), 1.3) * 0.4;
    const midFade = Math.max(0, 1 - Math.max(0, (y - 0.24) / 0.22));
    const x = rand();
    const radius = 0.5 + rand() * 0.9;
    const baseOpacity = (0.12 + rand() * 0.25) * (0.3 + 0.7 * midFade);
    const hasGlow = rand() < 0.16 && midFade > 0.35;
    const glowRadius = hasGlow ? radius * (3.2 + rand() * 2.2) : 0;
    const phase = rand() * Math.PI * 2;
    stars.push({
      id: `upper-star-${i}`,
      x,
      y,
      radius,
      baseOpacity,
      hasGlow,
      glowRadius,
      phase,
    });
  }

  return stars;
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function smoothBand(p, inStart, inEnd, outStart, outEnd) {
  const fadeIn = smoothstep(inStart, inEnd, p);
  const fadeOut = 1 - smoothstep(outStart, outEnd, p);
  return clamp01(fadeIn * fadeOut);
}

// Opacity strings rounded to 3 decimals: invisible to the eye, but it stops
// us rewriting the same style value dozens of times while the value settles.
function fmt(value) {
  return String(Math.round(value * 1000) / 1000);
}

const GRAIN_SVG =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.6  0 0 0 0 0.6  0 0 0 0 0.6  0 0 0 0.35 0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>\")";

export default function SectionGradientBand({ about, events, blogs, board }) {
  const bandRef = useRef(null);
  const bgFixedRef = useRef(null);
  const fgLayerRef = useRef(null);

  const pitchBlackRef = useRef(null);
  const wineCharcoalRef = useRef(null);
  const redCloudsLayerRef = useRef(null);
  const cloudDriftGroupRef = useRef(null);
  const cloudMorphTurbRef = useRef(null);
  const cloudMorphDispRef = useRef(null);
  const starsLayerRef = useRef(null);
  const starsParallaxRef = useRef(null);
  const starsCanvasRef = useRef(null);
  const silverMistLayerRef = useRef(null);
  const mistDriftGroupRef = useRef(null);
  const silverMistTurbRef = useRef(null);
  const silverMistDispRef = useRef(null);
  const redSideMistLayerRef = useRef(null);
  const sideMistDriftRef = useRef(null);
  const sideMistTurbRef = useRef(null);
  const sideMistDispRef = useRef(null);
  const sideEvapTurbRef = useRef(null);
  const sideEvapFuncRef = useRef(null);

  // progressRef is the eased value everything is drawn from; targetProgressRef
  // is the raw scroll position reported by ScrollTrigger.
  const progressRef = useRef(0);
  const targetProgressRef = useRef(0);
  const bandHeightRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const isMobileRef = useRef(false);
  const starDriftRef = useRef({ x: 0, y: 0 });
  const starsVisibleRef = useRef(false);
  const drawStarsRef = useRef(null);
  const kickLoopRef = useRef(null);
  const styleCacheRef = useRef(new WeakMap());
  const [reducedMotion, setReducedMotion] = useState(false);

  const stars = useMemo(() => createStarField(250154), []);

  useEffect(() => {
    const el = bandRef.current;
    if (!el) return undefined;

    bandHeightRef.current = el.offsetHeight;

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        bandHeightRef.current = entry.contentRect.height;
      }
      ScrollTrigger.refresh();
    });
    ro.observe(el);

    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const mobileMq = window.matchMedia('(max-width: 767px)');
    const syncMobile = () => {
      isMobileRef.current = mobileMq.matches;
    };
    syncMobile();

    if (typeof mobileMq.addEventListener === 'function') {
      mobileMq.addEventListener('change', syncMobile);
      return () => mobileMq.removeEventListener('change', syncMobile);
    }
    mobileMq.addListener(syncMobile);
    return () => mobileMq.removeListener(syncMobile);
  }, []);

  // Only touch the DOM when a style value actually changed.
  const setStyle = (el, prop, value) => {
    if (!el) return;
    const cache = styleCacheRef.current;
    let record = cache.get(el);
    if (!record) {
      record = {};
      cache.set(el, record);
    }
    if (record[prop] === value) return;
    record[prop] = value;
    el.style[prop] = value;
  };

  const applyAtmosphereForProgress = (p) => {
    const clamped = clamp01(p);
    const bandHeight = bandHeightRef.current;
    const scrollDeltaPx = (clamped - 0.5) * bandHeight * 0.04;
    const reduced = reducedMotionRef.current;

    const blackAlpha = 1 - smoothstep(0.21, 0.45, clamped);
    setStyle(pitchBlackRef.current, 'opacity', fmt(blackAlpha));

    const wineIn = smoothstep(0.2, 0.44, clamped);
    const wineSettle = 1 - 0.24 * smoothstep(0.5, 0.8, clamped);
    const wineOut = 1 - smoothstep(0.76, 0.98, clamped);
    const wineAlpha = clamp01(wineIn * wineSettle * wineOut);
    setStyle(wineCharcoalRef.current, 'opacity', fmt(wineAlpha));

    // Layers that are faded out are hidden so the browser doesn't paint or
    // composite their (expensive) SVG filters.
    const cloudsAlpha = smoothBand(clamped, 0.3, 0.52, 0.64, 0.88);
    setStyle(redCloudsLayerRef.current, 'opacity', fmt(cloudsAlpha));
    setStyle(redCloudsLayerRef.current, 'visibility', cloudsAlpha > 0.005 ? 'visible' : 'hidden');
    setStyle(
      cloudDriftGroupRef.current,
      'transform',
      reduced ? 'translate3d(0px, 0px, 0px)' : `translate3d(0px, ${scrollDeltaPx.toFixed(1)}px, 0px)`
    );

    const starsAlpha = 0.92 * smoothBand(clamped, 0.04, 0.28, 0.58, 0.82);
    starsVisibleRef.current = starsAlpha > 0.005;
    setStyle(starsLayerRef.current, 'opacity', fmt(starsAlpha));
    // Don't keep drawing blinking stars while they are faded out.
    setStyle(starsLayerRef.current, 'visibility', starsAlpha > 0.005 ? 'visible' : 'hidden');
    // One writer for the star transform: scroll parallax + idle drift together,
    // so the scroll handler and the animation loop never fight over it.
    const drift = starDriftRef.current;
    const starY = (scrollDeltaPx * 3.4 + (reduced ? 0 : drift.y)).toFixed(1);
    const starX = (scrollDeltaPx * 0.45 + (reduced ? 0 : drift.x)).toFixed(1);
    setStyle(
      starsParallaxRef.current,
      'transform',
      reduced ? 'translate3d(0px, 0px, 0px)' : `translate3d(${starX}px, ${starY}px, 0px)`
    );

    const mistAlpha = smoothstep(0.54, 0.88, clamped);
    setStyle(silverMistLayerRef.current, 'opacity', fmt(mistAlpha));
    setStyle(silverMistLayerRef.current, 'visibility', mistAlpha > 0.005 ? 'visible' : 'hidden');
    setStyle(
      mistDriftGroupRef.current,
      'transform',
      reduced ? 'translate3d(0px, 0px, 0px)' : `translate3d(0px, ${(scrollDeltaPx * 0.85).toFixed(1)}px, 0px)`
    );

    const sideAlpha = clamp01(mistAlpha * 1.05);
    setStyle(redSideMistLayerRef.current, 'opacity', fmt(sideAlpha));
    setStyle(redSideMistLayerRef.current, 'visibility', sideAlpha > 0.005 ? 'visible' : 'hidden');
    setStyle(
      sideMistDriftRef.current,
      'transform',
      reduced ? 'translate3d(0px, 0px, 0px)' : `translate3d(0px, ${(scrollDeltaPx * 0.95).toFixed(1)}px, 0px)`
    );
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        reducedMotionRef.current = false;
        setReducedMotion(false);

        bandHeightRef.current = bandRef.current ? bandRef.current.offsetHeight : 0;
        applyAtmosphereForProgress(progressRef.current);

        const trigger = ScrollTrigger.create({
          trigger: bandRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            // Only record the scroll position. The animation loop eases toward
            // it and writes the styles once per frame, which keeps scrolling smooth.
            targetProgressRef.current = self.progress;
            if (kickLoopRef.current) kickLoopRef.current();
          },
        });

        // Start from the right place on load / reload instead of easing in from 0.
        targetProgressRef.current = trigger.progress;
        progressRef.current = trigger.progress;
        applyAtmosphereForProgress(trigger.progress);

        gsap.utils.toArray('[data-band-reveal]', fgLayerRef.current).forEach((el) => {
          gsap.from(el, {
            autoAlpha: 0,
            y: 28,
            duration: 0.9,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          });
        });
      });

      mm.add('(prefers-reduced-motion: reduce)', () => {
        reducedMotionRef.current = true;
        setReducedMotion(true);
        applyAtmosphereForProgress(progressRef.current);

        gsap.utils.toArray('[data-band-reveal]', fgLayerRef.current).forEach((el) => {
          gsap.set(el, { clearProps: 'transform,opacity,visibility' });
        });
      });

      return () => mm.revert();
    },
    { scope: bandRef }
  );

  // Stars: one canvas instead of ~320 animated SVG nodes. Positions, sizes,
  // colours, glows and blink timing match the old SVG version; the whole field
  // is now a single cheap draw call.
  useEffect(() => {
    const canvas = starsCanvasRef.current;
    const host = starsParallaxRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Pre-rendered soft glow, scaled under the glowing stars.
    const sprite = document.createElement('canvas');
    sprite.width = 64;
    sprite.height = 64;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const gradient = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      gradient.addColorStop(0.45, 'rgba(248, 215, 220, 0.18)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      sctx.fillStyle = gradient;
      sctx.fillRect(0, 0, 64, 64);
    }

    // Per-star blink: a near-dark trough to a brighter peak. Duration and offset
    // come from the star's own phase so the field never blinks in sync.
    const meta = stars.map((star) => {
      const peak = Math.min(0.8, star.baseOpacity * 1.7);
      const trough = star.baseOpacity * 0.08;
      const duration = 2.2 + (star.phase / TAU) * 4.6;
      return {
        peak,
        trough,
        duration,
        offset: (star.phase * 9.7) % duration,
        staticOpacity: Math.min(0.6, star.baseOpacity),
      };
    });

    let cssWidth = 0;
    let cssHeight = 0;
    let dpr = 1;
    let lastSeconds = 0;

    const draw = (seconds) => {
      lastSeconds = seconds;
      if (!cssWidth || !cssHeight) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      // Same mapping as the old <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      const scale = Math.max(cssWidth, cssHeight) / 1000;
      const offsetX = (cssWidth - 1000 * scale) / 2;
      const offsetY = (cssHeight - 1000 * scale) / 2;

      ctx.fillStyle = '#f5f5f7';
      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i];
        const m = meta[i];
        const x = offsetX + star.x * 1000 * scale;
        const y = offsetY + star.y * 1000 * scale;
        if (x < -24 || x > cssWidth + 24 || y < -24 || y > cssHeight + 24) continue;

        let alpha;
        if (reducedMotion) {
          alpha = m.staticOpacity;
        } else {
          const wave = 0.5 - 0.5 * Math.cos(TAU * ((seconds + m.offset) / m.duration));
          alpha = m.trough + (m.peak - m.trough) * wave;
        }

        if (star.hasGlow) {
          const glow = star.glowRadius * scale;
          ctx.globalAlpha = alpha * 0.65;
          ctx.drawImage(sprite, x - glow, y - glow, glow * 2, glow * 2);
        }
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, star.radius * scale, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      cssWidth = host.clientWidth;
      cssHeight = host.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, isMobileRef.current ? 1.25 : 1.5);
      canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      draw(lastSeconds);
    };

    drawStarsRef.current = draw;

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(host);
    }
    resize();

    return () => {
      drawStarsRef.current = null;
      if (ro) ro.disconnect();
    };
  }, [stars, reducedMotion]);

  // One animation loop. Cheap work (easing the scroll progress, writing styles,
  // star drift) runs every frame; heavy work (blinking stars, SVG filter
  // morphing) is throttled, and the filter morphing pauses while the user scrolls.
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return undefined;

    let rafId = 0;
    let visible = true;
    let lastFrame = performance.now();
    let lastFilterUpdate = 0;
    let lastStarDraw = 0;
    let lastScrollAt = -1e9;
    const startTime = performance.now();

    const onScroll = () => {
      lastScrollAt = performance.now();
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const step = (now) => {
      rafId = 0;
      if (!visible || document.hidden || reducedMotionRef.current) return;
      rafId = requestAnimationFrame(step);

      const dt = Math.min((now - lastFrame) / 1000, 0.1);
      lastFrame = now;
      const t = (now - startTime) * 0.0005;

      // Ease the displayed progress toward the real scroll position.
      const diff = targetProgressRef.current - progressRef.current;
      if (diff !== 0) {
        progressRef.current =
          Math.abs(diff) < 0.00004 ? targetProgressRef.current : progressRef.current + diff * (1 - Math.exp(-9 * dt));
      }

      starDriftRef.current.x = Math.sin(t * 0.9) * 14;
      starDriftRef.current.y = Math.cos(t * 0.65) * 10;
      applyAtmosphereForProgress(progressRef.current);

      // Blinking stars: slow blinks don't need more than ~25 fps.
      const starInterval = isMobileRef.current ? 66 : 40;
      if (starsVisibleRef.current && drawStarsRef.current && now - lastStarDraw >= starInterval) {
        lastStarDraw = now;
        drawStarsRef.current((now - startTime) / 1000);
      }

      // SVG filter morphing is expensive: skip it while scrolling and throttle it.
      const filterInterval = isMobileRef.current ? 120 : 66;
      if (now - lastScrollAt < 160 || now - lastFilterUpdate < filterInterval) return;
      lastFilterUpdate = now;

      const p = progressRef.current;

      // Only mutate SVG filters for layers that are actually active in the current scroll band
      if (p > 0.2 && p < 0.92) {
        const baseFreqX = (0.0072 + Math.sin(t * 0.7) * 0.0012).toFixed(4);
        const baseFreqY = (0.012 + Math.cos(t * 0.6) * 0.0015).toFixed(4);
        const scaleVal = (74 + Math.sin(t * 0.8 + 0.6) * 12).toFixed(1);

        if (cloudMorphTurbRef.current) {
          cloudMorphTurbRef.current.setAttribute('baseFrequency', `${baseFreqX} ${baseFreqY}`);
        }
        if (cloudMorphDispRef.current) {
          cloudMorphDispRef.current.setAttribute('scale', scaleVal);
        }
      }

      if (p > 0.5) {
        const greyFreqX = (0.006 + Math.cos(t * 0.45) * 0.0009).toFixed(4);
        const greyFreqY = (0.01 + Math.sin(t * 0.5) * 0.0011).toFixed(4);
        const greyScale = (58 + Math.sin(t * 0.55 + 1.1) * 10).toFixed(1);

        if (silverMistTurbRef.current) {
          silverMistTurbRef.current.setAttribute('baseFrequency', `${greyFreqX} ${greyFreqY}`);
        }
        if (silverMistDispRef.current) {
          silverMistDispRef.current.setAttribute('scale', greyScale);
        }

        const sideFreqX = (0.0085 + Math.cos(t * 0.75) * 0.0012).toFixed(4);
        const sideFreqY = (0.014 + Math.sin(t * 0.65) * 0.0016).toFixed(4);
        const sideScale = (76 + Math.cos(t * 0.8 + 0.4) * 12).toFixed(1);

        const evapFreqX = (0.0052 + Math.sin(t * 0.5) * 0.0007).toFixed(4);
        const evapFreqY = (0.0082 + Math.cos(t * 0.58) * 0.0009).toFixed(4);
        const evapSlope = (2.6 + Math.sin(t * 0.68) * 0.4).toFixed(2);
        const evapIntercept = (-0.82 + Math.cos(t * 0.62 + 0.8) * 0.14).toFixed(2);

        if (sideMistTurbRef.current) {
          sideMistTurbRef.current.setAttribute('baseFrequency', `${sideFreqX} ${sideFreqY}`);
        }
        if (sideMistDispRef.current) {
          sideMistDispRef.current.setAttribute('scale', sideScale);
        }
        if (sideEvapTurbRef.current) {
          sideEvapTurbRef.current.setAttribute('baseFrequency', `${evapFreqX} ${evapFreqY}`);
        }
        if (sideEvapFuncRef.current) {
          sideEvapFuncRef.current.setAttribute('slope', evapSlope);
          sideEvapFuncRef.current.setAttribute('intercept', evapIntercept);
        }
      }
    };

    const kick = () => {
      if (rafId || !visible || document.hidden) return;
      lastFrame = performance.now();
      lastFilterUpdate = 0;
      rafId = requestAnimationFrame(step);
    };
    kickLoopRef.current = kick;

    const io =
      typeof IntersectionObserver !== 'undefined' && bgFixedRef.current
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) kick();
          })
        : null;

    if (io && bgFixedRef.current) {
      io.observe(bgFixedRef.current);
    }

    const onVisibility = () => {
      if (!document.hidden && visible) kick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      kickLoopRef.current = null;
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      if (io) io.disconnect();
    };
  }, [reducedMotion]);

  return (
    <div ref={bandRef} className="relative overflow-x-clip isolate">
      <div
        ref={bgFixedRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#000000]"
      >
        <div
          ref={pitchBlackRef}
          className="absolute inset-0 bg-[#000000]"
          style={{ opacity: 1 }}
        />

        <div
          ref={wineCharcoalRef}
          className="absolute inset-0"
          style={{
            opacity: 0,
            background:
              'radial-gradient(ellipse 115% 78% at 50% 45%, rgba(98, 12, 22, 0.54) 0%, rgba(40, 7, 13, 0.72) 52%, rgba(15, 13, 16, 0.92) 84%, rgba(0, 0, 0, 1) 100%)',
          }}
        />

        <div ref={redCloudsLayerRef} className="absolute inset-0" style={{ opacity: 0 }}>
          <div ref={cloudDriftGroupRef} className="absolute -inset-[14%] will-change-transform">
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
            >
              <defs>
                <filter id="csedRedCloudMorph" x="-25%" y="-25%" width="150%" height="150%">
                  <feTurbulence
                    ref={cloudMorphTurbRef}
                    type="fractalNoise"
                    baseFrequency="0.0072 0.012"
                    numOctaves="3"
                    seed="23"
                    result="noise"
                  />
                  <feDisplacementMap
                    ref={cloudMorphDispRef}
                    in="SourceGraphic"
                    in2="noise"
                    scale="74"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>

                <mask id="csedRedMistBreakupMask">
                  <linearGradient id="redMistVertFade" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#000000" />
                    <stop offset="17%" stopColor="#ffffff" />
                    <stop offset="45%" stopColor="#6c6c6c" />
                    <stop offset="71%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#000000" />
                  </linearGradient>
                  <linearGradient id="redMistHorizBreak" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#c2c2c2" />
                    <stop offset="26%" stopColor="#ffffff" />
                    <stop offset="51%" stopColor="#4f4f4f" />
                    <stop offset="77%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#b2b2b2" />
                  </linearGradient>
                  <rect width="1440" height="900" fill="url(#redMistVertFade)" />
                  <rect width="1440" height="900" fill="url(#redMistHorizBreak)" style={{ mixBlendMode: 'multiply' }} />
                </mask>

                <linearGradient id="csedCloudBandWash" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#140406" stopOpacity="0" />
                  <stop offset="19%" stopColor="#eb192f" stopOpacity="0.68" />
                  <stop offset="48%" stopColor="#5c0812" stopOpacity="0.22" />
                  <stop offset="77%" stopColor="#ff2238" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#0d0304" stopOpacity="0" />
                </linearGradient>
              </defs>

              <g filter="url(#csedRedCloudMorph)" mask="url(#csedRedMistBreakupMask)">
                <rect x="-130" y="-130" width="1700" height="1160" fill="url(#csedCloudBandWash)" />
              </g>
            </svg>
          </div>
        </div>

        <div ref={starsLayerRef} className="absolute inset-0" style={{ opacity: 0 }}>
          <div ref={starsParallaxRef} className="absolute -inset-[8%] will-change-transform">
            <canvas ref={starsCanvasRef} className="block h-full w-full" />
          </div>
        </div>

        <div ref={silverMistLayerRef} className="absolute inset-0" style={{ opacity: 0 }}>
          <div ref={mistDriftGroupRef} className="absolute -inset-[10%] will-change-transform">
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
            >
              <defs>
                <filter id="csedSilverMistFilter" x="-25%" y="-25%" width="150%" height="150%">
                  <feTurbulence
                    ref={silverMistTurbRef}
                    type="fractalNoise"
                    baseFrequency="0.006 0.01"
                    numOctaves="3"
                    seed="42"
                    result="mistNoise"
                  />
                  <feDisplacementMap
                    ref={silverMistDispRef}
                    in="SourceGraphic"
                    in2="mistNoise"
                    scale="58"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>

                <mask id="csedSilverWispsMask">
                  <radialGradient id="silverCenterWisps" cx="50%" cy="50%" r="55%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="65%" stopColor="#8a8a8a" />
                    <stop offset="100%" stopColor="#121212" />
                  </radialGradient>
                  <linearGradient id="silverVerticalStreaks" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#454545" />
                    <stop offset="25%" stopColor="#ffffff" />
                    <stop offset="50%" stopColor="#7a7a7a" />
                    <stop offset="75%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#454545" />
                  </linearGradient>
                  <rect width="1440" height="900" fill="url(#silverCenterWisps)" />
                  <rect width="1440" height="900" fill="url(#silverVerticalStreaks)" style={{ mixBlendMode: 'multiply' }} />
                </mask>

                <linearGradient id="csedSilverMistGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#282d35" stopOpacity="0.22" />
                  <stop offset="35%" stopColor="#9aa4b0" stopOpacity="0.41" />
                  <stop offset="55%" stopColor="#4c5460" stopOpacity="0.21" />
                  <stop offset="80%" stopColor="#8d97a4" stopOpacity="0.37" />
                  <stop offset="100%" stopColor="#12151a" stopOpacity="0.18" />
                </linearGradient>
              </defs>

              <g filter="url(#csedSilverMistFilter)" mask="url(#csedSilverWispsMask)">
                <rect x="-120" y="-120" width="1680" height="1140" fill="url(#csedSilverMistGrad)" />
              </g>
            </svg>
          </div>
        </div>

        <div ref={redSideMistLayerRef} className="absolute inset-0" style={{ opacity: 0 }}>
          <div ref={sideMistDriftRef} className="absolute -inset-[12%] will-change-transform">
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
            >
              <defs>
                <filter id="csedSideRedMistFilter" x="-25%" y="-25%" width="150%" height="150%">
                  <feTurbulence
                    ref={sideMistTurbRef}
                    type="fractalNoise"
                    baseFrequency="0.0085 0.014"
                    numOctaves="3"
                    seed="71"
                    result="sideNoise"
                  />
                  <feDisplacementMap
                    ref={sideMistDispRef}
                    in="SourceGraphic"
                    in2="sideNoise"
                    scale="76"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>

                <filter id="csedSideEvapFilter" x="-25%" y="-25%" width="150%" height="150%">
                  <feTurbulence
                    ref={sideEvapTurbRef}
                    type="fractalNoise"
                    baseFrequency="0.0052 0.0082"
                    numOctaves="2"
                    seed="97"
                    result="evapNoise"
                  />
                  <feColorMatrix type="luminanceToAlpha" in="evapNoise" result="evapAlpha" />
                  <feComponentTransfer in="evapAlpha" result="evapThreshold">
                    <feFuncA ref={sideEvapFuncRef} type="linear" slope="2.6" intercept="-0.82" />
                  </feComponentTransfer>
                </filter>

                <mask id="csedVibrantRedWispsMask">
                  <radialGradient id="sideMistSoftBounds" cx="50%" cy="50%" r="54%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="72%" stopColor="#e4e4e4" />
                    <stop offset="92%" stopColor="#424242" />
                    <stop offset="100%" stopColor="#000000" />
                  </radialGradient>

                  <linearGradient id="vibrantRedReachGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="15%" stopColor="#c6c6c6" />
                    <stop offset="26%" stopColor="#3c3c3c" />
                    <stop offset="45%" stopColor="#080808" />
                    <stop offset="55%" stopColor="#080808" />
                    <stop offset="74%" stopColor="#3c3c3c" />
                    <stop offset="85%" stopColor="#c6c6c6" />
                    <stop offset="100%" stopColor="#ffffff" />
                  </linearGradient>

                  <rect x="-120" y="-120" width="1680" height="1140" fill="url(#sideMistSoftBounds)" />
                  <rect
                    x="-120"
                    y="-120"
                    width="1680"
                    height="1140"
                    fill="url(#vibrantRedReachGrad)"
                    style={{ mixBlendMode: 'multiply' }}
                  />
                  <rect
                    x="-120"
                    y="-120"
                    width="1680"
                    height="1140"
                    fill="#ffffff"
                    filter="url(#csedSideEvapFilter)"
                    style={{ mixBlendMode: 'multiply' }}
                  />
                </mask>

                <linearGradient id="csedVibrantRedMistSweep" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#ff1e38" stopOpacity="0.72" />
                  <stop offset="21%" stopColor="#d41128" stopOpacity="0.34" />
                  <stop offset="40%" stopColor="#1c0407" stopOpacity="0.02" />
                  <stop offset="60%" stopColor="#1c0407" stopOpacity="0.02" />
                  <stop offset="79%" stopColor="#d41128" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#ff1e38" stopOpacity="0.72" />
                </linearGradient>
              </defs>

              <g filter="url(#csedSideRedMistFilter)" mask="url(#csedVibrantRedWispsMask)">
                <rect x="-120" y="-120" width="1680" height="1140" fill="url(#csedVibrantRedMistSweep)" />
              </g>
            </svg>
          </div>
        </div>

        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0) 46%, rgba(0, 0, 0, 0.64) 100%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.06] mix-blend-overlay"
          style={{ backgroundImage: GRAIN_SVG, backgroundSize: '180px 180px' }}
        />
      </div>

      <div ref={fgLayerRef} className="relative z-10 pointer-events-auto">
        {about && <div data-band-reveal>{about}</div>}
        {events && <div data-band-reveal>{events}</div>}
        {blogs && <div data-band-reveal>{blogs}</div>}
        {board && <div data-band-reveal>{board}</div>}
      </div>
    </div>
  );
}