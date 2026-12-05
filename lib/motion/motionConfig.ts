export const MOTION_TOKENS = {
  desktop: {
    revealY: 28,
    revealDuration: 0.65,
    stagger: 0.07,
    parallaxPercent: 6,
    imageRevealScale: 1.04,
    ease: 'power3.out',
  },
  mobile: {
    revealY: 16,
    revealDuration: 0.45,
    stagger: 0.04,
    parallaxPercent: 2,
    imageRevealScale: 1.02,
    ease: 'power2.out',
  },
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
