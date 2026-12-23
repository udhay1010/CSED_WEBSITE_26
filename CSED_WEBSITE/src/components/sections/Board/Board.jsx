import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { UserRound } from 'lucide-react';
import { BOARD_YEARS, boardByYear } from './boardData';
import './Board.css';
import StoryHeading from '../../effects/StoryHeading';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── Card animations ─────────────────────────
 * The folders are laid out normally, in as many rows as they need.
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

// How many columns each folder is away from the centre (0 = in the middle).
function centreDistances(cards, offsets) {
  const step = Math.abs((cards[1]?.offsetLeft ?? 0) - (cards[0]?.offsetLeft ?? 0)) || cards[0]?.offsetWidth || 1;
  return offsets.map(({ x }) => Math.abs(x) / step);
}

const DEPTH = 2; // columns from the centre that are pushed back in the cluster
const depthLevel = (distance) => Math.max(0, DEPTH - distance);

// Stack: middle folders on top. Cluster: outer folders in front.
const stackZ = (distances) => (i) => 10 + Math.round(depthLevel(distances[i]));
const clusterZ = (distances) => (i) => 10 + Math.round(Math.min(distances[i], DEPTH));

// Delays running outwards from the centre, or inwards from the edges.
const fromCentre = (distances, each) => (i) => Math.min(distances[i], DEPTH) * each;
const fromEdges = (distances, each) => (i) => depthLevel(distances[i]) * each;

const CLUSTER_SPREAD = 0.46; // share of the spacing kept in the cluster

function clusterPose(cards, offsets, distances) {
  const height = cards[0]?.offsetHeight ?? 0;
  return {
    x: (i) => offsets[i].x * (1 - CLUSTER_SPREAD),
    y: (i) => offsets[i].y * (1 - CLUSTER_SPREAD) - depthLevel(distances[i]) * height * 0.05,
    z: (i) => -depthLevel(distances[i]) * 150,
  };
}

// The core folder is always exactly one folder in size, and sits at the
// centre of the visible part of the container (it moves with the scroll).
function sizeCore(core, cards) {
  const card = cards[0];
  const container = core.parentElement;
  if (card) gsap.set(core, { width: card.offsetWidth, height: card.offsetHeight });
  gsap.set(core, { x: container.scrollLeft, y: container.scrollTop });
}

// Overall playback speed; higher is faster. `quick` is for year changes.
const SPEED = { normal: 1.3, quick: 1.7 };

const FLAT = { z: 0, yPercent: 0, rotationX: 0, scale: 1, autoAlpha: 1 };

function setGathered({ container, core }) {
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  sizeCore(core, cards);
  gsap.set(cards, { ...FLAT, x: (i) => offsets[i].x, y: (i) => offsets[i].y, zIndex: stackZ(centreDistances(cards, offsets)) });
  gsap.set(contents, { autoAlpha: 0, y: 14 });
  gsap.set(core, { autoAlpha: 1, scale: 1, scaleY: 1, yPercent: 0 });
}

function setRow({ container, core }) {
  const { cards, contents } = getParts(container);
  gsap.set(cards, { ...FLAT, x: 0, y: 0, clearProps: 'zIndex' });
  gsap.set(contents, { autoAlpha: 1, y: 0 });
  gsap.set(core, { autoAlpha: 0 });
}

/** One folder → 3D cluster → row. `rise`: the stack first rises into view (scroll entry). `quick`: no pulse, and the cluster flows straight into the row. */
function playSplit(parts, { rise = false, quick = false, onComplete } = {}) {
  const { container, core } = parts;
  setGathered(parts);
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  const distances = centreDistances(cards, offsets);
  const tl = gsap.timeline({ onComplete });
  if (rise) {
    tl.fromTo([core, ...cards], { yPercent: 18, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' });
  }
  if (!quick) {
    tl.to(core, { scaleY: 1.04, duration: 0.2, ease: 'power2.out' }).to(core, { scaleY: 1, duration: 0.16, ease: 'power2.in' });
  }
  return tl
    .addLabel('fan')
    .set(cards, { zIndex: clusterZ(distances) }, 'fan')
    .to(cards, { ...clusterPose(cards, offsets, distances), duration: 0.75, ease: 'power3.out', stagger: fromCentre(distances, 0.05) }, 'fan')
    .to(core, { autoAlpha: 0, scale: 0.94, duration: 0.35, ease: 'power2.out' }, 'fan')
    .to(contents, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: fromCentre(distances, 0.05) }, 'fan+=0.15')
    .addLabel('spread', quick ? 'fan+=0.55' : '+=0.05')
    .to(cards, { x: 0, y: 0, z: 0, duration: 1, ease: 'expo.inOut', stagger: fromEdges(distances, 0.05) }, 'spread')
    .set(cards, { clearProps: 'zIndex' }, 'spread+=0.45')
    .timeScale(SPEED.normal);
}

/** Row → 3D cluster → one folder. `sink`: the stack then drops and fades (scrolling back up past it). */
function playGather(parts, { sink = false, quick = false, onComplete } = {}) {
  const { container, core } = parts;
  const { cards, contents } = getParts(container);
  const offsets = centreOffsets(container, cards);
  const distances = centreDistances(cards, offsets);
  sizeCore(core, cards);
  const tl = gsap
    .timeline({ onComplete })
    .set(cards, { zIndex: clusterZ(distances) })
    .to(cards, { ...FLAT, ...clusterPose(cards, offsets, distances), duration: 0.6, ease: 'power3.inOut', stagger: fromEdges(distances, 0.04) })
    .addLabel('stack')
    .to(contents, { autoAlpha: 0, y: -10, duration: 0.25, ease: 'power2.in' }, 'stack-=0.15')
    .set(cards, { zIndex: stackZ(distances) }, 'stack')
    .to(cards, { x: (i) => offsets[i].x, y: (i) => offsets[i].y, z: 0, duration: 0.45, ease: 'power3.in', stagger: fromEdges(distances, 0.03) }, 'stack')
    .fromTo(core, { autoAlpha: 0, scale: 0.94, yPercent: 0 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, '-=0.2');
  if (sink) {
    tl.to([core, ...cards], { yPercent: 18, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, '+=0.05');
  }
  return tl.timeScale(quick ? SPEED.quick : SPEED.normal);
}

/** Scrolling down past the section: folders flip up and away, left to right. */
function playAway({ container, core }) {
  const { cards } = getParts(container);
  return gsap
    .timeline()
    .to(core, { autoAlpha: 0, duration: 0.2 })
    .to(cards, { yPercent: -28, rotationX: 55, autoAlpha: 0, duration: 0.7, ease: 'power2.in', stagger: { amount: 0.3 } }, 0)
    .timeScale(SPEED.normal);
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
      { ...FLAT, x: 0, y: 0, duration: 0.9, ease: 'back.out(1.4)', stagger: { amount: 0.35, from: 'end' } },
      0,
    )
    .timeScale(SPEED.normal);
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
  let play = null; // starts the latest animation again
  let count = getParts(parts.container).cards.length;

  // While the folders move (or sit stacked) the phone carousel's scroll
  // snapping is switched off: otherwise the browser locks onto whichever
  // folder it snapped to and follows it, scrolling the carousel around.
  const { container } = parts;
  const run = (start) => {
    timeline?.kill();
    play = start;
    const next = start();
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
    run(() =>
      playSplit(parts, {
        quick: true,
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
      run(() =>
        playGather(parts, {
          quick: true,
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
      const previousCount = count;
      count = getParts(container).cards.length;
      if (pendingSplit) {
        pendingSplit = false;
        splitAfterSwap();
      } else if (count !== previousCount) {
        applyPose(); // the layout changed and new folders have no pose yet
      }
    },
    destroy() {
      trigger?.kill();
      window.removeEventListener('resize', onResize);
      timeline?.kill();
    },
  };

  // Put every folder in the pose of the latest animation. One that is still
  // running starts again; a finished one jumps straight to its end.
  const applyPose = () => {
    if (reduced) setRow(parts);
    else if (!play) setGathered(parts);
    else {
      const running = timeline.isActive();
      run(play);
      if (!running) timeline.progress(1);
    }
  };

  // Keep the stack centred (and the core folder-sized) if the layout changes.
  const onResize = () => {
    if (mode === 'gathered' && !timeline?.isActive()) applyPose();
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
    // Starts once the centre (where the single folder is) is on screen, and
    // lasts while the bottom row and the year dial are in use.
    start: 'center 95%',
    end: 'bottom 25%',
    onEnter: onScrollEvent(() => {
      mode = 'row';
      run(() => playSplit(parts, { rise: true }));
    }),
    onLeave: onScrollEvent(() => {
      mode = 'away';
      run(() => playAway(parts));
    }),
    onEnterBack: onScrollEvent(() => {
      mode = 'row';
      run(() => playReturn(parts));
    }),
    onLeaveBack: onScrollEvent(() => {
      mode = 'gathered';
      run(() => playGather(parts, { sink: true }));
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

// A long single word can't wrap, so shrink the name until it fits the panel.
const nameFontSize = (name) => {
  const longestWord = Math.max(...name.split(/\s+/).map((word) => word.length));
  return `min(4.2cqh, ${(50 / longestWord).toFixed(2)}cqh)`;
};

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
      <div data-story-fade className="board-card-story">
      <div className="board-card__frame">
        <FolderShape />
        <div className="board-card__content">
          <div className="board-card__head">
            <span className="board-card__slashes" aria-hidden="true">///</span>
            <h3 className="board-card__name" style={{ fontSize: nameFontSize(member.name) }}>{member.name}</h3>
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
      </div>
    </article>
  );
}

/**
 * A ring that rotates so the chosen year sits under the pointer, shown below
 * the folders. Works for any number of years: only those within two steps of
 * the chosen one are shown, older ones turn into view. Geometry: Board.css.
 */
const DIAL_REACH = 2;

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
    <div data-story-fade className="board-dial">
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
                className={`board-dial__node${active ? ' is-active' : ''}${Math.abs(i - activeIndex) > DIAL_REACH ? ' is-far' : ''}`}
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
 * It starts on the first person listed.
 */

function scrollToCard(container, index) {
  const card = container.querySelectorAll('.board-card')[index];
  if (!card) return;
  container.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - container.clientWidth / 2, behavior: 'smooth' });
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

const MAX_PER_ROW = 5;

// Even rows: 10 → 5 + 5, 9 → 5 + 4, 7 → 4 + 3, 6 → 3 + 3.
const columnsFor = (count) => Math.ceil(count / Math.ceil(count / MAX_PER_ROW));

export default function Board() {
  return BOARD_YEARS.length > 0 ? <BoardSection /> : null;
}

function BoardSection() {
  const [activeYear, setActiveYear] = useState(BOARD_YEARS[0]); // what the dial points at
  const [shownYear, setShownYear] = useState(BOARD_YEARS[0]); // whose cards are rendered
  const [activeCard, setActiveCard] = useState(0); // centred folder in the phone carousel
  const cardsRef = useRef(null);
  const coreRef = useRef(null);
  const animatorRef = useRef(null);
  const dialRef = useRef(null);
  const beforeSwapRef = useRef(null); // where things were just before a year swap

  // Phone carousel: follow swipes.
  useLayoutEffect(() => {
    const container = cardsRef.current;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setActiveCard(nearestCard(container));
      });
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const animator = createBoardAnimator({
      parts: { container: cardsRef.current, core: coreRef.current },
      initialYear: BOARD_YEARS[0],
      onSwap: (year) => {
        beforeSwapRef.current = {
          height: cardsRef.current.offsetHeight,
          dialTop: dialRef.current?.getBoundingClientRect().top,
        };
        setShownYear(year);
      },
    });
    animatorRef.current = animator;
    return () => {
      animator.destroy();
      animatorRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const before = beforeSwapRef.current;
    beforeSwapRef.current = null;
    if (before) {
      cardsRef.current.scrollLeft = 0; // phone carousel: back to the first person
      if (cardsRef.current.offsetHeight !== before.height) {
        // A different number of rows moves everything below. Keep the dial
        // where it was on screen, so it doesn't jump away from the pointer.
        const { top } = dialRef.current.getBoundingClientRect();
        if (before.dialTop > 0 && before.dialTop < window.innerHeight) {
          window.scrollBy({ top: top - before.dialTop, behavior: 'instant' });
        }
        ScrollTrigger.refresh();
      }
    }
    animatorRef.current?.swapped();
  }, [shownYear]);

  const selectYear = (year) => {
    if (year === activeYear) return;
    // Load the photos while the folders gather.
    boardByYear[year].forEach(({ photo }) => {
      if (photo) new Image().src = photo;
    });
    setActiveYear(year);
    animatorRef.current?.select(year);
  };

  const members = boardByYear[shownYear] ?? [];
  const isCurrentBoard = shownYear === BOARD_YEARS[0];

  return (
    <section id="board" data-story-section data-nav-theme="dark" className="board-section" aria-labelledby="board-title">
      <StoryHeading id="board-title">
        {isCurrentBoard ? 'Who’s taking the next step?' : 'Who paved the path?'}
        <span className="story-question">{isCurrentBoard ? 'Current board' : 'Previous board'} · {shownYear}</span>
      </StoryHeading>

      <div data-story-content className="board-story-content">
        <p data-story-fade className="story-support">
          {isCurrentBoard
            ? 'Meet the people guiding CSED’s current chapter.'
            : 'Meet the teams who helped shape CSED through the years.'}
        </p>

      <p className="board-sr-only" aria-live="polite">
        Showing the {shownYear} board
      </p>

      <div className="board-body">
        <div className="board-stage">
          <div className="board-cards" ref={cardsRef} style={{ '--cols': columnsFor(members.length) }}>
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

            {/* Keyed by position so the elements are reused across years and
                keep their animation state. */}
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
                aria-label={`Show ${member.name}, ${member.role}`}
                aria-current={i === activeCard ? 'true' : undefined}
                onClick={() => scrollToCard(cardsRef.current, i)}
              />
            ))}
          </div>
        </div>

        {BOARD_YEARS.length > 1 && (
          <div ref={dialRef}>
            <YearDial activeYear={activeYear} onSelect={selectYear} />
          </div>
        )}
      </div>
      </div>
    </section>
  );
}
