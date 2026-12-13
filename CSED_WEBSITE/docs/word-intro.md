# Word-built CSED opening

History inspected before implementation:
- `6dee641`: original timed particle formation and camera intro.
- `fa3a4be`: extended that timeline into the Home/About scroll transition.
- `0290bf4`: replaced the formation system with the current persistent Earth.
- `0cc4748`: added reload-at-top handling before React and its post-load guard.

The opening uses the installed GSAP timeline and a temporary full-viewport 2D canvas on a blank dark background. A large centered light-neutral CSE/red D reveals masked club vocabulary. A single sine-eased travel value drives logarithmic zoom and the camera-like aim into the E's vertical stroke, replacing the abrupt late dive; it never pulls back. Word clarity, fading, and the landing reveal use matching sine easing. The word layer is fully cleared before the landing page becomes visible, preventing giant words from overlapping readable hero content. The live Earth and page content then scale gently forward from 88% to their unchanged final size. Earth's canvas stays anchored to the viewport bottom, so its cropped lower edge is never exposed. This is a temporary presentation transform, not a change to the Three.js camera, Earth geometry, orientation, rotation, navigation, or landing layout. Total timeline: 4.5 seconds, with a 4.7-second safety timeout. It never waits for coastline data, WebGL, or fonts to finish loading.

Fresh Home entries and reloads play the opening. There is no visible Skip button, and Escape does not cancel the animation. Reduced motion, fresh section links, history restores, hidden tabs, Tab, native scrolling, navigation, and resizing still bypass or end it. Scroll progress stays at Home while the presentation transform is active; ending the intro removes the transform and invalidates viewport measurements through the existing resize listeners. Normal scroll sampling then resumes, so the Earth never starts its About breakup because of presentation scaling. There is no scroll lock, session-storage flag, route change, or loading screen. The existing early reload guard stays unchanged.

The persistent Three.js Canvas uses the installed renderer's `resize.offsetSize` option to measure its unscaled layout size. Presentation scaling therefore cannot resize the drawing buffer a second time or expose a clipped lower edge.

Verification: `node --test tests/*.test.mjs`, `npm run build`, `node tests/word-intro-browser.mjs`, and the existing reload/browser regression checks. Intro checks sample every frame for overlapping words/page content and the actual canvas bottom edge. Intro screenshots and results are written under `.local-artifacts/word-intro/`.
