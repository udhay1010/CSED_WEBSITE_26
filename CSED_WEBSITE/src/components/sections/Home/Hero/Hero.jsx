import { useEffect, useRef } from 'react';
import { maskGlobeFromCanvas } from '../../../../utils/globeStarMask';
import { useIntroStore } from '../../../../store/introStore';
import ShootingStars from '../../../effects/ShootingStars';

export default function Hero() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const rect = canvas.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = width * dpr; canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      const rand = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < (width < 768 ? 188 : 610); i++) {
        const x = rand(i + 1) * width;
        const y = (0.32 + rand(i + 701) * 0.68) * height;
        const alpha = (0.1 + rand(i + 1201) * 0.4) * (y / height);
        ctx.fillStyle = i % 3 ? `rgba(219,224,232,${alpha})` : `rgba(211,20,41,${alpha})`;
        const size = (i % 11 ? 0.8 : 1.3) * 1.025;
        ctx.fillRect(x, y, size, size);
      }
      for (let index = 0; index < (width < 768 ? 42 : 140); index++) {
        const x = rand(index + 2001) * width;
        const y = (0.08 + rand(index + 3001) * 0.92) * height;
        const visibility = 0.03 + 0.97 * Math.pow(Math.min(1, y / window.innerHeight), 1.6);
        const radius = 0.9 + rand(index + 4001) * 0.7;
        const color = index % 4 ? '235,242,255' : '255,140,158';
        const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 4);
        glow.addColorStop(0, `rgba(${color},${0.45 * visibility})`);
        glow.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);
        ctx.fillStyle = `rgba(${color},${0.95 * visibility})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      maskGlobeFromCanvas(ctx, width, window.innerHeight, rect.top, useIntroStore.getState().scrollProgress);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw();
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const unsubscribe = useIntroStore.subscribe((state, previous) => {
      if (state.scrollProgress !== previous.scrollProgress) schedule();
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      unsubscribe();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  return (
    <section className="cinematic-hero" aria-labelledby="hero-title">
      <ShootingStars skyOnly />
      <canvas ref={canvasRef} className="hero-dust" aria-hidden="true" />
      <div className="hero-copy">
        <h1 id="hero-title" className="hero-title">CSED</h1>
        <h2 className="hero-secondary">
          <span>Center for Social</span>
          <span>Entrepreneurship <em>&</em> Development</span>
        </h2>
        <p className="hero-tagline">Building Bridges to a Better World Through{' '}<span>Social Entrepreneurship</span></p>
        <div className="hero-actions">
          <a href="#about" className="hero-action hero-action-primary">Explore more</a>
          <a href="#events" className="hero-action">Our initiatives</a>
        </div>
      </div>
    </section>
  );
}
