import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import './WordIntro.css';

const words = ['social entrepreneurship', 'community', 'inclusion', 'listen', 'question', 'learn', 'build', 'test', 'lead', 'ideas', 'ventures', 'projects', 'collaboration', 'change', 'impact'];

export default function WordIntro() {
  const [active, setActive] = useState(() => document.documentElement.dataset.wordIntro === 'pending');
  const canvasRef = useRef(null);
  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const title = document.getElementById('hero-title');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const visual = { approach: 0, dive: 0, words: 0, solid: 1, opacity: 1 };
    const resolution = 2;
    let solid, texture, centerX = 0, centerY = 0, focusX = 0, finished = false;
    let timeline, deadline;
    const finish = () => {
      if (finished) return;
      finished = true;
      timeline?.kill();
      clearTimeout(deadline);
      root.removeAttribute('data-word-intro');
      root.style.removeProperty('--intro-earth');
      root.style.removeProperty('--intro-copy');
      root.style.removeProperty('--intro-page-scale');
      root.style.removeProperty('--intro-veil');
      setActive(false);
      window.dispatchEvent(new Event('resize'));
    };
    if (!ctx || !title || motion.matches) { finish(); return; }
    root.dataset.wordIntro = 'pending';
    const draw = () => {
      if (!solid || finished) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      const zoom = 1 + 0.32 * visual.approach + 12.68 * visual.dive;
      ctx.translate(centerX - focusX * zoom * visual.dive, centerY);
      ctx.scale(zoom, zoom);
      ctx.globalAlpha = visual.solid * visual.opacity;
      ctx.drawImage(solid, -solid.width / resolution / 2, -solid.height / resolution / 2, solid.width / resolution, solid.height / resolution);
      ctx.globalAlpha = visual.words * visual.opacity;
      ctx.drawImage(texture, -texture.width / resolution / 2, -texture.height / resolution / 2, texture.width / resolution, texture.height / resolution);
      canvas.dataset.zoom = zoom.toFixed(3);
      canvas.dataset.words = visual.words.toFixed(3);
      canvas.dataset.opacity = visual.opacity.toFixed(3);
    };
    const rebuild = () => {
      if (finished) return;
      const bounds = canvas.getBoundingClientRect();
      const style = getComputedStyle(title);
      const fontSize = Math.min(bounds.width * 0.31, bounds.height * 0.52) * resolution;
      const spacing = fontSize * 0.1;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = bounds.width * ratio;
      canvas.height = bounds.height * ratio;
      ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
      const letters = [...'CSED'];
      const widths = letters.map(letter => ctx.measureText(letter).width);
      const markWidth = widths.reduce((total, width) => total + width, 0) + spacing * 3;
      const markHeight = Math.ceil(fontSize * 1.4);
      solid = document.createElement('canvas');
      texture = document.createElement('canvas');
      solid.width = texture.width = Math.ceil(markWidth + 8);
      solid.height = texture.height = markHeight;
      const base = solid.getContext('2d');
      const field = texture.getContext('2d');
      const neutral = getComputedStyle(root).getPropertyValue('--white').trim();
      const red = getComputedStyle(root).getPropertyValue('--red').trim();
      const tiny = fontSize * (bounds.width < 768 ? 0.072 : 0.036);
      const baseline = markHeight / 2 + (ctx.measureText('CSED').actualBoundingBoxAscent - ctx.measureText('CSED').actualBoundingBoxDescent) / 2;
      base.font = ctx.font;
      field.textBaseline = 'top';
      let left = 4;
      letters.forEach((letter, letterIndex) => {
        const mask = document.createElement('canvas');
        mask.width = Math.ceil(widths[letterIndex] + 8); mask.height = markHeight;
        const ink = mask.getContext('2d');
        const color = letterIndex === 3 ? red : neutral;
        base.fillStyle = color;
        base.fillText(letter, left, baseline);
        ink.font = base.font;
        ink.fillText(letter, 4, baseline);
        const rows = document.createElement('canvas');
        rows.width = mask.width; rows.height = markHeight;
        const row = rows.getContext('2d');
        row.fillStyle = color;
        row.textBaseline = 'top';
        let wordIndex = letterIndex * 3;
        for (let y = 0; y < markHeight; y += tiny * 1.3) {
          for (let x = -tiny; x < mask.width;) {
            const word = words[wordIndex % words.length];
            row.font = `${wordIndex % 5 === 0 ? 800 : 500} ${tiny}px Inter, sans-serif`;
            row.globalAlpha = wordIndex % 5 === 0 ? 1 : 0.78;
            row.fillText(word, x, y);
            x += row.measureText(word).width + tiny * 0.65;
            wordIndex++;
          }
        }
        ink.globalCompositeOperation = 'source-in';
        ink.drawImage(rows, 0, 0);
        field.drawImage(mask, left - 4, 0);
        if (letterIndex === 2) focusX = (left + widths[letterIndex] * 0.15 - solid.width / 2) / resolution;
        left += widths[letterIndex] + spacing;
      });
      centerX = bounds.width / 2;
      centerY = bounds.height / 2;
      draw();
    };
    rebuild();
    document.fonts.ready.then(rebuild);
    timeline = gsap.timeline({ onUpdate: draw, onComplete: () => finish() });
    timeline.to(visual, { approach: 1, duration: 3, ease: 'power1.inOut' }, 0)
      .to(visual, { words: 1, duration: 2.1, ease: 'power1.inOut' }, 0.5)
      .to(visual, { solid: 0.08, duration: 2.1, ease: 'power1.inOut' }, 0.5)
      .to(visual, { dive: 1, duration: 0.95, ease: 'power3.in' }, 2.7)
      .to(visual, { opacity: 0, duration: 0.35, ease: 'power1.in' }, 3.3)
      .to(root, { '--intro-veil': 0, duration: 0.35, ease: 'power1.inOut' }, 3.65)
      .to(root, { '--intro-page-scale': 1, duration: 0.8, ease: 'power2.out' }, 3.7)
      .to(root, { '--intro-earth': 1, '--intro-copy': 1, duration: 0.8, ease: 'power1.out' }, 3.7);
    deadline = setTimeout(() => finish(), 4700);
    const options = { signal: controller.signal, passive: true };
    window.addEventListener('scroll', () => { if (window.scrollY > 4) finish(); }, options);
    for (const event of ['wheel', 'touchmove', 'hashchange', 'pagehide']) window.addEventListener(event, () => finish(), options);
    window.addEventListener('pointerdown', () => finish(), options);
    window.addEventListener('keydown', event => {
      if (['Tab', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) finish();
    }, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); }, options);
    motion.addEventListener('change', () => { if (motion.matches) finish(); }, options);
    window.addEventListener('resize', () => finish(), options);
    return () => {
      finished = true;
      timeline.kill();
      clearTimeout(deadline);
      controller.abort();
      root.removeAttribute('data-word-intro');
      root.style.removeProperty('--intro-earth');
      root.style.removeProperty('--intro-copy');
      root.style.removeProperty('--intro-page-scale');
      root.style.removeProperty('--intro-veil');
    };
  }, [active]);
  if (!active) return null;
  return <div className="word-intro">
    <canvas ref={canvasRef} aria-hidden="true" />
  </div>;
}
