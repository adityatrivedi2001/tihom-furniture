/**
 * OPTION A — The Editorial Split-Screen (Ligne Roset register)
 *
 *  Left  (w-1/2): edge-to-edge photograph, pinned by ScrollTrigger for the whole
 *                 section; scale reacts to scroll velocity and recovers at rest.
 *  Right (w-1/2): editorial copy, the bouclé swatch engine, sticky quote bar.
 *  Swatch click  → the new fabric is revealed by a clip-path circle that grows
 *                 from the centre of the image over the old one.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EASE, gsap, prefersReducedMotion, registerMotion, ScrollTrigger, setClip } from '../../lib/motion.js';
import { mailtoHref, priceLabel, skuFor, telHref } from '../../lib/product.js';
import AddToCartButton from '../AddToCartButton.jsx';
import {
  Magnetic,
  preloadImage,
  RollText,
  startVelocityLoop,
  Swatch,
  useIntroReveals,
  useIsoLayoutEffect,
  usePreloadAll,
} from '../shared/motion-primitives.jsx';

/* ────────────────────────────────────────────────────────────────────────────
 * Stage — layered photographs, each new one revealed through a growing circle.
 *   • circle radius tweens to the exact centre→corner distance (no overshoot)
 *   • incoming photo settles 1.2 → 1 (lens breathing in)
 *   • outgoing photo pushes in and dims (depth)
 *   • a hairline ring rides the mask's leading edge
 * Rapid clicks stack; layers beneath a finished reveal are garbage-collected.
 * ──────────────────────────────────────────────────────────────────────────── */

function Stage({ swatch, material, fit = 'cover', refs }) {
  const framed = fit === 'framed';
  const stageRef = useRef(null);
  const ringRef = useRef(null);
  const layerEls = useRef(new Map());
  const timelines = useRef(new Set());
  const [layers, setLayers] = useState(() => [{ key: 0, swatch }]);

  useEffect(() => {
    setLayers((prev) => {
      const top = prev[prev.length - 1];
      return top.swatch.id === swatch.id ? prev : [...prev, { key: top.key + 1, swatch }];
    });
  }, [swatch]);

  useIsoLayoutEffect(() => {
    if (layers.length < 2) return;
    const top = layers[layers.length - 1];
    const below = layers[layers.length - 2];
    const el = layerEls.current.get(top.key);
    if (!el || el.dataset.revealed) return;
    el.dataset.revealed = 'true';

    const w = stageRef.current.clientWidth;
    const h = stageRef.current.clientHeight;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.hypot(cx, cy) + 4;
    const media = el.querySelector('[data-layer-media]');
    const prevMedia = layerEls.current.get(below.key)?.querySelector('[data-layer-media]');

    const cleanup = () => {
      setClip(el, 'none');
      setLayers((prev) => prev.filter((l) => l.key >= top.key));
    };

    if (prefersReducedMotion()) {
      gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, onComplete: cleanup });
      return;
    }

    const mask = { r: 0 };
    const paint = () => setClip(el, `circle(${mask.r}px at ${cx}px ${cy}px)`); // also sets -webkit-clip-path
    paint(); // applied before the browser paints the new layer

    const tl = gsap.timeline({
      onComplete: () => {
        timelines.current.delete(tl);
        cleanup();
      },
    });
    timelines.current.add(tl);
    tl.to(mask, { r: radius, duration: 1.5, ease: EASE.inOut, onUpdate: paint }, 0)
      .fromTo(media, { scale: 1.2 }, { scale: 1, duration: 2, ease: EASE.expo }, 0)
      .fromTo(
        ringRef.current,
        { width: 0, height: 0, autoAlpha: 0.85 },
        { width: radius * 2, height: radius * 2, duration: 1.5, ease: EASE.inOut, overwrite: true },
        0,
      )
      .to(ringRef.current, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }, 0.95);
    if (prevMedia) {
      // Explicit start filter: tweening from `none` makes GSAP start at brightness(0) (a black flash).
      tl.fromTo(
        prevMedia,
        { filter: 'brightness(1) saturate(1)' },
        { scale: 1.07, filter: 'brightness(0.7) saturate(0.85)', duration: 1.5, ease: EASE.inOut },
        0,
      );
    }
  }, [layers]);

  useEffect(() => () => timelines.current.forEach((t) => t.kill()), []);

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden bg-bone">
      <div ref={refs.scrubRef} className="absolute inset-0 will-change-transform">
        <div ref={refs.velRef} className="absolute inset-0 origin-center overflow-hidden will-change-transform">
          {layers.map((l) => (
            <div
              key={l.key}
              ref={(node) => (node ? layerEls.current.set(l.key, node) : layerEls.current.delete(l.key))}
              data-layer-clip
              className="absolute inset-0 overflow-hidden bg-bone"
            >
              {/* 'cover' fills the column; 'framed' mounts a wide photo (sofas)
                  whole, like a print on the wall, so nothing is cropped. */}
              <div
                data-layer-media
                role="img"
                aria-label={l.swatch.alt}
                className={`absolute will-change-transform ${
                  framed
                    ? 'inset-x-[5%] inset-y-[14%] bg-contain bg-center bg-no-repeat lg:inset-x-[8%] lg:inset-y-[18%]'
                    : 'inset-0 bg-cover'
                }`}
                style={{
                  backgroundColor: framed ? undefined : l.swatch.hex ?? l.swatch.hexes?.[0],
                  backgroundImage: `url("${l.swatch.image}")`,
                  backgroundPosition: framed ? undefined : l.swatch.focal ?? '50% 50%',
                }}
              />
            </div>
          ))}
          <div aria-hidden className="grain pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay" />
        </div>
      </div>

      {/* Leading-edge ring (CSS translate centres it; GSAP only sizes it) */}
      <span
        ref={ringRef}
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-1/2 size-0 -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-0 ${
          framed ? 'border-ink/40' : 'border-paper/80'
        }`}
      />

      {/* Caption */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-7 sm:px-10 lg:px-14 lg:pb-12 ${
          framed ? 'pt-6 text-ink' : 'bg-linear-to-t from-ink/55 via-ink/15 to-transparent pt-28 text-paper'
        }`}
      >
        <p className={`font-mono text-[10px] uppercase tracking-[0.24em] ${framed ? 'text-stone' : 'text-paper/75'}`}>{material.label}</p>
        <p className="mt-2 font-display text-3xl font-light leading-none sm:text-4xl lg:text-5xl">
          <RollText value={swatch.name} />
        </p>
        <p className={`mt-2 h-4 font-mono text-[10px] uppercase tracking-[0.22em] ${framed ? 'text-stone' : 'text-paper/70'}`}>
          <RollText value={swatch.note ?? 'Made to order'} />
        </p>
      </div>

      {/* Scroll progress hairline */}
      <div aria-hidden className={`absolute inset-x-0 bottom-0 h-px ${framed ? 'bg-ink/15' : 'bg-paper/25'}`}>
        {/* Initial scale set inline: Tailwind v4's scale-x-* uses the CSS `scale`
            property, which would multiply with GSAP's transform and pin it at 0. */}
        <div ref={refs.progressRef} className={`h-full origin-left ${framed ? 'bg-ink' : 'bg-paper'}`} style={{ transform: 'scaleX(0)' }} />
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */

function StepHeading({ index, label, value }) {
  return (
    <div data-fade className="mb-7 flex items-baseline justify-between gap-6 border-t border-line pt-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-stone">
        <span className="text-ink">{index}</span>
        <span aria-hidden className="mx-3 inline-block h-px w-6 -translate-y-[3px] bg-stone/60" />
        {label}
      </p>
      {value != null && (
        <p className="text-right text-[13px] text-ink/80">
          <RollText value={value} />
        </p>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */

export default function ProductConfigurator({ product, brand, breadcrumb = [] }) {
  const { swatches, material } = product;

  const [swatchId, setSwatchId] = useState(swatches[0].id); // UI selection (instant)
  const [stageId, setStageId] = useState(swatches[0].id); // what the stage shows (after decode)
  const swatch = swatches.find((s) => s.id === swatchId);
  const stageSwatch = swatches.find((s) => s.id === stageId);

  const sku = skuFor(product, swatch);
  const mailto = mailtoHref(brand.email, `Enquiry — ${product.name} (${swatch.name})`, [
    'Hello TIHOM,',
    '',
    `I am interested in the ${product.name} in ${swatch.name}${swatch.note ? ` (${swatch.note})` : ''}.`,
    `Reference: ${sku}`,
  ]);
  const price = priceLabel(product);

  const rootRef = useRef(null);
  const stageColRef = useRef(null);
  const scrubRef = useRef(null);
  const velRef = useRef(null);
  const progressRef = useRef(null);
  const latestPick = useRef(swatchId);

  const imageList = useMemo(() => swatches.map((s) => s.image), [swatches]);
  usePreloadAll(imageList);
  useIntroReveals(rootRef);

  /* ── Intro: the stage opens from a thin horizontal slit, photo settles ── */
  useEffect(() => {
    registerMotion();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageColRef.current.firstElementChild,
        { clipPath: 'inset(48% 0% 48% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: EASE.inOut, clearProps: 'clipPath' },
      );
      gsap.from(stageColRef.current.querySelector('[data-layer-media]'), { scale: 1.35, duration: 2.2, ease: EASE.expo });
    });
    return () => ctx.revert();
  }, []);

  /* ── Scroll: pin, scrubbed zoom, progress, velocity inertia ────────────── */
  useEffect(() => {
    registerMotion();
    const mm = gsap.matchMedia();

    mm.add({ desktop: '(min-width: 1024px)', motion: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
      const { desktop, motion } = ctx.conditions;
      const range = { trigger: rootRef.current, start: 'top top', end: 'bottom bottom' };

      if (desktop) {
        // Hint the compositor *only while pinned* (reverted with the matchMedia context).
        gsap.set(stageColRef.current, { willChange: 'transform' });
        ScrollTrigger.create({ ...range, pin: stageColRef.current, pinSpacing: false, anticipatePin: 1, invalidateOnRefresh: true });
      }
      gsap.fromTo(progressRef.current, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { ...range, scrub: true } });
      if (!motion) return;

      gsap.fromTo(scrubRef.current, { scale: 1.04 }, { scale: 1, ease: 'none', scrollTrigger: { ...range, scrub: 1.2 } });

      // Velocity inertia: fast scroll → photo recedes (≈0.925), drifts against
      // the direction of travel and softens its corners; glides back at rest.
      const vel = velRef.current;
      const setScale = gsap.quickSetter(vel, 'scale');
      const setY = gsap.quickSetter(vel, 'yPercent');
      const setRadius = gsap.quickSetter(vel, 'borderRadius', 'px');
      let s = 1;
      let y = 0;
      return startVelocityLoop((n, dt) => {
        const k = 1 - Math.exp(-dt / 160);
        s += (1 - Math.abs(n) * 0.075 - s) * k;
        y += (n * 1.8 - y) * k;
        if (Math.abs(1 - s) < 1e-4 && Math.abs(y) < 1e-3) (s = 1), (y = 0);
        setScale(s);
        setY(y);
        setRadius((1 - s) * 240);
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    return () => {
      window.removeEventListener('load', refresh);
      mm.revert();
    };
  }, []);

  /* ── Selection: UI updates instantly; the stage reveals once decoded ──── */
  const select = useCallback(
    (sw) => {
      if (sw.id === latestPick.current) return;
      latestPick.current = sw.id;
      setSwatchId(sw.id);
      preloadImage(sw.image).then(() => {
        if (latestPick.current === sw.id) setStageId(sw.id);
      });
    },
    [],
  );

  return (
    <section ref={rootRef} className="relative lg:flex lg:items-start">
      {/* ═══ LEFT · pinned stage ═══ */}
      <div ref={stageColRef} className="h-[56svh] w-full max-lg:sticky max-lg:top-0 max-lg:z-20 lg:h-svh lg:w-1/2">
        <div className="h-full w-full">
          <Stage swatch={stageSwatch} material={material} fit={product.stageFit} refs={{ scrubRef, velRef, progressRef }} />
        </div>
      </div>

      {/* ═══ RIGHT · editorial + configurator ═══ */}
      <div className="relative w-full lg:w-1/2">
        <div className="px-6 pb-24 pt-10 sm:px-10 lg:px-16 lg:pt-36 xl:px-24">
          <nav data-fade aria-label="Breadcrumb" className="mb-14 font-mono text-[10px] uppercase tracking-[0.24em] text-stone">
            <ol className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <li>
                <a href="/" data-cursor="link" className="transition-colors duration-500 hover:text-ink">Home</a>
              </li>
              {breadcrumb.map((b) => (
                <li key={b.href} className="flex items-center gap-3">
                  <span aria-hidden>/</span>
                  <a href={b.href} data-cursor="link" className="transition-colors duration-500 hover:text-ink">{b.label}</a>
                </li>
              ))}
              <li className="flex items-center gap-3 text-ink">
                <span aria-hidden className="text-stone">/</span>
                <span aria-current="page">{product.name}</span>
              </li>
            </ol>
          </nav>

          {/* Editorial header — staggered line reveals on load */}
          <header className="mb-20">
            <p data-split data-delay="0.1" data-duration="1.1" className="mb-7 font-mono text-[10px] uppercase tracking-[0.28em] text-stone">
              {product.collection} — {product.collectionLine}
            </p>
            <h1
              data-split
              data-tilt
              data-delay="0.2"
              data-duration="1.6"
              data-stagger="0.11"
              className="font-display text-[clamp(3.6rem,7.4vw,7.5rem)] font-light leading-[0.88] tracking-[-0.025em]"
            >
              {product.nameLead} <em className="font-light italic text-taupe">{product.nameAccent}</em>
            </h1>
            <p
              data-split
              data-delay="0.6"
              data-stagger="0.07"
              className="mt-10 max-w-[30ch] font-display text-[clamp(1.45rem,2vw,1.95rem)] font-light leading-[1.2]"
            >
              {product.tagline}
            </p>
            <p
              data-split
              data-delay="0.85"
              data-duration="1.1"
              data-stagger="0.045"
              className="mt-8 max-w-[52ch] text-[15px] leading-[1.8] text-ink/75"
            >
              {product.body}
            </p>
            <p data-fade className="mt-8 font-mono text-[10px] uppercase tracking-[0.24em] text-stone">
              Made to order · {brand.city}
            </p>
          </header>

          {/* 01 — Fabric */}
          <div className="mb-16">
            <StepHeading index="01" label={material.label} value={swatch.name} />
            <div role="radiogroup" aria-label={`${material.label} colour`} data-fade className="grid grid-cols-5 gap-2">
              {swatches.map((sw) => (
                <div key={sw.id} className="flex flex-col items-center gap-3">
                  <Swatch swatch={sw} selected={sw.id === swatchId} onSelect={select} />
                  <span
                    className={`text-center font-mono text-[9px] uppercase leading-[1.5] tracking-[0.18em] transition-colors duration-700 ease-tihom sm:text-[10px] ${
                      sw.id === swatchId ? 'text-ink' : 'text-stone'
                    }`}
                  >
                    {sw.short ?? sw.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 02 — The house */}
          <div className="mb-16">
            <StepHeading index="02" label="The TIHOM way" />
            <p data-split="scroll" data-stagger="0.08" className="max-w-[22ch] font-display text-[clamp(1.8rem,2.6vw,2.6rem)] font-light leading-[1.08]">
              {brand.promise}
            </p>
          </div>

          {/* 03 — Contact */}
          <div>
            <StepHeading index="03" label="Contact" />
            <p data-split="scroll" data-stagger="0.06" className="max-w-[30ch] font-display text-[clamp(1.4rem,1.9vw,1.8rem)] font-light leading-[1.2]">
              {product.contact.lead}
            </p>
            <p data-fade="scroll" className="mt-4 max-w-[44ch] text-[15px] leading-[1.8] text-ink/70">{product.contact.body}</p>
            <dl data-fade="scroll" className="mt-8 grid gap-px overflow-hidden rounded-sm bg-line sm:grid-cols-2">
              <div className="bg-paper px-5 py-5">
                <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Email</dt>
                <dd className="mt-2">
                  <a href={mailto} data-cursor="link" data-quote="email-inline" data-sku={sku} className="font-display text-xl underline decoration-line underline-offset-4 transition-colors duration-500 hover:decoration-ink">
                    {brand.email}
                  </a>
                </dd>
              </div>
              <div className="bg-paper px-5 py-5">
                <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Phone</dt>
                <dd className="mt-2">
                  <a href={telHref(brand.phone)} data-cursor="link" data-quote="phone-inline" data-sku={sku} className="font-display text-xl underline decoration-line underline-offset-4 transition-colors duration-500 hover:decoration-ink">
                    {brand.phone}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* ═══ Sticky action bar ═══ */}
        <div className="sticky bottom-0 z-30 border-t border-line bg-paper/80 backdrop-blur-xl backdrop-saturate-150">
          <div className="flex items-center justify-between gap-4 px-6 py-4 sm:px-10 lg:px-16 lg:py-5 xl:px-24">
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.22em] text-stone">
                <RollText value={sku} />
              </p>
              <p className="mt-1 truncate font-display text-[1.3rem] font-light leading-none sm:text-[1.8rem]">{price}</p>
              <p className="mt-1.5 hidden truncate text-[11px] text-stone sm:block">
                {product.name} · <RollText value={swatch.name} />
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <Magnetic strength={0.3} field={50} display="" className="hidden md:max-lg:inline-block xl:inline-block">
                <a
                  href={telHref(brand.phone)}
                  data-cursor="link"
                  data-quote="phone-bar"
                  data-sku={sku}
                  className="block rounded-full border border-ink/20 px-6 py-4 text-[13px] tracking-[0.02em] transition-colors duration-700 ease-tihom hover:border-ink"
                >
                  <span data-magnetic-inner className="block">Call us</span>
                </a>
              </Magnetic>

              <AddToCartButton product={product} swatch={swatch} sku={sku} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
