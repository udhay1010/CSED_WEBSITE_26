import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { UserRound } from 'lucide-react';
import { BOARD_YEARS, boardByYear } from './boardData';
import './Board.css';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── Card animations ─────────────────────────
 * The folders are laid out normally (one overlapping row on wide screens).
 * Poses:
 *   stack   — every folder translated onto the centre of the row, hidden
 *             under the single "core" folder;
 *   cluster — folders fanned around the centre in 3D, the middle ones pushed
 *             back and up (the in-between look);
 *   row     — every folder in place;
 *   away    — folders flipped up and faded out (after scrolling past).
 * Offsets use offsetLeft/offsetTop, which ignore transforms, so they are
 * right whatever pose the folders are in. Every animation tweens from the
 * current values, so a new one can interrupt the running one cleanly.
 */

function getParts(container) {
  const cards = Array.from(container.querySelectorAll('.board-card'));
  const contents = cards.map((card) => card.querySelector('.board-card__content'));
  return { cards, contents };
}

// Centre of the VISIBLE part of the container: on phones it is a sideways
// scrolling carousel, so the scroll position counts.
function centreOffsets(container, cards) {
  const cx = container.scrollLeft + container.clientWidth / 2;
  const cy = container.scrollTop + container.clientHeight / 2;
  return cards.map((card) => ({
    x: cx - (card.offsetLeft + card.offsetWidth / 2),
    y: cy - (card.offsetTop + card.offsetHeight / 2),
  }));
}

const middle = (cards) => (cards.length - 1) / 2;
// 0 for the outer folders, rising towards the middle one.
const depthLevel = (cards) => (i) => middle(cards) - Math.abs(i - middle(cards));

// Stack: middle folder on top. Cluster: outer folders in front.
const stackZ = (cards) => (i) => 10 + Math.round(depthLevel(cards)(i));
const clusterZ = (cards) => (i) => 10 + Math.round(Math.abs(i - middle(cards)));

const CLUSTER_SPREAD = 0.46; // share of the row spacing kept in the cluster

function clusterPose(cards, offsets) {
  const level = depthLevel(cards);
  const height = cards[0]?.offsetHeight ?? 0;
  return {
    x: (i) => offsets[i].x * (1 - CLUSTER_SPREAD),
    y: (i) => offsets[i].y * (1 - CLUSTER_SPREAD) - level(i) * height * 0.05,
    z: (i) => -level(i) * 150,
  };
}

// The core folder is always exactly one folder in size, and sits at the
// centre of the visible part of the container (it moves with the scroll).
function sizeCore(core, cards) {
  const card = cards[Math.floor(cards.length / 2)];
  const container = core.parentElement;
  if (card) gsap.set(core, { width: card.offsetWidth, height: card.offsetHeight });
  gsap.set(core, { x: container.scrollLeft, y: container.scrollTop });
}

const FLAT = { z: 0, yPercent: 0, rotationX: 0, scale: 1, autoAlpha: 1 };

function setGathered({ container, core }) {
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  sizeCore(core, cards);
  gsap.set(cards, { ...FLAT, x: (i) => offsets[i].x, y: (i) => offsets[i].y, zIndex: stackZ(cards) });
  gsap.set(contents, { autoAlpha: 0, y: 14 });
  gsap.set(core, { autoAlpha: 1, scale: 1, scaleY: 1, yPercent: 0 });
}

function setRow({ container, core }) {
  const { cards, contents } = getParts(container);
  gsap.set(cards, { ...FLAT, x: 0, y: 0, clearProps: 'zIndex' });
  gsap.set(contents, { autoAlpha: 1, y: 0 });
  gsap.set(core, { autoAlpha: 0 });
}

/** One folder → 3D cluster → row. `rise`: the stack first rises into view (scroll entry). */
function playSplit(parts, { rise = false, onComplete } = {}) {
  const { container, core } = parts;
  setGathered(parts);
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  const tl = gsap.timeline({ onComplete });
  if (rise) {
    tl.fromTo([core, ...cards], { yPercent: 18, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' });
  }
  return tl
    .to(core, { scaleY: 1.04, duration: 0.2, ease: 'power2.out' })
    .to(core, { scaleY: 1, duration: 0.16, ease: 'power2.in' })
    .addLabel('fan')
    .set(cards, { zIndex: clusterZ(cards) }, 'fan')
    .to(cards, { ...clusterPose(cards, offsets), duration: 0.75, ease: 'power3.out', stagger: { each: 0.05, from: 'center' } }, 'fan')
    .to(core, { autoAlpha: 0, scale: 0.94, duration: 0.35, ease: 'power2.out' }, 'fan')
    .to(contents, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: { each: 0.05, from: 'center' } }, 'fan+=0.15')
    .addLabel('spread', '+=0.12')
    .to(cards, { x: 0, y: 0, z: 0, duration: 1, ease: 'expo.inOut', stagger: { each: 0.05, from: 'edges' } }, 'spread')
    .set(cards, { clearProps: 'zIndex' }, 'spread+=0.45');
}

/** Row → 3D cluster → one folder. `sink`: the stack then drops and fades (scrolling back up past it). */
function playGather(parts, { sink = false, onComplete } = {}) {
  const { container, core } = parts;
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  sizeCore(core, cards);
  const tl = gsap
    .timeline({ onComplete })
    .set(cards, { zIndex: clusterZ(cards) })
    .to(cards, { ...FLAT, ...clusterPose(cards, offsets), duration: 0.6, ease: 'power3.inOut', stagger: { each: 0.04, from: 'edges' } })
    .addLabel('stack')
    .to(contents, { autoAlpha: 0, y: -10, duration: 0.25, ease: 'power2.in' }, 'stack-=0.15')
    .set(cards, { zIndex: stackZ(cards) }, 'stack')
    .to(cards, { x: (i) => offsets[i].x, y: (i) => offsets[i].y, z: 0, duration: 0.45, ease: 'power3.in', stagger: { each: 0.03, from: 'edges' } }, 'stack')
    .fromTo(core, { autoAlpha: 0, scale: 0.94, yPercent: 0 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, '-=0.2');
  if (sink) {
    tl.to([core, ...cards], { yPercent: 18, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, '+=0.05');
  }
  return tl;
}

/** Scrolling down past the section: folders flip up and away, left to right. */
function playAway({ container, core }) {
  const { cards } = getParts(container);
  return gsap
    .timeline()
    .to(core, { autoAlpha: 0, duration: 0.2 })
    .to(cards, { yPercent: -28, rotationX: 55, autoAlpha: 0, duration: 0.7, ease: 'power2.in', stagger: 0.07 }, 0);
}

/** Scrolling back up into the section: folders drop back in, right to left. */
function playReturn({ container, core }) {
  const { cards, contents } = getParts(container);
  return gsap
    .timeline()
    .to(core, { autoAlpha: 0, duration: 0.2 })
    .set(cards, { clearProps: 'zIndex' }, 0)
    .to(contents, { autoAlpha: 1, y: 0, duration: 0.3 }, 0)
    .fromTo(
      cards,
      { yPercent: -28, rotationX: 55, autoAlpha: 0 },
      { ...FLAT, x: 0, y: 0, duration: 0.9, ease: 'back.out(1.4)', stagger: { each: 0.08, from: 'end' } },
      0,
    );
}

/**
 * Drives everything:
 *  - scroll down into the section  → the folder rises, fans into a cluster, spreads into the row
 *  - scroll down past it           → the folders flip up and away
 *  - scroll back up into it        → the folders drop back in
 *  - scroll back up above it       → the folders gather into one and sink
 *  - pick a year (while visible)   → gather → swap the members (onSwap) → split
 */
function createBoardAnimator({ parts, initialYear, onSwap }) {
  const reduced = prefersReducedMotion();
  let mode = 'gathered'; // 'gathered' | 'row' | 'away'
  let shown = initialYear;
  let target = initialYear;
  let cycling = false; // a year change is gathering → swapping → splitting
  let pendingSplit = false;
  let timeline = null;
  let trigger = null;

  // While the folders move (or sit stacked) the phone carousel's scroll
  // snapping is switched off: otherwise the browser locks onto whichever
  // folder it snapped to and follows it, scrolling the carousel around.
  const { container } = parts;
  const run = (next) => {
    timeline?.kill();
    timeline = next;
    container.classList.add('is-animating');
    next.then(() => {
      if (timeline === next && mode === 'row') container.classList.remove('is-animating');
    });
  };
  const syncYear = () => {
    if (target === shown) return;
    shown = target;
    onSwap(target);
  };
  // Scrolling always wins over a year change in progress.
  const onScrollEvent = (action) => () => {
    cycling = false;
    pendingSplit = false;
    syncYear();
    action();
  };

  const splitAfterSwap = () => {
    mode = 'row';
    run(
      playSplit(parts, {
        onComplete: () => {
          cycling = false;
          if (target !== shown) api.select(target);
        },
      }),
    );
  };

  const api = {
    select(year) {
      target = year;
      if (cycling) return; // the running change picks up the latest year
      if (reduced || mode !== 'row' || !trigger?.isActive) {
        syncYear(); // not visible as a row: just swap the content
        return;
      }
      cycling = true;
      mode = 'gathered';
      run(
        playGather(parts, {
          onComplete: () => {
            if (target !== shown) {
              pendingSplit = true;
              syncYear();
            } else {
              splitAfterSwap();
            }
          },
        }),
      );
    },
    // Called after React has rendered the swapped members.
    swapped() {
      if (!pendingSplit) return;
      pendingSplit = false;
      splitAfterSwap();
    },
    destroy() {
      trigger?.kill();
      window.removeEventListener('resize', onResize);
      timeline?.kill();
    },
  };

  // Keep the stack centred (and the core folder-sized) if the layout changes.
  const onResize = () => {
    if (mode === 'gathered' && !timeline?.isActive()) setGathered(parts);
  };
  window.addEventListener('resize', onResize);

  if (reduced) {
    mode = 'row';
    setRow(parts);
    return api;
  }

  setGathered(parts);
  container.classList.add('is-animating');
  trigger = ScrollTrigger.create({
    trigger: parts.container,
    start: 'top 78%',
    end: 'center 22%',
    onEnter: onScrollEvent(() => {
      mode = 'row';
      run(playSplit(parts, { rise: true }));
    }),
    onLeave: onScrollEvent(() => {
      mode = 'away';
      run(playAway(parts));
    }),
    onEnterBack: onScrollEvent(() => {
      mode = 'row';
      run(playReturn(parts));
    }),
    onLeaveBack: onScrollEvent(() => {
      mode = 'gathered';
      run(playGather(parts, { sink: true }));
    }),
  });

  return api;
}

/* ───────────────────────── Small pieces ───────────────────────── */

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 10.5V16" />
      <path d="M8 7.6v.01" />
      <path d="M12 16v-5.5" />
      <path d="M12 12.8a2.3 2.3 0 0 1 4.6 0V16" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8v.01" />
    </svg>
  );
}

/**
 * Folder outline: a main panel and, on the right, a spine with its top
 * corner cut off. Stretched to the card; the stroke keeps a 1px width.
 */
function FolderShape() {
  return (
    <svg className="board-folder" viewBox="0 0 100 156" preserveAspectRatio="none" aria-hidden="true">
      <path className="board-folder__panel" d="M0 0H75V156H0Z" />
      <path className="board-folder__spine" d="M75 0H80L100 18V156H75Z" />
    </svg>
  );
}

// Long titles get a smaller font so they fit the spine's height.
// (Outfit bold caps run about 0.75em per letter; the spine is ~84cqh tall.)
const spineFontSize = (text) => `min(11cqh, ${(108 / (text.length + 1)).toFixed(2)}cqh)`;

function Spine({ text }) {
  return (
    <div className="board-card__spine" aria-hidden="true">
      <span style={{ fontSize: spineFontSize(text) }}>
        <i>/</i>
        {text}
      </span>
    </div>
  );
}

function MemberCard({ member, index, year, active }) {
  return (
    <article className={`board-card${active ? ' is-active' : ''}`}>
      <div className="board-card__frame">
        <FolderShape />
        <div className="board-card__content">
          <div className="board-card__head">
            <span className="board-card__slashes" aria-hidden="true">///</span>
            <h3 className="board-card__name">{member.name}</h3>
            <p className="board-card__sub">
              {member.role} &middot; {year}
            </p>
            {(member.linkedin || member.instagram) && (
              <div className="board-card__socials">
                {member.linkedin && (
                  <a href={member.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${member.name} on LinkedIn`}>
                    <LinkedInIcon />
                  </a>
                )}
                {member.instagram && (
                  <a href={member.instagram} target="_blank" rel="noopener noreferrer" aria-label={`${member.name} on Instagram`}>
                    <InstagramIcon />
                  </a>
                )}
              </div>
            )}
          </div>

          <Spine text={member.role} />
          <span className="board-card__index" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>

          <div className="board-card__photo">
            {member.photo ? (
              <img src={member.photo} alt={member.name} loading="lazy" />
            ) : (
              <UserRound aria-hidden="true" strokeWidth={1.2} />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * A ring that rotates so the chosen year sits under the pointer, shown below
 * the folders. The geometry lives in Board.css.
 */
function YearDial({ activeYear, onSelect }) {
  const activeIndex = BOARD_YEARS.indexOf(activeYear);

  // ArrowLeft / ArrowDown go back in time, ArrowRight / ArrowUp forward.
  const onKeyDown = (event) => {
    const older = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
    const newer = event.key === 'ArrowRight' || event.key === 'ArrowUp';
    if (!older && !newer) return;
    event.preventDefault();
    const nextIndex = Math.min(BOARD_YEARS.length - 1, Math.max(0, activeIndex + (older ? 1 : -1)));
    const next = BOARD_YEARS[nextIndex];
    if (next === activeYear) return;
    onSelect(next);
    event.currentTarget.querySelector(`[data-year="${next}"]`)?.focus();
  };

  return (
    <div className="board-dial">
      <div className="board-dial__window">
        <span className="board-dial__pointer" aria-hidden="true" />
        <div
          className="board-dial__ring"
          style={{ '--idx': activeIndex }}
          role="radiogroup"
          aria-label="Board year"
          onKeyDown={onKeyDown}
        >
          <svg className="board-dial__ticks" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" />
          </svg>
          {BOARD_YEARS.map((year, i) => {
            const active = year === activeYear;
            return (
              <button
                key={year}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-year={year}
                className={`board-dial__node${active ? ' is-active' : ''}`}
                style={{ '--i': i }}
                onClick={() => onSelect(year)}
              >
                {year}
              </button>
            );
          })}
        </div>
        <div className="board-dial__readout" aria-hidden="true">
          <span>Tenure</span>
          <strong>{activeYear}</strong>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Phone carousel ─────────────────────────
 * Below 640px the folders become a sideways swipe carousel (see Board.css).
 * It starts on the middle folder so it can be swiped either way.
 */

const PHONE_QUERY = '(max-width: 639px)';
const START_CARD = 2; // the middle folder

function scrollToCard(container, index, behavior = 'instant') {
  const card = container.querySelectorAll('.board-card')[index];
  if (!card) return;
  container.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - container.clientWidth / 2, behavior });
}

function nearestCard(container) {
  const centre = container.scrollLeft + container.clientWidth / 2;
  let best = 0;
  let bestDistance = Infinity;
  container.querySelectorAll('.board-card').forEach((card, i) => {
    const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - centre);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}

/* ───────────────────────── Section ───────────────────────── */

export default function Board() {
  const [activeYear, setActiveYear] = useState(BOARD_YEARS[0]); // what the dial points at
  const [shownYear, setShownYear] = useState(BOARD_YEARS[0]); // whose cards are rendered
  const [activeCard, setActiveCard] = useState(START_CARD); // centred folder in the phone carousel
  const cardsRef = useRef(null);
  const coreRef = useRef(null);
  const animatorRef = useRef(null);

  // Phone carousel: start centred, follow swipes, re-centre on entering the phone layout.
  useLayoutEffect(() => {
    const container = cardsRef.current;
    const phone = window.matchMedia(PHONE_QUERY);

    // The page can still be hidden (zero width) when this first runs, so
    // centre the first time the carousel actually has a size.
    let centred = false;
    const centreOnce = () => {
      if (centred || !phone.matches || !container.clientWidth) return;
      centred = true;
      scrollToCard(container, START_CARD);
      setActiveCard(START_CARD);
    };
    const resizeObserver = new ResizeObserver(centreOnce);
    resizeObserver.observe(container);
    centreOnce();

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setActiveCard(nearestCard(container));
      });
    };
    const onLayoutChange = () => {
      centred = false;
      centreOnce();
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    phone.addEventListener('change', onLayoutChange);
    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('scroll', onScroll);
      phone.removeEventListener('change', onLayoutChange);
      cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const animator = createBoardAnimator({
      parts: { container: cardsRef.current, core: coreRef.current },
      initialYear: BOARD_YEARS[0],
      onSwap: setShownYear,
    });
    animatorRef.current = animator;
    return () => {
      animator.destroy();
      animatorRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    animatorRef.current?.swapped();
  }, [shownYear]);

  const selectYear = (year) => {
    if (year === activeYear) return;
    setActiveYear(year);
    animatorRef.current?.select(year);
  };

  const members = boardByYear[shownYear] ?? [];

  return (
    <section id="board" data-nav-theme="dark" className="board-section" aria-labelledby="board-title">
      <header className="board-heading">
        <span>The people behind CSED</span>
        <h2 id="board-title">
          Our <i>Board</i>
        </h2>
        <p>The team leading the club this year, and the boards that came before.</p>
      </header>

      <p className="board-sr-only" aria-live="polite">
        Showing the {shownYear} board
      </p>

      <div className="board-body">

        <div className="board-stage">
          <div className="board-cards" ref={cardsRef}>
            {/* The single folder the others fan out of. */}
            <div className="board-core" ref={coreRef} aria-hidden="true">
              <FolderShape />
              <div className="board-card__head">
                <span className="board-card__slashes">///</span>
                <span className="board-card__name">CSED</span>
                <span className="board-card__sub">Center for Social Entrepreneurship &amp; Development</span>
              </div>
              <Spine text="Board" />
              <div className="board-card__photo board-core__screen">
                <strong>{activeYear}</strong>
              </div>
            </div>

            {/* Keyed by position so the same 5 elements are reused across years
                and keep their animation state. */}
            {members.map((member, i) => (
              <MemberCard key={i} member={member} index={i} year={shownYear} active={i === activeCard} />
            ))}
          </div>

          {/* Phone only: which folder is centred; tap to jump. */}
          <div className="board-dots" role="group" aria-label="Board members">
            {members.map((member, i) => (
              <button
                key={i}
                type="button"
                className={i === activeCard ? 'is-active' : undefined}
                aria-label={`Show ${member.role}`}
                aria-current={i === activeCard ? 'true' : undefined}
                onClick={() => scrollToCard(cardsRef.current, i, 'smooth')}
              />
            ))}
          </div>
        </div>

        <YearDial activeYear={activeYear} onSelect={selectYear} />
      </div>
    </section>
  );
}
