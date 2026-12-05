/**
 * Cart drawer — slides in from the right over a dark overlay.
 *
 * Mounted once in BaseLayout with `client:only="react"`: the cart lives in
 * localStorage, so server-rendering it would only produce a hydration mismatch.
 *
 * Checkout vs. quote: a made-to-order piece with no published price can't be
 * checked out, so while any line is "price on request" the primary button becomes
 * "Request Quote" (→ enquiry form, pre-filled from the cart). Once every line has
 * a price it reads "Proceed to Checkout" and goes to CHECKOUT_HREF.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useStore } from '@nanostores/react';
import {
  $cart,
  $cartCount,
  $cartHasUnpriced,
  $cartOpen,
  $cartTotal,
  closeCart,
  MAX_QUANTITY,
  removeCartItem,
  setCartItemQuantity,
} from '../store/cartStore.js';
import { categories } from '../data/products.js';
import { EASE, gsap, prefersReducedMotion, registerMotion } from '../lib/motion.js';
import { cartEnquireHref, formatMoney } from '../lib/product.js';

const CHECKOUT_HREF = '/checkout/'; // the checkout page is the next build

/* ─────────────────────────── Line item ─────────────────────────── */

function QuantityStepper({ item }) {
  const btn =
    'grid size-9 place-items-center text-[16px] outline-none transition-opacity duration-300 hover:opacity-60 focus-visible:ring-1 focus-visible:ring-ink disabled:opacity-25 disabled:hover:opacity-25';
  return (
    <div className="inline-flex items-center rounded-full border border-ink/15">
      <button type="button" className={btn} disabled={item.quantity <= 1} aria-label={`Decrease quantity of ${item.productName}`} onClick={() => setCartItemQuantity(item.id, item.quantity - 1)}>
        −
      </button>
      <span className="w-6 text-center text-[13px] tabular-nums" aria-live="polite">
        {item.quantity}
      </span>
      <button type="button" className={btn} disabled={item.quantity >= MAX_QUANTITY} aria-label={`Increase quantity of ${item.productName}`} onClick={() => setCartItemQuantity(item.id, item.quantity + 1)}>
        +
      </button>
    </div>
  );
}

function CartLine({ item }) {
  const detail = [item.colour, item.dimension].filter(Boolean).join(' · ');
  return (
    <li data-cart-reveal className="grid grid-cols-[5.5rem_1fr] gap-5 border-b border-line py-6">
      <img src={item.image} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-sm bg-bone object-cover" />
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-display text-[1.4rem] font-light leading-tight">{item.productName}</p>
            {detail && <p className="mt-1 text-[12px] text-ink/70">{detail}</p>}
            <p className="text-[12px] text-stone">{item.textileGrade}</p>
          </div>
          <p className="shrink-0 text-[13px] tabular-nums">
            {item.configuredPrice == null ? 'On request' : formatMoney(item.configuredPrice * item.quantity)}
          </p>
        </div>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-stone">{item.sku}</p>
        <div className="mt-auto flex items-center justify-between pt-4">
          <QuantityStepper item={item} />
          <button
            type="button"
            onClick={() => removeCartItem(item.id)}
            className="text-[12px] text-stone underline decoration-line underline-offset-4 outline-none transition-colors duration-500 hover:text-ink hover:decoration-ink focus-visible:ring-1 focus-visible:ring-ink"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

/* ─────────────────────────── Drawer ─────────────────────────── */

export default function CartDrawer() {
  const items = useStore($cart);
  const open = useStore($cartOpen);
  const count = useStore($cartCount);
  const total = useStore($cartTotal);
  const hasUnpriced = useStore($cartHasUnpriced);

  const rootRef = useRef(null);
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const closeBtnRef = useRef(null);
  const openerRef = useRef(null); // whatever opened the drawer → focus returns there on close
  const lastClicked = useRef(null);
  const mounted = useRef(false);

  /* Safari (macOS + iOS) never focuses a button on click, so `document.activeElement` can't tell
     us what opened the drawer. Remember the last clicked control instead. */
  useEffect(() => {
    const remember = (e) => (lastClicked.current = e.target.closest?.('button, a') ?? null);
    document.addEventListener('click', remember, true);
    return () => document.removeEventListener('click', remember, true);
  }, []);

  /* Parked state before first paint: off-screen right, overlay clear, hidden from AT. */
  useLayoutEffect(() => {
    registerMotion();
    gsap.set(panelRef.current, { xPercent: 100 });
    gsap.set(overlayRef.current, { autoAlpha: 0 });
    gsap.set(rootRef.current, { visibility: 'hidden' });
  }, []);

  /* Open / close */
  useEffect(() => {
    if (!mounted.current) return void (mounted.current = true);

    const root = rootRef.current;
    const instant = prefersReducedMotion();
    const lenis = window.__lenis;
    const reveals = root.querySelectorAll('[data-cart-reveal]');

    if (open) {
      openerRef.current = document.activeElement !== document.body ? document.activeElement : lastClicked.current;
      lenis ? lenis.stop() : (document.documentElement.style.overflow = 'hidden'); // lock page scroll
      gsap.set(root, { visibility: 'visible' });
      const tl = gsap.timeline();
      tl.to(overlayRef.current, { autoAlpha: 1, duration: instant ? 0 : 0.6, ease: 'power2.out' }, 0)
        .to(panelRef.current, { xPercent: 0, duration: instant ? 0 : 0.95, ease: EASE.out }, 0)
        .fromTo(reveals, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: instant ? 0 : 0.9, ease: EASE.out, stagger: 0.06 }, instant ? 0 : 0.3);
      closeBtnRef.current?.focus({ preventScroll: true });
      return () => tl.kill();
    }

    lenis ? lenis.start() : (document.documentElement.style.overflow = '');
    const tl = gsap.timeline({ onComplete: () => gsap.set(root, { visibility: 'hidden' }) });
    tl.to(panelRef.current, { xPercent: 100, duration: instant ? 0 : 0.7, ease: EASE.inOut }, 0).to(
      overlayRef.current,
      { autoAlpha: 0, duration: instant ? 0 : 0.6, ease: 'power2.inOut' },
      0,
    );
    openerRef.current?.focus?.({ preventScroll: true });
    return () => tl.kill();
  }, [open]);

  /* Keyboard: Esc closes, Tab stays inside the drawer */
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') return closeCart();
      if (e.key !== 'Tab') return;
      const focusable = panelRef.current.querySelectorAll('a[href], button:not([disabled])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  /* Footer copy depends on whether every line has a price */
  const canCheckout = items.length > 0 && !hasUnpriced;
  const subtotal = total > 0 ? formatMoney(total) : 'Price on request';
  const note = canCheckout
    ? 'Made to order. Delivery and lead time are confirmed at checkout.'
    : total > 0
      ? 'Plus pieces priced on request. Send us your selection and we will quote the full order.'
      : 'Every piece is made to order. Send us your selection and we will reply with a quote.';

  return (
    <div ref={rootRef} data-cart-drawer aria-hidden={!open} className="fixed inset-0 z-[120]">
      {/* Dark overlay — touch-none stops the page behind from scrolling on iOS */}
      <div ref={overlayRef} onClick={closeCart} aria-hidden className="absolute inset-0 touch-none bg-[#14110f]/65" />

      {/* Panel — h-dvh tracks the *visible* viewport so the footer button never hides behind Safari's toolbar */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="absolute right-0 top-0 flex h-dvh w-full max-w-[30rem] flex-col bg-white text-ink will-change-transform"
      >
        <header className="flex items-center justify-between border-b border-line px-6 py-6 sm:px-8">
          <h2 id="cart-title" className="font-display text-[1.9rem] font-light leading-none">
            Your Selection
            <span className="ml-3 align-top font-mono text-[10px] tracking-[0.2em] text-stone">{String(count).padStart(2, '0')}</span>
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeCart}
            data-cursor="link"
            className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] outline-none transition-opacity duration-300 hover:opacity-60 focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-4"
          >
            Close
            <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.25">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div data-cart-reveal className="flex flex-1 flex-col justify-center px-6 sm:px-8">
            <p className="font-display text-[2.2rem] font-light leading-[1.05]">Nothing here yet.</p>
            <p className="mt-4 max-w-[30ch] text-[14px] leading-[1.8] text-ink/70">
              Choose a fabric and colour on any piece and add it — we will build it to order.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {categories.map((c) => (
                <a key={c.slug} href={`/${c.slug}/`} data-cursor="link" className="rounded-full border border-ink/20 px-6 py-3.5 text-[13px] transition-colors duration-500 hover:border-ink hover:bg-ink hover:text-paper">
                  {c.name}
                </a>
              ))}
            </div>
          </div>
        ) : (
          <>
            <ul data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-6 sm:px-8">
              {items.map((item) => (
                <CartLine key={item.id} item={item} />
              ))}
            </ul>

            <footer data-cart-reveal className="border-t border-line px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:px-8">
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Subtotal</p>
                <p className="font-display text-[2rem] font-light leading-none tabular-nums">{subtotal}</p>
              </div>
              <p className="mt-3 text-[12px] leading-[1.7] text-stone">{note}</p>

              <a
                href={canCheckout ? CHECKOUT_HREF : cartEnquireHref(items)}
                data-cursor="cta"
                data-cursor-label={canCheckout ? 'Checkout' : 'Quote'}
                data-quote={canCheckout ? 'checkout' : 'cart-quote'}
                className="group mt-6 flex items-center justify-between rounded-full bg-ink px-8 py-5 text-[13px] tracking-[0.02em] text-paper outline-none transition-colors duration-700 ease-tihom hover:bg-taupe focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-4"
              >
                {canCheckout ? 'Proceed to Checkout' : 'Request Quote'}
                <svg aria-hidden viewBox="0 0 24 24" className="size-4 transition-[rotate,translate] duration-700 ease-tihom group-hover:translate-x-1 group-hover:-rotate-45" fill="none" stroke="currentColor" strokeWidth="1.25">
                  <path d="M4 12h16m-6-6l6 6-6 6" />
                </svg>
              </a>
              <button type="button" onClick={closeCart} className="mt-2 w-full py-3 text-[12px] text-stone outline-none transition-colors duration-500 hover:text-ink focus-visible:ring-1 focus-visible:ring-ink">
                Continue browsing
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
