import { useEffect, useRef } from 'react';
import { maskGlobeFromCanvas } from '../../utils/globeStarMask';
import { useIntroStore } from '../../store/introStore';

export default function ShootingStars({ skyOnly = false }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, visible = false, timer = 0, frame = 0;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
    };
    const schedule = () => {
      stop();
      if (visible && !document.hidden && !motion.matches) timer = setTimeout(shoot, 4000 + Math.random() * 5000);
    };
    const shoot = () => {
      const angle = Math.random() * Math.PI * 2;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const travel = Math.hypot(width, height) * 0.45;
      const centerX = width * (0.15 + Math.random() * 0.7);
      const centerY = (skyOnly ? Math.min(height, window.innerHeight) * 0.55 : height) * (0.15 + Math.random() * 0.7);
      const tail = Math.min(130, width * 0.25);
      const start = performance.now();
      const duration = 1000 + Math.random() * 500;
      const draw = now => {
        const progress = (now - start) / duration;
        if (progress >= 1) { schedule(); return; }
        const x = centerX + dx * travel * (progress - 0.5);
        const y = centerY + dy * travel * (progress - 0.5);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.55;
        const gradient = ctx.createLinearGradient(x - dx * tail, y - dy * tail, x, y);
        gradient.addColorStop(0, 'rgba(160,190,255,0)');
        gradient.addColorStop(0.8, 'rgba(200,220,255,0.5)');
        gradient.addColorStop(1, 'white');
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#c8dcff';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(x - dx * tail, y - dy * tail);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.restore();
        if (skyOnly) maskGlobeFromCanvas(ctx, width, window.innerHeight, canvas.getBoundingClientRect().top, useIntroStore.getState().scrollProgress);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.01;
      schedule();
    }, { threshold: 0.01 });
    observer.observe(canvas);
    motion.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      motion.removeEventListener('change', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [skyOnly]);
  return <canvas ref={canvasRef} className="shooting-stars absolute inset-0 w-full h-full pointer-events-none z-[1]" aria-hidden="true" />;
}
