/**
 * The product page's primary CTA (replaces the old "Request Quote" link).
 * Pushes the configuration the visitor has chosen into the shared cart and opens the drawer.
 *
 * Label follows the data: a priced piece reads "Add to Cart"; a made-to-order piece with
 * no published price keeps the "Request Quote" wording the site already used.
 */
import { addCartItem, openCart } from '../store/cartStore.js';
import { cartItemFor } from '../lib/product.js';
import { Magnetic } from './shared/motion-primitives.jsx';

export default function AddToCartButton({ product, swatch, sku, dimension = null, price = product.price, compact = false }) {
  const priced = price != null;
  const label = priced ? 'Add to Cart' : 'Request Quote';
  const short = priced ? 'Add' : 'Quote'; // phones

  const onClick = () => {
    addCartItem({ ...cartItemFor(product, swatch, { dimension, price }), sku });
    openCart();
  };

  return (
    <Magnetic strength={0.32} field={70}>
      <button
        type="button"
        onClick={onClick}
        data-cursor="cta"
        data-cursor-label={priced ? 'Add' : 'Quote'}
        data-quote="add-to-cart"
        data-sku={sku}
        className={`group relative isolate block overflow-hidden rounded-full bg-ink text-paper outline-none focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
          compact ? 'px-5 py-3.5 text-[12px] sm:px-7 sm:py-4 sm:text-[13px]' : 'px-7 py-4 text-[13px] tracking-[0.02em] sm:px-9 sm:py-5'
        }`}
      >
        {/* Liquid fill rising as an ellipse, settling flat */}
        <span
          aria-hidden
          className="absolute inset-x-[-10%] bottom-0 -z-10 h-[220%] translate-y-full rounded-[50%] bg-taupe transition-[translate,border-radius] duration-[900ms] ease-tihom group-hover:translate-y-[30%] group-hover:rounded-none"
        />
        <span data-magnetic-inner className="relative flex items-center gap-3">
          {/* Label rolls up on hover: two stacked copies inside a clipped line */}
          <span className="relative block h-[1.25em] overflow-hidden">
            <span className="block transition-[translate] duration-700 ease-tihom group-hover:-translate-y-1/2">
              {[0, 1].map((copy) => (
                <span key={copy} aria-hidden={copy === 1 || undefined} className="block leading-[1.25em]">
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{label}</span>
                </span>
              ))}
            </span>
          </span>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="size-4 transition-[rotate,translate] duration-700 ease-tihom group-hover:translate-x-1 group-hover:-rotate-45"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          >
            <path d="M4 12h16m-6-6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </Magnetic>
  );
}
