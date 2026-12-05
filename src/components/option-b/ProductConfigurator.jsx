/**
 * OPTION B — The Immersive Horizontal Flow (Awwwards register)
 *
 *  1. Hero      full-bleed, full-height chair. Pinned; on scroll the frame shrinks
 *               into a fixed, centred gallery card while the editorial copy
 *               resolves either side of it.
 *  2. In the room  a pinned horizontal track (xPercent) of lifestyle photography,
 *               with per-image parallax (containerAnimation) and velocity skew.
 *  3. Glass bar fixed, glassmorphic configurator at the bottom of the viewport.
 *               Swatch click → the hero image is replaced by six vertical slices
 *               that slide up in a staggered wave, each with counter-parallax.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EASE, gsap, prefersReducedMotion, registerMotion, ScrollTrigger, SplitText } from '../../lib/motion.js';
import { mailtoHref, priceLabel, productEnquireHref, skuFor, telHref } from '../../lib/product.js';
import AddToCartButton from '../AddToCartButton.jsx';
import {
  preloadImage,
  RollText,
  startVelocityLoop,
  Swatch,
  useIntroReveals,
  useIsoLayoutEffect,
  usePreloadAll,
} from '../shared/motion-primitives.jsx';

const STRIPS = 6;
/** Side-copy column width: never wider than the gutter left by the gallery card. */
const SIDE_W = 'min(19vw, calc((100vw - var(--card-w, 40vw)) / 2 - 7rem))';

const bgFor = (sw) => ({
  backgroundColor: sw.hex ?? sw.hexes?.[0],
  backgroundImage: `url("${sw.image}")`,
  backgroundPosition: sw.focal ?? '50% 50%',
});

/* ────────────────────────────────────────────────────────────────────────────
 * SliceStage — staggered vertical slide transition.
 *
 * The incoming photo is rendered across STRIPS vertical columns. Each column is
 * a window onto the full-frame image (container-query units keep every slice
 * pixel-aligned at any frame size, even while the frame is resizing on scroll).
 * Columns rise from below in a left→right wave; inside each, the photo travels
 * the opposite way (counter-parallax) and settles from 1.12 → 1. The outgoing
 * photo is pushed up and dimmed underneath. Clicks during a transition queue.
 * ──────────────────────────────────────────────────────────────────────────── */

function SliceStage({ target, baseRef }) {
  const [base, setBase] = useState(target);
  const [incoming, setIncoming] = useState(null);
  const stripsRef = useRef(null);
  const busy = useRef(false);
  const queued = useRef(null);
  const shownId = useRef(target.id);

  useEffect(() => {
    if (busy.current) {
      queued.current = target.id === shownId.current ? null : target;
      return;
    }
    if (target.id === shownId.current) return;
    shownId.current = target.id;
    setIncoming(target);
  }, [target]);

  useIsoLayoutEffect(() => {
    if (!incoming) return;
    busy.current = true;
    const baseEl = baseRef.current;
    const strips = stripsRef.current.querySelectorAll('[data-strip]');
    const medias = stripsRef.current.querySelectorAll('[data-strip-media]');

    const done = () => {
      gsap.set(baseEl, { clearProps: 'transform,filter' });
      busy.current = false;
      const next = queued.current;
      queued.current = null;
      setBase(incoming);
      if (next && next.id !== incoming.id) {
        shownId.current = next.id;
        setIncoming(next);
      } else {
        setIncoming(null);
      }
    };

    if (prefersReducedMotion()) {
      const t = gsap.fromTo(stripsRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, onComplete: done });
      return () => t.kill();
    }

    const D = 1.25;
    const each = 0.075;
    const tl = gsap.timeline({ onComplete: done });
    tl.fromTo(strips, { yPercent: 100 }, { yPercent: 0, duration: D, ease: EASE.inOut, stagger: { each } }, 0)
      .fromTo(
        medias,
        { yPercent: -55, scale: 1.12 },
        { yPercent: 0, scale: 1, duration: D + 0.3, ease: EASE.inOut, stagger: { each } },
        0,
      )
      .fromTo(
        baseEl,
        { filter: 'brightness(1) saturate(1)' }, // explicit start — from `none` GSAP would flash black
        { yPercent: -8, scale: 1.18, filter: 'brightness(0.6) saturate(0.85)', duration: D + each * (STRIPS - 1), ease: EASE.inOut },
        0,
      );
    return () => tl.kill();
  }, [incoming]);

  return (
    <>
      <div
        ref={baseRef}
        role="img"
        aria-label={base.alt}
        className="absolute inset-0 bg-cover will-change-transform"
        style={bgFor(base)}
      />
      {incoming && (
        <div key={incoming.id} ref={stripsRef} aria-hidden className="absolute inset-0" style={{ containerType: 'size' }}>
          {Array.from({ length: STRIPS }, (_, i) => (
            <div
              key={i}
              data-strip
              className="absolute inset-y-0 overflow-hidden will-change-transform"
              // +1px overlap hides sub-pixel seams between columns
              style={{ left: `calc(${i} * 100cqw / ${STRIPS})`, width: `calc(100cqw / ${STRIPS} + 1px)` }}
            >
              <div
                data-strip-media
                className="absolute inset-y-0 bg-cover will-change-transform"
                style={{ ...bgFor(incoming), left: `calc(${-i} * 100cqw / ${STRIPS})`, width: '100cqw', transformOrigin: '50% 50%' }}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */

export default function ProductConfigurator({ product, brand }) {
  const { swatches, material, lifestyle } = product;

  const [swatchId, setSwatchId] = useState(swatches[0].id);
  const [stageId, setStageId] = useState(swatches[0].id);
  const latestPick = useRef(swatchId);
  const swatch = swatches.find((s) => s.id === swatchId);
  const stageSwatch = swatches.find((s) => s.id === stageId);
  const index = swatches.findIndex((s) => s.id === swatchId);

  const sku = skuFor(product, swatch);
  const enquire = productEnquireHref(product, swatch);
  const mailto = mailtoHref(brand.email, `Enquiry — ${product.name} (${swatch.name})`, [
    'Hello TIHOM,',
    '',
    `I am interested in the ${product.name} in ${swatch.name}${swatch.note ? ` (${swatch.note})` : ''}.`,
    `Reference: ${sku}`,
  ]);
  const price = priceLabel(product);
  const aspect = product.cardAspect ?? 1;

  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const frameRef = useRef(null);
  const clipRef = useRef(null);
  const zoomRef = useRef(null);
  const baseRef = useRef(null);
  const shadeRef = useRef(null);
  const titleRef = useRef(null);
  const hintRef = useRef(null);
  const captionRef = useRef(null);
  const hSectionRef = useRef(null);
  const trackRef = useRef(null);
  const hProgressRef = useRef(null);
  const barRef = useRef(null);
  const thumbRef = useRef(null);

  const imageList = useMemo(() => swatches.map((s) => s.image), [swatches]);
  usePreloadAll(imageList);
  useIntroReveals(rootRef, { fadeDelay: 0.9 });

  /* ── Load: frame wipes up, photo settles, glass bar docks ─────────────── */
  useEffect(() => {
    registerMotion();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        clipRef.current,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: EASE.inOut, clearProps: 'clipPath' },
      );
      gsap.from(baseRef.current, { scale: 1.3, duration: 2.4, ease: EASE.expo });
      gsap.from(barRef.current.firstElementChild, { yPercent: 160, autoAlpha: 0, duration: 1.4, ease: EASE.out, delay: 1.1 });
    });
    return () => ctx.revert();
  }, []);

  /* ── Scroll choreography ──────────────────────────────────────────────── */
  useEffect(() => {
    registerMotion();
    const hero = heroRef.current;
    const frame = frameRef.current;
    const hSection = hSectionRef.current;
    const track = trackRef.current;
    const mm = gsap.matchMedia();

    mm.add({ desktop: '(min-width: 1024px)', motion: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
      const { desktop, motion } = ctx.conditions;

      // Compositor hint for the pinned containers only; reverted with this matchMedia context.
      gsap.set(hSection, { willChange: 'transform' });

      /* 1 ─ Hero → centred gallery (motion only; reduced motion keeps a static hero) */
      if (motion) {
        gsap.set(hero, { willChange: 'transform' });
        // Gallery card follows the product's photo aspect (chairs ≈ square, sofas wide).
        // The width is published as --card-w so the flanking copy never collides.
        const card = () => {
          const W = hero.clientWidth;
          const H = hero.clientHeight;
          let w;
          let h;
          if (desktop) {
            h = Math.min(H * 0.62, 720);
            w = Math.min(h * aspect, W * 0.5);
            h = w / aspect;
          } else {
            w = W * 0.86;
            h = Math.min(w / aspect, H * 0.54);
          }
          hero.style.setProperty('--card-w', `${w}px`);
          return { w, h };
        };

        // Side copy: line-masked, revealed/reversed as the gallery state is reached.
        let copyShown = false;
        const holders = [];
        if (desktop) {
          const copyEls = gsap.utils.toArray('[data-split="manual"]', hero);
          gsap.set(copyEls, { visibility: 'visible' });
          copyEls.forEach((el, i) => {
            const holder = { tl: null };
            SplitText.create(el, {
              type: 'lines',
              mask: 'lines',
              linesClass: 'split-line',
              autoSplit: true,
              onSplit(self) {
                holder.tl?.kill();
                holder.tl = gsap
                  .timeline({ paused: true })
                  .fromTo(self.lines, { yPercent: 118 }, { yPercent: 0, duration: 1.2, ease: EASE.out, stagger: 0.07, delay: i * 0.14 });
                if (copyShown) holder.tl.progress(1);
              },
            });
            holders.push(holder);
          });
        }
        const copyFades = gsap.utils.toArray('[data-copy-fade]', hero);
        gsap.set(copyFades, { autoAlpha: 0, y: 16 });
        const showCopy = (on) => {
          if (on === copyShown) return;
          copyShown = on;
          holders.forEach((h) => (on ? h.tl?.play() : h.tl?.reverse()));
          gsap.to(copyFades, { autoAlpha: on ? 1 : 0, y: on ? 0 : 16, duration: 0.9, ease: EASE.out, stagger: 0.06, delay: on ? 0.3 : 0, overwrite: true });
        };

        gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: hero,
              start: 'top top',
              end: () => `+=${hero.clientHeight * (desktop ? 1.6 : 1.2)}`,
              pin: true,
              scrub: 1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                if (self.progress > 0.55) showCopy(true);
                else if (self.progress < 0.42) showCopy(false);
              },
            },
          })
          .fromTo(
            frame,
            { width: () => hero.clientWidth, height: () => hero.clientHeight, y: 0 },
            { width: () => card().w, height: () => card().h, y: () => -hero.clientHeight * 0.035, ease: 'power2.inOut', duration: 1 },
            0,
          )
          .fromTo(clipRef.current, { borderRadius: 0 }, { borderRadius: 6, ease: 'power2.inOut', duration: 1 }, 0)
          .fromTo(zoomRef.current, { scale: 1.12 }, { scale: 1, ease: 'power1.out', duration: 1 }, 0)
          .to(titleRef.current, { yPercent: -35, autoAlpha: 0, ease: 'power1.in', duration: 0.45 }, 0)
          .to([shadeRef.current, hintRef.current], { autoAlpha: 0, duration: 0.35 }, 0)
          .fromTo(captionRef.current, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.3 }, 0.72)
          .to({}, { duration: 0.45 }); // hold the gallery while the copy is read
      }

      /* 2 ─ Horizontal lifestyle flow: track translates by xPercent */
      const distance = () => Math.max(0, track.scrollWidth - hSection.clientWidth);
      const setProgress = gsap.quickSetter(hProgressRef.current, 'scaleX');
      const hTween = gsap.to(track, {
        xPercent: () => (-100 * distance()) / track.scrollWidth,
        ease: 'none',
        scrollTrigger: {
          trigger: hSection,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: motion ? 1 : true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => setProgress(self.progress),
        },
      });

      if (!motion) return;

      // Per-image parallax inside each frame, keyed to the horizontal tween.
      gsap.utils.toArray('[data-parallax]', track).forEach((img) => {
        gsap.fromTo(
          img,
          { xPercent: -7 },
          {
            xPercent: 7,
            ease: 'none',
            scrollTrigger: { trigger: img.parentElement, containerAnimation: hTween, start: 'left right', end: 'right left', scrub: true },
          },
        );
      });
      gsap.utils.toArray('[data-h-reveal]', track).forEach((el) => {
        gsap.from(el, {
          autoAlpha: 0,
          y: 30,
          duration: 1.1,
          ease: EASE.out,
          scrollTrigger: { trigger: el, containerAnimation: hTween, start: 'left 90%', toggleActions: 'play none none reverse' },
        });
      });

      // Velocity skew: the gallery leans into fast scrolls and straightens at rest.
      const figs = gsap.utils.toArray('[data-fig]', track);
      const setSkew = gsap.quickSetter(figs, 'skewX', 'deg');
      let sk = 0;
      return startVelocityLoop((n, dt) => {
        sk += (-n * 3.5 - sk) * (1 - Math.exp(-dt / 120));
        if (Math.abs(sk) < 1e-3) sk = 0;
        setSkew(sk);
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    document.fonts?.ready.then(refresh);
    return () => {
      window.removeEventListener('load', refresh);
      mm.revert();
    };
  }, []);

  /* ── Bar thumbnail rolls to the new fabric ─────────────────────────────── */
  const firstThumb = useRef(true);
  useIsoLayoutEffect(() => {
    if (firstThumb.current) return void (firstThumb.current = false);
    if (prefersReducedMotion()) return;
    gsap.fromTo(thumbRef.current, { yPercent: 100 }, { yPercent: 0, duration: 0.9, ease: EASE.out, overwrite: true });
  }, [swatchId]);

  const select = useCallback((sw) => {
    if (sw.id === latestPick.current) return;
    latestPick.current = sw.id;
    setSwatchId(sw.id);
    preloadImage(sw.image).then(() => {
      if (latestPick.current === sw.id) setStageId(sw.id);
    });
  }, []);

  return (
    <div ref={rootRef}>
      {/* ═══ 1 · HERO → GALLERY ═══ */}
      <section ref={heroRef} aria-label={product.name} className="relative h-svh w-full overflow-hidden bg-paper">
        <div className="absolute inset-0 grid place-items-center">
          <div ref={frameRef} className="relative h-full w-full will-change-[width,height]">
            <div ref={clipRef} data-layer-clip className="absolute inset-0 overflow-hidden bg-bone">
              <div ref={zoomRef} className="absolute inset-0 will-change-transform">
                <SliceStage target={stageSwatch} baseRef={baseRef} />
              </div>
              <div aria-hidden className="grain pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay" />
              <div ref={shadeRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-paper/90 via-paper/35 to-transparent" />
            </div>

            {/* Gallery caption — rides under the card once it has shrunk */}
            <div ref={captionRef} className="invisible absolute inset-x-0 top-full mt-4 flex items-baseline justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.22em] text-stone">
              <span>
                Nº <RollText value={String(index + 1).padStart(2, '0')} /> / {String(swatches.length).padStart(2, '0')}
              </span>
              <span className="text-ink">
                <RollText value={swatch.name} />
              </span>
            </div>
          </div>
        </div>

        {/* Hero title — staggered line reveal on load */}
        <div ref={titleRef} className="pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-[17svh] sm:px-10 lg:px-14 lg:pb-[15svh]">
          <p data-split data-delay="0.35" data-duration="1.1" className="mb-5 font-mono text-[10px] uppercase tracking-[0.28em] text-ink/70">
            {product.collection} — {product.collectionLine}
          </p>
          <h1
            data-split
            data-tilt
            data-delay="0.45"
            data-duration="1.7"
            data-stagger="0.12"
            className="font-display text-[clamp(3.4rem,10.5vw,10.5rem)] font-light leading-[0.84] tracking-[-0.03em] text-ink"
          >
            {product.nameLead}
            <br />
            <em className="font-light italic text-taupe">{product.nameAccent}</em>
          </h1>
        </div>

        <div ref={hintRef} className="pointer-events-none absolute bottom-[17svh] right-6 hidden items-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-ink/70 sm:right-10 sm:flex lg:bottom-[15svh] lg:right-14">
          <span data-fade>{material.label}</span>
          <span data-fade aria-hidden className="inline-block h-px w-10 bg-ink/40" />
          <span data-fade>Scroll</span>
        </div>

        {/* Side copy (desktop, motion) — resolves either side of the gallery card */}
        <div className="b-side-copy pointer-events-none absolute inset-0">
          <div className="absolute left-14 top-1/2 max-w-[22rem] -translate-y-1/2" style={{ width: SIDE_W }}>
            <p data-copy-fade className="mb-5 font-mono text-[10px] uppercase tracking-[0.26em] text-stone">The piece</p>
            <p data-split="manual" className="font-display text-[clamp(1.3rem,1.7vw,1.85rem)] font-light leading-[1.22]">
              {product.tagline}
            </p>
          </div>
          <div className="absolute right-14 top-1/2 max-w-[22rem] -translate-y-1/2" style={{ width: SIDE_W }}>
            <p data-copy-fade className="mb-5 font-mono text-[10px] uppercase tracking-[0.26em] text-stone">Made in {brand.city}</p>
            <p data-split="manual" className="text-[14px] leading-[1.8] text-ink/75">
              {product.body}
            </p>
          </div>
        </div>
      </section>

      {/* Static copy for phones and reduced-motion (same words, normal flow) */}
      <section className="b-static-copy px-6 pb-16 pt-24 sm:px-10">
        <p data-fade="scroll" className="mb-5 font-mono text-[10px] uppercase tracking-[0.26em] text-stone">The piece</p>
        <p data-split="scroll" className="max-w-[26ch] font-display text-[clamp(1.6rem,6vw,2.4rem)] font-light leading-[1.15]">
          {product.tagline}
        </p>
        <p data-fade="scroll" className="mt-8 max-w-[52ch] text-[15px] leading-[1.8] text-ink/75">{product.body}</p>
      </section>

      {/* ═══ 2 · IN THE ROOM — horizontal flow ═══ */}
      <section ref={hSectionRef} aria-label="In the room" className="relative h-svh overflow-hidden bg-paper">
        <div aria-hidden className="absolute inset-x-6 top-[11svh] h-px bg-line sm:inset-x-10 lg:inset-x-14">
          <div ref={hProgressRef} className="h-full origin-left bg-ink" style={{ transform: 'scaleX(0)' }} />
        </div>

        <div ref={trackRef} className="flex h-full w-max items-start gap-[5vw] pl-6 pr-[10vw] pt-[17svh] will-change-transform sm:pl-10 lg:pl-14">
          <div className="w-[min(78vw,30rem)] shrink-0 pt-[4svh]">
            <p className="mb-6 font-mono text-[10px] uppercase tracking-[0.26em] text-stone">
              In the room — {String(lifestyle.length).padStart(2, '0')} scenes
            </p>
            <h2 data-split="scroll" data-stagger="0.09" className="font-display text-[clamp(2.2rem,4.4vw,4.4rem)] font-light leading-[0.98] tracking-[-0.02em]">
              {product.roomHeading}
            </h2>
          </div>

          {lifestyle.map((l, i) => {
            const tall = i % 2 === 0;
            return (
              <figure key={l.src} data-fig className={`shrink-0 ${tall ? '' : 'mt-[9svh]'}`}>
                <div
                  className="relative overflow-hidden bg-bone"
                  style={{ height: tall ? '52svh' : '40svh', aspectRatio: `${l.w} / ${l.h}` }}
                >
                  <img
                    data-parallax
                    src={l.src}
                    alt={l.alt}
                    width={l.w}
                    height={l.h}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-y-0 left-[-8%] h-full w-[116%] max-w-none object-cover"
                  />
                </div>
                <figcaption data-h-reveal className="mt-4 flex max-w-[26rem] items-baseline gap-4">
                  <span className="font-mono text-[10px] tracking-[0.22em] text-stone">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-display text-lg font-light leading-snug sm:text-xl">{l.caption}</span>
                </figcaption>
              </figure>
            );
          })}

          <div className="flex w-[min(82vw,32rem)] shrink-0 flex-col justify-center self-stretch pb-[18svh]">
            <p data-h-reveal className="mb-6 font-mono text-[10px] uppercase tracking-[0.26em] text-stone">Contact</p>
            <h2 data-h-reveal className="font-display text-[clamp(2rem,3.6vw,3.6rem)] font-light leading-[1.02] tracking-[-0.02em]">
              {product.contact.lead}
            </h2>
            <p data-h-reveal className="mt-6 max-w-[36ch] text-[15px] leading-[1.8] text-ink/75">{product.contact.body}</p>
            <a
              data-h-reveal
              href={enquire}
              data-cursor="link"
              data-quote="enquire-panel"
              data-sku={sku}
              className="mt-8 w-fit rounded-full border border-ink/25 px-6 py-3.5 text-[13px] transition-colors duration-700 ease-tihom hover:border-ink hover:bg-ink hover:text-paper"
            >
              Start an enquiry
            </a>
            <div data-h-reveal className="mt-8 flex flex-col gap-2 font-display text-xl">
              <a href={mailto} data-cursor="link" data-quote="email-panel" data-sku={sku} className="w-fit underline decoration-line underline-offset-4 transition-colors duration-500 hover:decoration-ink">
                {brand.email}
              </a>
              <a href={telHref(brand.phone)} data-cursor="link" data-quote="phone-panel" data-sku={sku} className="w-fit underline decoration-line underline-offset-4 transition-colors duration-500 hover:decoration-ink">
                {brand.phone}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 3 · GLASS CONFIGURATOR BAR ═══ */}
      <div ref={barRef} className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-6">
        <div className="pointer-events-auto flex w-full max-w-[920px] items-center gap-2 rounded-full border border-white/60 bg-paper/55 p-1.5 shadow-[0_24px_60px_-24px_rgba(58,53,48,.5),inset_0_1px_0_rgba(255,255,255,.65)] backdrop-blur-2xl backdrop-saturate-150 sm:gap-5 sm:p-2">
          <span className="relative hidden size-12 shrink-0 overflow-hidden rounded-full bg-bone sm:block">
            <span ref={thumbRef} aria-hidden className="absolute inset-0 bg-cover" style={bgFor(swatch)} />
          </span>
          <div className="hidden min-w-0 md:block">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-stone">{material.label}</p>
            <p className="font-display text-xl leading-tight">
              <RollText value={swatch.name} />
            </p>
          </div>

          <div role="radiogroup" aria-label={`${material.label} colour`} className="flex flex-1 items-center justify-center gap-0.5 sm:gap-1.5 md:ml-auto md:flex-none">
            {swatches.map((sw) => (
              <Swatch key={sw.id} swatch={sw} size="sm" field={16} selected={sw.id === swatchId} onSelect={select} />
            ))}
          </div>

          <span aria-hidden className="hidden h-8 w-px bg-ink/10 lg:block" />
          <p className="hidden whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.2em] text-stone lg:block">{price}</p>

          <AddToCartButton product={product} swatch={swatch} sku={sku} compact />
        </div>
      </div>
    </div>
  );
}
