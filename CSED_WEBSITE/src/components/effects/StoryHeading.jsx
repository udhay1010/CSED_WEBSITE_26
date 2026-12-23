import { useLayoutEffect, useRef } from 'react';
import { getOutgoingContentOpacity, getStoryDeparture } from '../../utils/storyTransition';
import './StoryHeading.css';

const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);
const setStyle = (element, property, value) => {
  if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
};
const setInert = (element, value) => { if (element.inert !== value) element.inert = value; };

// One scroll owner for the title and its section's content. No pinning or wheel interception.
export default function StoryHeading({ children, id, className = '', onDock, sideLabel }) {
  const headingRef = useRef(null);
  const sideRef = useRef(null);

  useLayoutEffect(() => {
    const heading = headingRef.current;
    const section = heading.closest('[data-story-section]');
    const content = [...section.querySelectorAll('[data-story-content]')];
    let fadeBlocks = [...section.querySelectorAll('[data-story-fade]')];
    const sideSlot = section.querySelector('[data-story-label-slot]');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let contentDirty = true;
    let titleRanges = [];
    let docked = false;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      // Hidden sections need no text measurements or per-card work.
      if (rect.top >= vh * 0.78 || rect.bottom <= vh * 0.78) {
        setStyle(heading, 'opacity', '0');
        setStyle(heading, 'visibility', 'hidden');
        if (sideRef.current) {
          setStyle(sideRef.current, 'opacity', '0');
          setStyle(sideRef.current, 'visibility', 'hidden');
        }
        setStyle(section, '--story-content-opacity', '0');
        content.forEach(element => setInert(element, true));
        return;
      }
      if (contentDirty) {
        fadeBlocks = [...section.querySelectorAll('[data-story-fade]')];
        titleRanges = [];
        const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (!walker.currentNode.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          titleRanges.push(range);
        }
        contentDirty = false;
      }
      // Read everything before writing styles; interleaving these forced layout per card.
      const navbar = document.querySelector('nav')?.getBoundingClientRect().bottom ?? 80;
      const width = heading.offsetWidth, height = heading.offsetHeight;
      const current = heading.getBoundingClientRect();
      const currentScale = current.width / Math.max(1, width);
      const gutter = window.innerWidth < 768 ? 24 : Math.min(96, window.innerWidth * 0.05);
      const dockY = navbar + 20;
      const centerY = Math.max(dockY, (vh - height) / 2);
      const entry = clamp((vh * 0.78 - rect.top) / Math.max(1, vh * 0.78 - navbar));
      const leave = getStoryDeparture(rect.bottom, vh);
      const travel = smooth(clamp((entry - 0.28) / 0.72)) * (1 - smooth(leave));
      const opacity = smooth(clamp(entry / 0.28)) * (1 - smooth(clamp((leave - 0.5) / 0.5)));
      const contentOpacity = smooth(clamp((entry - 0.65) / 0.35)) * getOutgoingContentOpacity(rect.bottom, vh);
      const side = sideRef.current;
      const hasSide = side && sideSlot;
      const centerX = (window.innerWidth - width) / 2;
      const x = hasSide || motion.matches ? gutter : centerX + (gutter - centerX) * travel;
      const y = hasSide || motion.matches ? dockY : centerY + (dockY - centerY) * travel;
      const scale = hasSide ? 0.78 : motion.matches ? 1 : 1 - 0.22 * travel;
      // Project the measured text into its next pose without a write/read layout flush.
      const titleRects = titleRanges.flatMap(range => [...range.getClientRects()].map(bounds => ({
        left: x + (bounds.left - current.left) / currentScale * scale,
        right: x + (bounds.right - current.left) / currentScale * scale,
        bottom: y + (bounds.bottom - current.top) / currentScale * scale,
      })));
      const blocks = fadeBlocks.map(block => {
        const bounds = block.getBoundingClientRect();
        let alpha = smooth(clamp((bounds.top - navbar - 8) / 24));
        titleRects.forEach(title => {
          if (bounds.right <= title.left || bounds.left >= title.right) return;
          alpha = Math.min(alpha, smooth(clamp((bounds.top - title.bottom - 12) / 24)));
        });
        return { block, alpha };
      });
      let sidePose;
      if (hasSide) {
        const slot = sideSlot.getBoundingClientRect();
        const labelWidth = side.offsetWidth, labelHeight = side.offsetHeight;
        const alpha = smooth(clamp((slot.top - (dockY + height * scale) - 24) / 80));
        const labelX = (window.innerWidth - labelWidth) / 2;
        const labelY = (vh - labelHeight) / 2;
        const targetX = slot.left + (slot.width - labelWidth) / 2;
        const targetY = slot.top + (slot.height - labelHeight) / 2;
        const dockScale = slot.width / Math.max(1, labelWidth);
        const labelScale = (0.6 + 0.4 * smooth(clamp(entry / 0.28))) * (1 + (dockScale - 1) * travel);
        sidePose = {
          alpha,
          transform: motion.matches
            ? `translate3d(${targetX}px, ${targetY}px, 0) scale(${dockScale})`
            : `translate3d(${labelX + (targetX - labelX) * travel}px, ${labelY + (targetY - labelY) * travel}px, 0) scale(${labelScale})`,
        };
      }
      // Commit only changed values after the measurements are complete.
      const headingAlpha = hasSide ? contentOpacity : opacity;
      setStyle(heading, 'opacity', String(headingAlpha));
      setStyle(heading, 'visibility', headingAlpha === 0 ? 'hidden' : 'visible');
      setStyle(heading, 'transform', `translate3d(${x}px, ${y}px, 0) scale(${scale})`);
      if (sidePose) {
        setStyle(section, '--events-label-opacity', String(sidePose.alpha));
        const alpha = opacity * sidePose.alpha;
        setStyle(side, 'opacity', String(alpha));
        setStyle(side, 'visibility', alpha === 0 ? 'hidden' : 'visible');
        setStyle(side, 'transform', sidePose.transform);
      }
      setStyle(section, '--story-content-opacity', String(contentOpacity));
      content.forEach(element => setInert(element, contentOpacity < 0.01));
      blocks.forEach(({ block, alpha }) => {
        setStyle(block, '--story-overlap-opacity', String(alpha));
        setInert(block, alpha < 0.01);
      });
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
    fadeBlocks.forEach(block => observer.observe(block));
    const mutations = new MutationObserver(() => { contentDirty = true; schedule(); });
    mutations.observe(section, { childList: true, subtree: true, characterData: true });
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      section.style.removeProperty('--story-content-opacity');
      section.style.removeProperty('--events-label-opacity');
      content.forEach(element => { element.inert = false; });
      fadeBlocks.forEach(block => {
        block.style.removeProperty('--story-overlap-opacity');
        block.inert = false;
      });
    };
  }, [onDock]);

  return <>
    {sideLabel && <span ref={sideRef} className="story-side-label" aria-hidden="true">{sideLabel}</span>}
    <div ref={headingRef} className={`story-heading ${className}`}>
    <h2 id={id}>{children}</h2>
    </div>
  </>;
}
