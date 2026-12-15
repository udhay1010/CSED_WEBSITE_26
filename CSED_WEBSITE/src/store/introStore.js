import { create } from "zustand";

export const useIntroStore = create((set) => ({
  phase:          "SPAWN",
  heroOpacity:    1,           // Landing content stays available without WebGL.
  introComplete:  true,
  introMotion:    null,
  globeReady:     false,
  scrollProgress: 0,           // 0 = home, 1 = about fully in view
  globeOpacity:   1,           // 1 = visible, 0 = fully faded (past About)

  setPhase:          (phase)          => set({ phase }),
  setHeroOpacity:    (heroOpacity)    => set({ heroOpacity }),
  setIntroComplete:  ()               => set({ introComplete: true }),
  setScrollProgress: (scrollProgress) => set({ scrollProgress }),
  setGlobeOpacity:   (globeOpacity)   => set({ globeOpacity }),
}));
