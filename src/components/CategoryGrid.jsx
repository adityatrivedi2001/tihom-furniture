/**
 * Category design grid with tone filters.
 *
 * Every tile stays mounted; filtered-out tiles get display:none so GSAP Flip can
 * record the layout before/after a filter change and animate the reflow —
 * survivors glide to their new cells, newcomers rise in, leavers fall away.
 * Tiles reveal on first scroll with a clip-path wipe (batched).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { EASE, Flip, gsap, prefersReducedMotion, registerMotion, ScrollTrigger } from '../lib/motion.js';
import { enquireHref } from '../lib/product.js';
import { RollText, useIsoLayoutEffect } from './shared/motion-primitives.jsx';

export default function CategoryGrid({ category, tones }) {
  const [tone, setTone] = useState('all');
  const gridRef = useRef(null);
  const flipState = useRef(null);
  const designs = category.designs;

  const counts = useMemo(() => {
    const c = { all: designs.length };
    designs.forEach((d) => (c[d.tone] = (c[d.tone] ?? 0) + 1));
    return c;
  }, [designs]);
  const shown = tone === 'all' ? designs.length : counts[tone] ?? 0;
  const activeTones = tones.filter((t) => counts[t.id]);

  /* First-scroll reveal */
  useEffect(() => {
    registerMotion();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const tiles = gsap.utils.toArray('[data-tile]', gridRef.current);
      gsap.set(tiles, { autoAlpha: 0, y: 60 });
      ScrollTrigger.batch(tiles, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.2, ease: EASE.out, stagger: 0.08 });
          batch.forEach((tile, i) => {
            const media = tile.querySelector('[data-tile-media]');
            gsap.fromTo(media, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: EASE.inOut, delay: i * 0.08, clearProps: 'clipPath' });
            gsap.fromTo(media.querySelector('img'), { scale: 1.3 }, { scale: 1, duration: 1.8, ease: EASE.expo, delay: i * 0.08 });
          });
        },
      });
    }, gridRef);
    return () => ctx.revert();
  }, []);

  const choose = (next) => {
    if (next === tone) return;
    if (!prefersReducedMotion()) {
      flipState.current = Flip.getState(gridRef.current.querySelectorAll('[data-tile]'), { props: 'opacity' });
    }
    setTone(next);
  };

  /* Animate the reflow after React has applied the new display states */
  useIsoLayoutEffect(() => {
    const state = flipState.current;
    if (!state) return;
    flipState.current = null;
    Flip.from(state, {
      targets: gridRef.current.querySelectorAll('[data-tile]'),
      duration: 0.95,
      ease: EASE.inOut,
      absolute: true,
      stagger: 0.025,
      nested: true,
      onEnter: (els) =>
        gsap.fromTo(els, { autoAlpha: 0, y: 40, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, ease: EASE.out, delay: 0.25, stagger: 0.05 }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.92, duration: 0.45, ease: 'power2.in' }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }, [tone]);

  return (
    <div>
      {/* Filters */}
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-6">
        <div role="radiogroup" aria-label="Filter by tone" className="flex flex-wrap gap-2">
          {activeTones.map((t) => {
            const active = t.id === tone;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-cursor="link"
                onClick={() => choose(t.id)}
                className={`rounded-full border px-5 py-2.5 text-[12px] tracking-[0.02em] outline-none transition-[background-color,color,border-color] duration-700 ease-tihom focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                  active ? 'border-ink bg-ink text-paper' : 'border-ink/20 text-ink/70 hover:border-ink hover:text-ink'
                }`}
              >
                {t.label}
                <sup className="ml-1.5 font-mono text-[9px] opacity-60">{counts[t.id]}</sup>
              </button>
            );
          })}
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-stone" aria-live="polite">
          <RollText value={String(shown).padStart(2, '0')} /> designs
        </p>
      </div>

      {/* Grid */}
      <div ref={gridRef} className="grid grid-cols-2 gap-x-4 gap-y-14 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8 xl:grid-cols-4">
        {designs.map((d) => {
          const visible = tone === 'all' || d.tone === tone;
          const href = enquireHref({ type: category.slug, piece: `${d.title} — ${d.ref}`, colour: d.note, ref: d.ref });
          return (
            <article key={d.ref} data-tile data-flip-id={d.ref} style={{ display: visible ? undefined : 'none' }}>
              <a href={href} data-cursor="view" data-cursor-label="Enquire" className="group block outline-none focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper">
                <div data-tile-media className="relative aspect-[4/5] overflow-hidden bg-bone">
                  <img
                    src={d.image}
                    alt={`${d.title} in ${d.note.toLowerCase()}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-[scale] duration-[1400ms] ease-tihom group-hover:scale-[1.06]"
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-paper/80 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] backdrop-blur-md sm:left-4 sm:top-4">
                    {d.ref}
                  </span>
                  {/* Hover rail */}
                  <span className="absolute inset-x-0 bottom-0 flex translate-y-full items-center justify-between bg-ink px-4 py-3 text-[12px] text-paper transition-[translate] duration-700 ease-tihom group-hover:translate-y-0 group-focus-visible:translate-y-0">
                    Enquire about this design
                    <span aria-hidden>→</span>
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-light leading-tight sm:text-2xl">{d.title}</h3>
                <p className="mt-1 text-[13px] text-stone">{d.note}</p>
              </a>
            </article>
          );
        })}
      </div>
    </div>
  );
}
