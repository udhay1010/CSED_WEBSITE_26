# Vellore signal flyover

The stationary particle Earth begins dark, with only the existing Vellore beacon visible. A thin red surface ripple illuminates each covered region permanently while the camera flies backward and upward into the existing landing composition. The map fold, drop, bounce, and opening caption are retired. No separate loading screen or Skip button is added.

## Sequence (6.5 seconds)

- 0–0.8s: close view above southern India; Vellore's single beacon brightens at 12.9165°N, 79.1325°E. All geographic surface particles remain dark.
- 0.8–4s: a geodesic ring about three medium particle rows wide expands from Vellore, with a stronger soft red glow. Its projected width stays consistent during the flyover. Land ahead remains dark. The existing white night lights remain on after the front passes.
- 0.8–5.1s: the actual camera position and look target ease backward and upward. Earth's position, scale, and orientation never change.
- 3.7–5s: CSED emerges behind the receding horizon.
- 5.3–6.5s: supporting content and navbar fade in. Existing text-local particle dimming follows that fade.

The installed GSAP ticker drives one temporary mutable motion object in the existing store. The persistent Three.js scene reads it without React renders per frame. Original geographic samples, night-light brightness, and landing styles are retained. A separate short-lived surface ripple uses 3,840 points on desktop or 1,920 on mobile: three staggered particle rows with matching glow sprites. Its vertices move along the same spherical wavefront used by the land reveal. A shared angular radius makes the front and lasting illumination agree. There is no overlay ring canvas or duplicate globe. See `public/earth-night-lights-source.md` for the image source.

The camera returns exactly to its existing position and orientation, including after an early bypass, so Home-to-About scrolling starts from the unchanged view. During the flyover, the opaque globe core masks background stars at the true moving projection. The regular landing star mask resumes after the intro. About content, routes, navbar design, night-light texture, final title overlap, and native scrolling are unchanged.

Fresh Home visits and reloads play the opening; fresh deep links, history restores, and reduced motion bypass it. Escape does not cancel it; native scrolling, Tab/navigation, resize, page hiding, and motion-setting changes release it immediately without a scroll lock. The original early reload guard is untouched. WebGL/coastline readiness has a bounded fallback, and an independent 6.65-second timeout always restores the landing content.

Verify with `node --test tests/*.test.mjs`, `npm run build`, `node tests/globe-intro-browser.mjs`, `node tests/earth-browser.mjs` and `node tests/reload-browser.mjs`. Stage screenshots and browser results are saved under `.local-artifacts/globe-intro/`.
