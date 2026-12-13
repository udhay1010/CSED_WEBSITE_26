import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import './WordIntro.css';

const words = ['social entrepreneurship', 'community', 'inclusion', 'listen', 'question', 'learn', 'build', 'test', 'lead', 'ideas', 'ventures', 'projects', 'collaboration', 'change', 'impact'];

// Centre lines follow each letter's strokes; the glyph mask keeps their edges exact.
const wordPaths = {
  C: ['M 83,17 C 12,-8 -7,90 60,89 Q 76,89 86,79'],
  S: ['M 82,18 C 25,-10 0,40 49,49 C 108,62 80,112 16,82'],
  E: ['M 17,8 L 17,92', 'M 38,12 L 94,12', 'M 38,49 L 82,49', 'M 38,88 L 94,88'],
  D: ['M 17,8 L 17,92', 'M 38,12 C 109,4 109,96 38,88'],
};

function drawWordPaths(context, letter, metrics, top, fontSize, color, letterIndex) {
  const size = fontSize * 0.032;
  const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
  const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  context.fillStyle = color;
  context.textBaseline = 'middle';
  let wordIndex = letterIndex * 3;
  for (const definition of wordPaths[letter]) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', definition);
    const length = path.getTotalLength();
    // Sample in pixel space so letters keep natural spacing on unequal axes.
    const points = [];
    let distance = 0;
    for (let step = 0; step <= 400; step++) {
      const point = path.getPointAtLength(length * step / 400);
      const x = 4 - metrics.actualBoundingBoxLeft + point.x * width / 100;
      const y = top + point.y * height / 100;
      if (step) distance += Math.hypot(x - points[step - 1].x, y - points[step - 1].y);
      points.push({ x, y, distance });
    }
    const sample = position => {
      const index = Math.max(1, points.findIndex(point => point.distance >= position));
      const a = points[index - 1], b = points[index];
      const t = Math.max(0, Math.min(1, (position - a.distance) / (b.distance - a.distance || 1)));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    };
    for (const lane of [-1.5, -0.5, 0.5, 1.5]) {
      let cursor = size * 0.5;
      while (cursor < distance - size * 2) {
        let word = words[wordIndex++ % words.length];
        context.font = `${Math.abs(lane) < 1 ? 700 : 500} ${size}px Inter, sans-serif`;
        let wordWidth = context.measureText(word).width;
        if (cursor + wordWidth > distance - size * 0.5) {
          word = ['impact', 'build', 'lead', 'test'].find(candidate => cursor + context.measureText(candidate).width <= distance - size * 0.5);
          if (!word) break;
          wordWidth = context.measureText(word).width;
        }
        const reverse = Math.cos(sample(cursor + wordWidth / 2).angle) < 0;
        let advance = 0;
        context.globalAlpha = Math.abs(lane) < 1 ? 1 : 0.82;
        for (const character of word) {
          const characterWidth = context.measureText(character).width;
          const position = cursor + (reverse ? wordWidth - advance - characterWidth / 2 : advance + characterWidth / 2);
          const point = sample(position);
          const offset = lane * size * 1.18;
          context.save();
          context.translate(point.x - Math.sin(point.angle) * offset, point.y + Math.cos(point.angle) * offset);
          context.rotate(point.angle + (reverse ? Math.PI : 0));
          context.fillText(character, -characterWidth / 2, 0);
          context.restore();
          advance += characterWidth;
        }
        cursor += wordWidth + size * 0.65;
      }
    }
  }
}

function fillWordGaps(context, glyph, fontSize, color, seed) {
  const { width, height } = glyph.canvas;
  const silhouette = glyph.getImageData(0, 0, width, height).data;
  const occupied = context.getImageData(0, 0, width, height).data;
  const size = fontSize * 0.022;
  const shortWords = ['build', 'lead', 'ideas', 'test', 'impact'];
  context.font = `500 ${size}px Inter, sans-serif`;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillStyle = color;
  context.globalAlpha = 0.8;
  let wordIndex = seed;
  // Fit complete, smaller words into the real silhouette, including its corners.
  // Reserve their entire footprint so neighbours and the main ribbons stay apart.
  for (let y = size / 2; y < height; y += size * 0.9) {
    for (let x = size / 2; x < width; x += size * 0.9) {
      const center = (Math.floor(y) * width + Math.floor(x)) * 4 + 3;
      if (silhouette[center] < 200 || occupied[center] > 16) continue;
      const word = shortWords[wordIndex % shortWords.length];
      const halfWidth = context.measureText(word).width / 2 + size * 0.18;
      for (const angle of [0, Math.PI / 2, -Math.PI / 4, Math.PI / 4]) {
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const footprint = [];
        let fits = true;
        for (let dy = -size * 0.65; dy <= size * 0.65 && fits; dy += 2) {
          for (let dx = -halfWidth; dx <= halfWidth; dx += 2) {
            const px = Math.round(x + dx * cos - dy * sin);
            const py = Math.round(y + dx * sin + dy * cos);
            const pixel = (py * width + px) * 4 + 3;
            if (px < 0 || px >= width || py < 0 || py >= height || silhouette[pixel] < 200 || occupied[pixel] > 16) {
              fits = false;
              break;
            }
            footprint.push(pixel);
          }
        }
        if (!fits) continue;
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        context.fillText(word, 0, 0);
        context.restore();
        for (const pixel of footprint) {
          for (const offset of [-width * 4, 0, width * 4]) {
            occupied[pixel + offset - 4] = occupied[pixel + offset] = occupied[pixel + offset + 4] = 255;
          }
        }
        wordIndex++;
        break;
      }
    }
  }
}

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
    const visual = { travel: 0, words: 0, solid: 1, opacity: 1 };
    const resolution = 2;
    let solid, texture, centerX = 0, centerY = 0, focusX = 0, finished = false;
    let timeline, deadline, tick;
    const finish = () => {
      if (finished) return;
      finished = true;
      timeline?.kill();
      if (tick) gsap.ticker.remove(tick);
      clearTimeout(deadline);
      root.removeAttribute('data-word-intro');
      root.style.removeProperty('--intro-earth');
      root.style.removeProperty('--intro-copy');
      root.style.removeProperty('--intro-page-scale');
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
      const zoom = 14 ** (visual.travel * visual.travel);
      canvas.dataset.zoom = zoom.toFixed(3);
      canvas.dataset.words = visual.words.toFixed(3);
      canvas.dataset.opacity = visual.opacity.toFixed(3);
      if (visual.opacity === 0) return;
      ctx.translate(centerX - focusX * zoom * visual.travel, centerY);
      ctx.scale(zoom, zoom);
      ctx.globalAlpha = visual.solid * visual.opacity;
      ctx.drawImage(solid, -solid.width / resolution / 2, -solid.height / resolution / 2, solid.width / resolution, solid.height / resolution);
      ctx.globalAlpha = visual.words * visual.opacity;
      ctx.drawImage(texture, -texture.width / resolution / 2, -texture.height / resolution / 2, texture.width / resolution, texture.height / resolution);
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
        const metrics = ink.measureText(letter);
        drawWordPaths(row, letter, metrics, baseline - metrics.actualBoundingBoxAscent, fontSize, color, letterIndex);
        fillWordGaps(row, ink, fontSize, color, letterIndex);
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
    const start = () => {
      if (finished) return;
      rebuild();
      const startedAt = performance.now();
      timeline = gsap.timeline({ paused: true });
      timeline.to(visual, { travel: 1, duration: 6.2, ease: 'sine.inOut' }, 0)
      .to(visual, { words: 1, duration: 2.25, ease: 'sine.inOut' }, 0.2)
      .to(visual, { solid: 0, duration: 2.25, ease: 'sine.inOut' }, 0.2)
      .to(visual, { opacity: 0, duration: 2, ease: 'sine.inOut' }, 4.2)
      .to(root, { '--intro-page-scale': 1, duration: 2, ease: 'sine.inOut' }, 4.2)
      .to(root, { '--intro-earth': 1, '--intro-copy': 1, duration: 2, ease: 'sine.inOut' }, 4.2);
      tick = () => {
        const elapsed = (performance.now() - startedAt) / 1000;
        timeline.totalTime(Math.min(elapsed, 6.2), true);
        draw();
        if (elapsed >= 6.2) finish();
      };
      gsap.ticker.add(tick);
      deadline = setTimeout(() => finish(), 6250);
    };
    const titleStyle = getComputedStyle(title);
    Promise.all([
      document.fonts.load(`${titleStyle.fontWeight} 32px ${titleStyle.fontFamily}`, 'CSED'),
      document.fonts.load('500 32px Inter'),
      document.fonts.load('700 32px Inter'),
    ]).then(start).catch(() => finish());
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
      timeline?.kill();
      if (tick) gsap.ticker.remove(tick);
      clearTimeout(deadline);
      controller.abort();
      root.removeAttribute('data-word-intro');
      root.style.removeProperty('--intro-earth');
      root.style.removeProperty('--intro-copy');
      root.style.removeProperty('--intro-page-scale');
    };
  }, [active]);
  if (!active) return null;
  return <div className="word-intro">
    <canvas ref={canvasRef} aria-hidden="true" />
  </div>;
}
