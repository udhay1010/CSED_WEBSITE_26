import { useLayoutEffect, useRef } from 'react';
import { getOutgoingContentOpacity, getStoryDeparture } from '../../utils/storyTransition';
import './StoryHeading.css';

const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);

// One scroll owner for the title and its section's content. No pinning or wheel interception.
export default function StoryHeading({ children, id, className = '', onDock, sideLabel }) {
  const headingRef = useRef(null);
  const sideRef = useRef(null);

  useLayoutEffect(() => {
    const heading = headingRef.current;
    const section = heading.closest('[data-story-section]');
    const content = [...section.querySelectorAll('[data-story-content]')];
    const sideSlot = section.querySelector('[data-story-label-slot]');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let docked = false;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const navbar = document.querySelector('nav')?.getBoundingClientRect().bottom ?? 80;
      const gutter = window.innerWidth < 768 ? 24 : Math.min(96, window.innerWidth * 0.05);
      const dockY = navbar + 20;
      const centerY = Math.max(dockY, (vh - heading.offsetHeight) / 2);
      const entry = clamp((vh * 0.78 - rect.top) / Math.max(1, vh * 0.78 - navbar));
      const leave = getStoryDeparture(rect.bottom, vh);
      const travel = smooth(clamp((entry - 0.28) / 0.72)) * (1 - smooth(leave));
      const opacity = smooth(clamp(entry / 0.28)) * (1 - smooth(clamp((leave - 0.5) / 0.5)));
      const centerX = (window.innerWidth - heading.offsetWidth) / 2;
      heading.style.opacity = String(opacity);
      heading.style.visibility = opacity === 0 ? 'hidden' : 'visible';
      heading.style.transform = motion.matches
        ? `translate3d(${gutter}px, ${dockY}px, 0)`
        : `translate3d(${centerX + (gutter - centerX) * travel}px, ${centerY + (dockY - centerY) * travel}px, 0) scale(${1 - 0.22 * travel})`;
      const contentOpacity = smooth(clamp((entry - 0.65) / 0.35)) * getOutgoingContentOpacity(rect.bottom, vh);
      if (sideRef.current && sideSlot) {
        // Events introduces its short label at center; the story question only fades at its dock.
        heading.style.opacity = String(contentOpacity);
        heading.style.visibility = contentOpacity === 0 ? 'hidden' : 'visible';
        heading.style.transform = `translate3d(${gutter}px, ${dockY}px, 0) scale(0.78)`;
        const label = sideRef.current;
        const slot = sideSlot.getBoundingClientRect();
        const labelX = (window.innerWidth - label.offsetWidth) / 2;
        const labelY = (vh - label.offsetHeight) / 2;
        const targetX = slot.left + (slot.width - label.offsetWidth) / 2;
        const targetY = slot.top + (slot.height - label.offsetHeight) / 2;
        const dockScale = slot.width / Math.max(1, label.offsetWidth);
        const scale = (0.6 + 0.4 * smooth(clamp(entry / 0.28))) * (1 + (dockScale - 1) * travel);
        label.style.opacity = String(opacity);
        label.style.visibility = opacity === 0 ? 'hidden' : 'visible';
        label.style.transform = motion.matches
          ? `translate3d(${targetX}px, ${targetY}px, 0) scale(${dockScale})`
          : `translate3d(${labelX + (targetX - labelX) * travel}px, ${labelY + (targetY - labelY) * travel}px, 0) scale(${scale})`;
      }
      section.style.setProperty('--story-content-opacity', String(contentOpacity));
      content.forEach(element => { element.inert = contentOpacity < 0.01; });
      if (!docked && entry >= 0.99) {
        docked = true;
        onDock?.(true);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    observer.observe(heading);
    if (sideSlot) observer.observe(sideSlot);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      section.style.removeProperty('--story-content-opacity');
      content.forEach(element => { element.inert = false; });
    };
  }, [onDock]);

  return <>
    {sideLabel && <span ref={sideRef} className="story-side-label" aria-hidden="true">{sideLabel}</span>}
    <div ref={headingRef} className={`story-heading ${className}`}>
    <h2 id={id}>{children}</h2>
    </div>
  </>;
}
