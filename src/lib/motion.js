/**
 * Single source of truth for GSAP. Both the Astro page script and the React
 * island import from here, so Vite dedupes one gsap instance and plugins are
 * registered exactly once.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';

export const EASE = {
  /** The house ease: fast attack, very long, silky settle. */
  out: 'tihom.out',
  /** Symmetric, for masks and wipes that travel across the frame. */
  inOut: 'tihom.inOut',
  /** Heavier tail for large surfaces (image reveals). */
  expo: 'tihom.expo',
};

let registered = false;

export function registerMotion() {
  if (registered || typeof window === 'undefined') return gsap;
  gsap.registerPlugin(ScrollTrigger, CustomEase, SplitText, Flip);
  CustomEase.create(EASE.out, 'M0,0 C0.25,1 0.5,1 1,1');
  CustomEase.create(EASE.inOut, 'M0,0 C0.76,0 0.24,1 1,1');
  CustomEase.create(EASE.expo, 'M0,0 C0.7,0 0.12,1 1,1');
  gsap.defaults({ ease: EASE.out, duration: 1 });
  // Shared reveal helpers legitimately run on pages where a selector matches nothing
  // (e.g. no [data-page-fade] on /404); don't warn about empty target lists.
  gsap.config({ nullTargetWarn: false });
  ScrollTrigger.config({ ignoreMobileResize: true });
  registered = true;
  return gsap;
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const hasFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

/* ───────────────────────── WebKit / iOS safeguards ───────────────────────── */

/** iPhone / iPod / iPad — iPadOS reports itself as a touch-screen Mac. Every iOS browser is WebKit. */
export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/**
 * Set a clip-path together with its legacy `-webkit-` twin (Safari < 13.1).
 * Used for hand-painted masks. GSAP tweens of `clipPath` need nothing extra:
 * CSSPlugin picks whichever spelling the browser supports.
 */
export function setClip(el, value) {
  el.style.clipPath = value;
  el.style.webkitClipPath = value;
}

let guardStarted = false;

/**
 * iOS Safari collapses/expands its toolbars while you scroll, which resizes the viewport
 * under any pinned section and shows up as stutter or a visible jump.
 * ScrollTrigger.normalizeScroll() fixes that by taking over touch scrolling — but it also
 * replaces native momentum, so it is a trade-off, not a default. This switches it on only
 * on iOS, and only once we have measured janky frames while the user is scrolling.
 *
 *   ?normalizeScroll=1   forces it on (for QA on a real device)
 */
export function enableScrollGuard() {
  if (guardStarted || typeof window === 'undefined' || !isIOS()) return;
  guardStarted = true;
  registerMotion();

  const enable = () => {
    ScrollTrigger.normalizeScroll({ allowNestedScroll: true }); // nested = the cart drawer's own scroll list still works
    document.documentElement.dataset.normalizeScroll = 'on';
  };
  if (new URLSearchParams(location.search).has('normalizeScroll')) return enable();

  let lastScrollAt = -Infinity;
  let sampled = 0;
  let janky = 0;
  window.addEventListener('scroll', () => (lastScrollAt = performance.now()), { passive: true });

  const probe = (_time, deltaMs) => {
    if (performance.now() - lastScrollAt > 120) return; // only judge frames while scrolling
    sampled++;
    if (deltaMs > 50) janky++; // a frame slower than 20fps
    if (janky >= 6) {
      gsap.ticker.remove(probe);
      enable();
    } else if (sampled > 1800) {
      gsap.ticker.remove(probe); // ~30s of smooth scrolling: leave native scroll alone
    }
  };
  gsap.ticker.add(probe);
}

export { Flip, gsap, ScrollTrigger, SplitText };
