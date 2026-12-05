/**
 * Cart state for the whole site — framework-agnostic (Nano Stores).
 *
 * Why a store and not React state: every page is its own Astro document, so the
 * header (plain Astro), the drawer and the product configurators (separate React
 * islands) can't share component state. They share this module instead:
 *
 *   React islands → `useStore($cart)` from @nanostores/react
 *   Astro scripts → `$cartCount.subscribe(fn)` / `openCart()`
 *
 * The cart is persisted to localStorage (`@nanostores/persistent`) so it survives
 * full page loads — the page-transition curtain navigates with real page loads —
 * and stays in sync across browser tabs.
 *
 * Line item:
 *   {
 *     id,               // unique line key; same configuration → same id → quantity merges
 *     sku,              // calculated SKU, e.g. TH-SLC-PB-RST
 *     productName,
 *     configuredPrice,  // number (INR) or null → "price on request" (made-to-order pieces)
 *     image,
 *     quantity,
 *     textileGrade,     // fabric line, e.g. "Premium Bouclé Fabric"
 *     dimension,        // e.g. "3-Seater", or null when the product has a single size
 *     colour,           // extra: selected colour/finish name
 *     category,         // extra: 'sofas' | 'lounge-chairs' (pre-fills the enquiry form)
 *   }
 */
import { atom, computed } from 'nanostores';
import { persistentAtom } from '@nanostores/persistent';

export const MAX_QUANTITY = 10;

const clampQuantity = (n) => Math.min(MAX_QUANTITY, Math.max(1, Math.round(Number(n)) || 1));
const isLine = (l) => l && typeof l.id === 'string' && typeof l.sku === 'string' && Number.isFinite(l.quantity);

/** Same SKU + same dimension = the same line. */
export const lineId = ({ sku, dimension }) => (dimension ? `${sku}|${dimension}` : sku);

/* ─────────────────────────────── State ─────────────────────────────── */

export const $cart = persistentAtom('tihom:cart:v1', [], {
  encode: JSON.stringify,
  // A corrupt or outdated payload must never break the site: fall back to an empty cart.
  decode: (raw) => {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isLine) : [];
    } catch {
      return [];
    }
  },
});

/** Drawer visibility — UI state, deliberately not persisted. */
export const $cartOpen = atom(false);

/* ───────────────────────────── Computed values ───────────────────────────── */

/** Number of pieces (sum of quantities) — the header badge. */
export const $cartCount = computed($cart, (items) => items.reduce((n, i) => n + i.quantity, 0));

/** Subtotal of every line that has a price. Price-on-request lines contribute 0. */
export const $cartTotal = computed($cart, (items) =>
  items.reduce((sum, i) => sum + (i.configuredPrice ?? 0) * i.quantity, 0),
);

/** True when any line is price-on-request → the total is partial and checkout isn't possible. */
export const $cartHasUnpriced = computed($cart, (items) => items.some((i) => i.configuredPrice == null));

/* ─────────────────────────────── Actions ─────────────────────────────── */

/** Add a configured piece. Adding the same configuration again increases its quantity. */
export function addCartItem(item, quantity = 1) {
  const id = item.id ?? lineId(item);
  const items = $cart.get();
  const existing = items.find((i) => i.id === id);

  $cart.set(
    existing
      ? items.map((i) => (i.id === id ? { ...i, quantity: clampQuantity(i.quantity + quantity) } : i))
      : [...items, { dimension: null, configuredPrice: null, ...item, id, quantity: clampQuantity(quantity) }],
  );
}

export function removeCartItem(id) {
  $cart.set($cart.get().filter((i) => i.id !== id));
}

/** Set an exact quantity; 0 (or less) removes the line. */
export function setCartItemQuantity(id, quantity) {
  if (quantity < 1) return removeCartItem(id);
  $cart.set($cart.get().map((i) => (i.id === id ? { ...i, quantity: clampQuantity(quantity) } : i)));
}

export const clearCart = () => $cart.set([]);

export const openCart = () => $cartOpen.set(true);
export const closeCart = () => $cartOpen.set(false);
