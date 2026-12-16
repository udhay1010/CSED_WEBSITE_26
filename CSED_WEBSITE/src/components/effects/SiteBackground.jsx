import { useEffect, useRef } from "react";
import "./SiteBackground.css";

const clamp = (value) => Math.max(0, Math.min(1, value));
const smooth = (start, end, value) => {
  const p = clamp((value - start) / Math.max(1, end - start));
  return p * p * (3 - 2 * p);
};
const random = (seed) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

export default function SiteBackground() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const clouds = document.createElement("canvas"),
      sky = clouds.getContext("2d");
    if (!sky) return;
    const sections = ["about", "events", "board"].map((id) =>
      document.getElementById(id),
    );
    if (sections.some((section) => !section)) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0,
      height = 0,
      frame = 0,
      lastPaint = -Infinity;
    let bounds = [],
      colours = [];

    const measure = () => {
      const y = window.scrollY;
      bounds = sections.map((section) => {
        const rect = section.getBoundingClientRect();
        return {
          top: rect.top + y,
          bottom: rect.bottom + y,
          height: rect.height,
        };
      });
      const [about, events, board] = bounds;
      colours = [
        [0, [0, 0, 0]],
        [about.top + about.height * 0.45, [0, 0, 0]],
        [about.top + about.height * 0.8, [9, 5, 7]],
        [events.top, [20, 5, 10]],
        [events.top + events.height * 0.5, [32, 6, 14]],
        [board.top, [24, 12, 17]],
        [board.top + board.height * 0.65, [43, 44, 49]],
        [board.bottom, [14, 15, 18]],
        [board.bottom + height * 0.5, [0, 0, 0]],
      ];
    };
    const colourAt = (y) => {
      for (let i = 1; i < colours.length; i++) {
        const [end, next] = colours[i],
          [start, previous] = colours[i - 1];
        if (y <= end) {
          const p = smooth(start, end, y);
          return previous.map((value, index) =>
            Math.round(value + (next[index] - value) * p),
          );
        }
      }
      return [0, 0, 0];
    };
    const cloudAt = (scroll) => {
      const [about, events, board] = bounds;
      // Change the whole sky's intensity, never slide a section-shaped mask over it.
      return (
        smooth(
          about.top + about.height * 0.45,
          events.top - height * 0.35,
          scroll,
        ) *
        (1 -
          smooth(
            board.top - height * 0.25,
            board.top + board.height * 0.65,
            scroll,
          ))
      );
    };
    const draw = (timestamp) => {
      frame = 0;
      if (document.hidden || !width || !bounds.length) return;
      const scroll = window.scrollY;
      const cloudOpacity = cloudAt(scroll);
      const active = cloudOpacity > 0.001;
      if (active && !motion.matches && timestamp - lastPaint < 1000 / 24) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastPaint = timestamp;
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const ground = ctx.createLinearGradient(0, 0, 0, height);
      for (let i = 0; i <= 24; i++)
        ground.addColorStop(
          i / 24,
          `rgb(${colourAt(scroll + (height * i) / 24).join(",")})`,
        );
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, width, height);

      const time = motion.matches ? 0 : timestamp / 1000;
      const parallax = motion.matches ? 0 : (scroll - bounds[1].top) * 0.04;
      // Existing Home/About stars stay intact; this distant field belongs to Events/Board.
      const stars = width < 768 ? 110 : 260;
      const upperStars = width < 768 ? 28 : 65;
      for (let i = 0; i < stars + upperStars; i++) {
        const upper = i >= stars;
        const x = random(i + 11) * width;
        const cycle = height * 1.7;
        const y = upper
          ? height * (0.06 + random(i + 701) * 0.34) - parallax
          : ((((random(i + 701) * cycle - parallax) % cycle) + cycle) % cycle) -
            height * 0.35;
        if (y < 0 || y > height) continue;
        const world = scroll + y;
        const visible = upper
          ? cloudOpacity * (1 - smooth(height * 0.3, height * 0.4, y))
          : smooth(
              bounds[1].top - height * 0.12,
              bounds[1].top + height * 0.25,
              world,
            ) *
            (1 -
              smooth(
                bounds[2].bottom - height * 0.4,
                bounds[2].bottom + height * 0.25,
                world,
              ));
        const quiet =
          1 - smooth(bounds[2].top, bounds[2].top + height * 0.4, world) * 0.65;
        const gap =
          0.45 + 0.55 * (0.5 + 0.5 * Math.sin(x * 0.009 + time * 0.06));
        const alpha =
          visible *
          quiet *
          gap *
          (0.22 + random(i + 1001) * 0.5) *
          (0.85 + Math.sin(time * 0.45 + i) * 0.15);
        if (alpha < 0.01) continue;
        const radius = i % 13 === 0 ? 1.15 : 0.65;
        ctx.fillStyle = `rgba(237,239,245,${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (i % 13 === 0) {
          ctx.fillStyle = `rgba(235,210,218,${alpha * 0.12})`;
          ctx.beginPath();
          ctx.arc(x, y, radius * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (active) {
        const scaleX = clouds.width / width,
          scaleY = clouds.height / height;
        sky.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        sky.clearRect(0, 0, width, height);
        // Overlapping, irregular cloud banks instead of vertical light filaments.
        for (let layer = 0; layer < 3; layer++) {
          const phase = time * (0.025 + layer * 0.008) + layer * 2.1;
          for (let i = 0; i < 10; i++) {
            const seed = layer * 37 + i;
            const x =
              width *
              (random(seed + 41) * 1.4 - 0.2 + Math.sin(phase + i) * 0.06);
            const y =
              height *
                (0.3 +
                  layer * 0.25 +
                  (random(seed + 81) - 0.5) * 0.32 +
                  Math.cos(phase * 0.7 + i) * 0.04) -
              parallax;
            const radiusX = width * (0.22 + random(seed + 121) * 0.3);
            const radiusY = height * (0.1 + random(seed + 161) * 0.18);
            const density = 0.12 + random(seed + 201) * 0.14;
            sky.save();
            sky.translate(x, y);
            sky.rotate(Math.sin(i * 2.3 + layer) * 0.18);
            sky.scale(radiusX, radiusY);
            const cloud = sky.createRadialGradient(0, 0, 0, 0, 0, 1);
            cloud.addColorStop(0, `rgba(144,13,33,${density})`);
            cloud.addColorStop(0.35, `rgba(112,7,25,${density * 0.8})`);
            cloud.addColorStop(0.7, `rgba(70,3,17,${density * 0.3})`);
            cloud.addColorStop(1, "rgba(38,1,9,0)");
            sky.fillStyle = cloud;
            sky.fillRect(-1, -1, 2, 2);
            sky.restore();
          }
        }
        ctx.globalAlpha = cloudOpacity;
        ctx.filter = "blur(12px)";
        ctx.drawImage(clouds, 0, 0, width, height);
        ctx.filter = "none";
        ctx.globalAlpha = 1;
      }
      // Broad translucent silver wisps: the lower sky becomes mist, not a flat grey panel.
      // Like the red clouds, these live in viewport space and drift at the sky's scroll speed.
      const board = bounds[2];
      const mist =
        smooth(
          board.top - height * 0.25,
          board.top + board.height * 0.45,
          scroll,
        ) *
        (1 -
          smooth(
            board.bottom - height * 0.1,
            board.bottom + height * 0.5,
            scroll,
          ));
      if (mist > 0.001) {
        for (let i = 0; i < 5; i++) {
          const x = width * (i % 2 === 0 ? 0.28 : 0.78);
          const y = height * (0.28 + i * 0.17) - parallax;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(width * 0.85, height * (0.13 + i * 0.012));
          const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          haze.addColorStop(0, `rgba(181,184,195,${mist * 0.15})`);
          haze.addColorStop(0.4, `rgba(143,147,160,${mist * 0.08})`);
          haze.addColorStop(1, "rgba(121,127,141,0)");
          ctx.fillStyle = haze;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        }
      }
      if (active && !motion.matches) frame = requestAnimationFrame(draw);
    };
    const schedule = () => {
      lastPaint = -Infinity;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      width = innerWidth;
      height = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      clouds.width = Math.ceil(width * 0.6);
      clouds.height = Math.ceil(height * 0.6);
      measure();
      schedule();
    };
    const layout = () => {
      measure();
      schedule();
    };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    };
    const observer = new ResizeObserver(layout);
    observer.observe(document.body);
    sections.forEach((section) => observer.observe(section));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener("change", schedule);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", schedule);
    };
  }, []);
  return (
    <div className="site-background" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
