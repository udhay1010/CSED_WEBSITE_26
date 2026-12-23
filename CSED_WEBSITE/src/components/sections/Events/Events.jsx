import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import posts from '../../../data/blogs';
import './Events.css';
import StoryHeading from '../../effects/StoryHeading';

const cardPosts = Array.from({ length: 18 }, (_, i) => ({ ...posts[i % posts.length], cardId: i }));

function cardTexture(post) {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = 540 * scale;
  canvas.height = 360 * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  const background = ctx.createLinearGradient(0, 0, 540, 360);
  background.addColorStop(0, '#17151b');
  background.addColorStop(0.58, '#090a0e');
  background.addColorStop(1, '#260d13');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 540, 360);

  ctx.strokeStyle = 'rgba(255,255,255,.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 540; x += 27) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 360); ctx.stroke();
  }
  for (let y = 0; y <= 360; y += 27) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(540, y); ctx.stroke();
  }

  const accent = ctx.createRadialGradient(390, 100, 8, 390, 100, 230);
  accent.addColorStop(0, 'rgba(219,20,48,.32)');
  accent.addColorStop(1, 'rgba(219,20,48,0)');
  ctx.fillStyle = accent;
  ctx.fillRect(160, 0, 380, 260);

  ctx.fillStyle = '#e11d2e';
  ctx.fillRect(30, 28, 4, 24);
  ctx.font = '600 15px Arial, sans-serif';
  ctx.fillStyle = '#ff6875';
  ctx.fillText(post.category.toUpperCase(), 46, 45);
  ctx.font = '500 13px Arial, sans-serif';
  ctx.fillStyle = '#a1a1aa';
  ctx.textAlign = 'right';
  ctx.fillText(post.date.toUpperCase(), 510, 45);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.moveTo(30, 72); ctx.lineTo(510, 72); ctx.stroke();
  ctx.font = '700 29px Arial, sans-serif';
  ctx.fillStyle = '#f5f5f7';
  const words = post.title.split(' ');
  let line = '';
  let y = 245;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > 480) {
      ctx.fillText(line, 30, y);
      line = word;
      y += 38;
    } else {
      line = candidate;
    }
  }
  ctx.fillText(line, 30, y);
  ctx.font = '500 13px Arial, sans-serif';
  ctx.fillStyle = '#a1a1aa';
  ctx.fillText(post.author.toUpperCase(), 30, 328);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function BlogCard({ post, index, hovered, setHovered, openArticle }) {
  const mesh = useRef(null);
  const texture = useMemo(() => cardTexture(post), [post]);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1.02, 0.68), []);
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry), [geometry]);
  const phi = Math.acos(1 - 2 * (index + .5) / cardPosts.length);
  const theta = Math.PI * (1 + Math.sqrt(5)) * (index + .5);
  const normal = useMemo(() => new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)), [phi, theta]);
  const position = normal.clone().multiplyScalar(2.15);
  const quaternion = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal), [normal]);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, delta) => {
    if (!mesh.current) return;
    delta = Math.min(delta, 0.05);
    const selected = hovered === index;
    const targetScale = selected ? 1.16 : 1;
    mesh.current.scale.setScalar(THREE.MathUtils.lerp(mesh.current.scale.x, targetScale, 1 - Math.exp(-12 * delta)));
    target.copy(normal).multiplyScalar(selected ? 2.36 : 2.15);
    mesh.current.position.lerp(target, 1 - Math.exp(-12 * delta));
  });
  return <mesh ref={mesh} geometry={geometry} position={position} quaternion={quaternion} onPointerOver={e => { e.stopPropagation(); setHovered(index); }} onPointerOut={e => { e.stopPropagation(); setHovered(null); }} onClick={e => { e.stopPropagation(); openArticle(posts[index % posts.length]); }}>
    <meshBasicMaterial map={texture} side={THREE.FrontSide} toneMapped={false} />
    <lineSegments position={[0, 0, 0.003]} geometry={edges}>
      <lineBasicMaterial color={hovered === index ? '#ff3545' : '#67212a'} />
    </lineSegments>
  </mesh>;
}

function CardGlobe({ openArticle }) {
  const group = useRef(null);
  const hoveredRef = useRef(null);
  const [hovered, setHoveredState] = useState(null);
  const drag = useRef(null);
  const velocity = useRef({ x: 0, y: 0 });

  const setHovered = value => {
    hoveredRef.current = value;
    setHoveredState(value);
  };

  useFrame((_, delta) => {
    if (!group.current) return;
    delta = Math.min(delta, 0.05);
    const isInteracting = drag.current || hoveredRef.current !== null;
    if (!isInteracting) {
      group.current.rotation.y += 0.15 * delta;
    }

    group.current.rotation.y += velocity.current.y * delta;
    group.current.rotation.x += velocity.current.x * delta;
    velocity.current.x *= Math.exp(-3.5 * delta);
    velocity.current.y *= Math.exp(-1.7 * delta);
  });

  return (
    <group
      onPointerDown={event => {
        drag.current = { x: event.clientX, y: event.clientY };
        event.target.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={event => {
        if (!drag.current) return;
        const dx = event.clientX - drag.current.x;
        const dy = event.clientY - drag.current.y;
        velocity.current.y = dx * 0.24;
        velocity.current.x = dy * 0.18;
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <group ref={group}>
        {cardPosts.map((post, index) => (
          <BlogCard
            key={post.cardId}
            post={post}
            index={index}
            hovered={hovered}
            setHovered={setHovered}
            openArticle={openArticle}
          />
        ))}
      </group>
    </group>
  );
}

export default function Events() {
  const [article, setArticle] = useState(null);
  const readerRef = useRef(null);
  const stageRef = useRef(null);
  const [sceneVisible, setSceneVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(!document.hidden);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSceneVisible(entry.isIntersecting), { rootMargin: '120px' });
    observer.observe(stageRef.current);
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useLayoutEffect(() => {
    if (!article) return undefined;
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      gutter: root.style.scrollbarGutter,
      focus: document.activeElement,
    };
    root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    readerRef.current?.focus({ preventScroll: true });
    const onKeyDown = event => {
      if (event.key === 'Escape') setArticle(null);
      if (event.key !== 'Tab') return;
      const buttons = readerRef.current?.querySelectorAll('button, a[href], [tabindex="0"]');
      if (!buttons?.length) return;
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === readerRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      root.style.overflow = previous.rootOverflow;
      body.style.overflow = previous.bodyOverflow;
      root.style.scrollbarGutter = previous.gutter;
      if (previous.focus?.isConnected) previous.focus.focus({ preventScroll: true });
    };
  }, [article]);

  const closeReader = () => setArticle(null);

  return (
    <section data-story-section id="events" aria-labelledby="events-title" data-nav-theme="dark" className="blogs-section">
      <StoryHeading id="events-title" sideLabel="EVENTS">How have we put ideas into action?</StoryHeading>
      <div data-story-content>
      <p data-story-fade className="story-support">Explore the experiences, conversations, and initiatives we’ve brought to life.</p>
      <div className="blogs-explorer">
        <span data-story-label-slot className="events-label-slot" aria-hidden="true">EVENTS</span>
        <div ref={stageRef} className="blog-sphere-stage">
          <div className="blog-sphere-glow" />
          <Canvas
            frameloop={sceneVisible && pageVisible && !article ? 'always' : 'demand'}
            camera={{ position: [0, 0, 7.6], fov: 38 }}
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true }}
          >
            <ambientLight intensity={1.5} />
            <CardGlobe openArticle={setArticle} />
          </Canvas>
        </div>
        <span className="blogs-side-label muted">/events</span>
      </div>
      <p className="blogs-hint">
        Drag to explore <i>·</i> Hover to pause <i>·</i> Click to read
      </p>

      </div>

      {article && createPortal(
        <div
          className="blog-reader-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeReader();
          }}
        >
          <aside
            ref={readerRef}
            tabIndex={-1}
            className="blog-reader"
            role="dialog"
            aria-modal="true"
            aria-labelledby="blog-reader-title"
          >
            <header className="blog-reader-bar">
              <button type="button" onClick={closeReader}>
                ← <span>Back to sphere</span>
              </button>
              <span>CSED / EVENTS</span>
              <button
                className="blog-reader-close"
                type="button"
                aria-label="Close article reader"
                onClick={closeReader}
              >
                ×
              </button>
            </header>

            <article className="blog-reader-body">
              <div className="blog-reader-cover blog-cover-art" aria-hidden="true" />
              <div className="blog-preview-meta">
                <span>{article.category}</span>
                <span>{article.date} · {article.read}</span>
              </div>
              <h2 id="blog-reader-title">{article.title}</h2>
              <div className="blog-reader-author">
                <b>{article.author.split(' ').map(name => name[0]).join('')}</b>
                <span>
                  {article.author}
                  <small>{article.role || 'CSED Community'}</small>
                </span>
              </div>
              <p className="blog-reader-intro">{article.body.split('\n\n')[0]}</p>
              {article.sections
                ? article.sections.map((section, index) => (
                  <section className="blog-article-section" key={index}>
                    <h3>{section.title}</h3>
                    <p>{section.text}</p>
                    {section.quote && <blockquote>{section.quote}</blockquote>}
                  </section>
                ))
                : article.body.split('\n\n').slice(1).map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
            </article>

            <footer className="blog-reader-footer">
              <button type="button" onClick={closeReader}>
                ← <span>Back to sphere</span>
              </button>
              <span>
                {posts.findIndex(post => post.title === article.title) + 1} OF {posts.length} ARTICLES
              </span>
            </footer>
          </aside>
        </div>, document.body
      )}
    </section>
  );
}
