/**
 * Motion primitives shared by both PDP variants (A: editorial split, B: immersive flow).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  EASE,
  gsap,
  hasFinePointer,
  prefersReducedMotion,
  registerMotion,
  ScrollTrigger,
  SplitText,
} from '../../lib/motion.js';

export const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* ────────────────────────────────────────────────────────────────────────────
 * Image preloading — a selection only animates once its photo is decoded,
 * so a reveal never exposes a half-loaded image.
 * ──────────────────────────────────────────────────────────────────────────── */

const decoded = new Map();
export function preloadImage(src) {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!decoded.has(src)) {
    const img = new Image();
    img.src = src;
    decoded.set(src, (img.decode ? img.decode() : Promise.resolve()).catch(() => {}));
  }
  return decoded.get(src);
}

export function usePreloadAll(srcs) {
  useEffect(() => {
    const run = () => srcs.forEach(preloadImage);
    const idle = window.requestIdleCallback ?? ((cb) => window.setTimeout(cb, 1200));
    const id = idle(run);
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
  }, [srcs]);
}

/* ────────────────────────────────────────────────────────────────────────────
 * Magnetic — proximity pull that starts before the cursor touches the element.
 * The outer wrapper never moves (stable rect); the inner mover translates.
 * Sine falloff = zero pull at the field edge and at dead centre, so no jumps.
 * Children marked [data-magnetic-inner] drift further (parallax depth).
 * ──────────────────────────────────────────────────────────────────────────── */

export function Magnetic({
  children,
  strength = 0.35,
  field = 80,
  innerStrength = 0.18,
  display = 'inline-block', // pass '' when className carries responsive display utilities
  className = '',
  as: Tag = 'span',
}) {
  const hitRef = useRef(null);
  const moverRef = useRef(null);

  useEffect(() => {
    if (!hasFinePointer() || prefersReducedMotion()) return;
    registerMotion();

    const hit = hitRef.current;
    const mover = moverRef.current;
    const inner = mover.querySelector('[data-magnetic-inner]');
    const xTo = gsap.quickTo(mover, 'x', { duration: 0.8, ease: 'power3.out' });
    const yTo = gsap.quickTo(mover, 'y', { duration: 0.8, ease: 'power3.out' });
    const ixTo = inner && gsap.quickTo(inner, 'x', { duration: 0.9, ease: 'power3.out' });
    const iyTo = inner && gsap.quickTo(inner, 'y', { duration: 0.9, ease: 'power3.out' });
    let engaged = false;

    const onMove = (e) => {
      const r = hit.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const reach = Math.max(r.width, r.height) / 2 + field;
      const dist = Math.hypot(dx, dy);
      if (dist < reach) {
        engaged = true;
        const f = Math.sin((1 - dist / reach) * Math.PI * 0.5);
        xTo(dx * strength * f);
        yTo(dy * strength * f);
        ixTo?.(dx * innerStrength * f);
        iyTo?.(dy * innerStrength * f);
      } else if (engaged) {
        engaged = false;
        xTo(0);
        yTo(0);
        ixTo?.(0);
        iyTo?.(0);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      gsap.killTweensOf([mover, inner].filter(Boolean));
    };
  }, [strength, field, innerStrength]);

  return (
    <Tag ref={hitRef} className={`${display} ${className}`}>
      <span ref={moverRef} className="block will-change-transform">
        {children}
      </span>
    </Tag>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * RollText — on change, the new value rolls up from under a mask.
 * ──────────────────────────────────────────────────────────────────────────── */

export function RollText({ value, className = '' }) {
  const innerRef = useRef(null);
  const prev = useRef(value);

  useIsoLayoutEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    if (prefersReducedMotion()) return;
    gsap.fromTo(
      innerRef.current,
      { yPercent: 110, rotate: 3, transformOrigin: '0% 100%' },
      { yPercent: 0, rotate: 0, duration: 0.95, ease: EASE.out, overwrite: true },
    );
  }, [value]);

  return (
    <span className={`relative inline-flex overflow-hidden pb-[0.08em] align-bottom ${className}`}>
      <span ref={innerRef} className="inline-block">
        {value}
      </span>
    </span>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Swatch — circular bouclé chip. Two-tone swatches render as a split disc.
 * ──────────────────────────────────────────────────────────────────────────── */

export const swatchFill = (swatch) => {
  const base = swatch.hexes
    ? `linear-gradient(90deg, ${swatch.hexes[0]} 0 50%, ${swatch.hexes[1]} 50% 100%)`
    : null;
  return {
    backgroundColor: swatch.hex ?? swatch.hexes?.[0],
    backgroundImage: [
      'radial-gradient(circle at 32% 26%, rgba(255,255,255,.38), rgba(255,255,255,0) 52%)',
      'radial-gradient(circle at 70% 82%, rgba(0,0,0,.2), rgba(0,0,0,0) 60%)',
      base,
    ]
      .filter(Boolean)
      .join(','),
  };
};

const SWATCH_SIZES = {
  lg: { hit: 'size-14 sm:size-16', chip: 'size-11 sm:size-12' },
  sm: { hit: 'size-9 sm:size-11', chip: 'size-7 sm:size-8' },
};

export function Swatch({ swatch, selected, onSelect, size = 'lg', field = 30 }) {
  const s = SWATCH_SIZES[size];
  return (
    <Magnetic strength={0.45} field={field}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        aria-label={swatch.note ? `${swatch.name}, ${swatch.note}` : swatch.name}
        data-cursor="swatch"
        onClick={(e) => onSelect(swatch, e)}
        className={`group relative grid place-items-center rounded-full outline-none focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${s.hit}`}
      >
        <span
          aria-hidden
          className={`absolute inset-0 rounded-full border border-ink transition-[transform,opacity] duration-700 ease-tihom ${
            selected ? 'scale-100 opacity-100' : 'scale-75 opacity-0 group-hover:scale-[0.92] group-hover:opacity-30'
          }`}
        />
        <span
          aria-hidden
          style={swatchFill(swatch)}
          className={`relative rounded-full shadow-[inset_0_-6px_12px_rgba(0,0,0,.16),inset_0_1px_2px_rgba(255,255,255,.4),0_6px_14px_-8px_rgba(58,53,48,.55)] transition-transform duration-700 ease-tihom ${s.chip} ${
            selected ? 'scale-[0.8]' : 'group-hover:scale-[0.9]'
          }`}
        />
      </button>
    </Magnetic>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * useIntroReveals — page-load typography choreography inside an island.
 *
 *  [data-split]           line-masked reveal on load (data-delay / -duration / -stagger / -tilt)
 *  [data-split="scroll"]  same, triggered when scrolled into view
 *  [data-split="manual"]  ignored here (the component drives it)
 *  [data-fade]            fade-up on load;  [data-fade="scroll"] batched on scroll
 *
 * Runs after fonts load so line breaks are measured with the real typeface.
 * SplitText autoSplit re-splits on resize while preserving animation progress.
 * ──────────────────────────────────────────────────────────────────────────── */

export function useIntroReveals(rootRef, { fadeDelay = 0.55 } = {}) {
  useEffect(() => {
    registerMotion();
    const root = rootRef.current;
    const ctx = gsap.context(() => {}, root);
    let disposed = false;

    const run = () => {
      if (disposed) return;
      ctx.add(() => {
        const splitEls = gsap.utils.toArray('[data-split]:not([data-split="manual"])', root);
        const introFades = gsap.utils.toArray('[data-fade]:not([data-fade="scroll"])', root);
        const scrollFades = gsap.utils.toArray('[data-fade="scroll"]', root);
        gsap.set([...splitEls, ...introFades, ...scrollFades], { visibility: 'visible' });
        if (prefersReducedMotion()) return;

        splitEls.forEach((el) => {
          const onScroll = el.dataset.split === 'scroll';
          SplitText.create(el, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'split-line',
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 118,
                rotate: el.dataset.tilt != null ? 4 : 0,
                transformOrigin: '0% 100%',
                duration: Number(el.dataset.duration ?? 1.35),
                stagger: Number(el.dataset.stagger ?? 0.09),
                delay: onScroll ? 0 : Number(el.dataset.delay ?? 0),
                ease: EASE.out,
                scrollTrigger: onScroll ? { trigger: el, start: 'top 88%', once: true } : undefined,
              }),
          });
        });

        if (introFades.length) {
          gsap.from(introFades, { autoAlpha: 0, y: 28, duration: 1.2, ease: EASE.out, stagger: 0.07, delay: fadeDelay });
        }

        if (scrollFades.length) {
          gsap.set(scrollFades, { autoAlpha: 0, y: 36 });
          ScrollTrigger.batch(scrollFades, {
            start: 'top 90%',
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.2, ease: EASE.out, stagger: 0.08, overwrite: true }),
          });
        }
      });
      ScrollTrigger.refresh();
    };

    (document.fonts?.ready ?? Promise.resolve()).then(run);
    return () => {
      disposed = true;
      ctx.revert();
    };
  }, [rootRef, fadeDelay]);
}

/* ────────────────────────────────────────────────────────────────────────────
 * useScrollVelocity — frame-rate-independent, low-passed scroll velocity.
 * Calls onFrame(n, dt) every tick with n ∈ [-1, 1] (signed, normalised).
 * Reads real scrollY deltas, so it works identically with Lenis or native.
 * ──────────────────────────────────────────────────────────────────────────── */

export function startVelocityLoop(onFrame, { normaliseAt = 42, smoothing = 0.16 } = {}) {
  let lastY = window.scrollY;
  let v = 0;
  const tick = (_time, dt) => {
    const y = window.scrollY;
    const raw = (y - lastY) * (16.667 / Math.max(dt, 1)); // px per 60fps frame
    lastY = y;
    v += (raw - v) * smoothing;
    onFrame(gsap.utils.clamp(-1, 1, v / normaliseAt), dt);
  };
  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}
