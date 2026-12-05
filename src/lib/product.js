/** Commerce helpers shared across pages. Pure — safe on the server. */

export const skuFor = (product, swatch) => `${product.skuPrefix}-${product.material.code}-${swatch.code}`;

export const telHref = (phone) => `tel:${phone.replace(/[^+\d]/g, '')}`;

export const priceLabel = (product, locale = 'en-IN', currency = 'INR') =>
  product.price == null
    ? 'Price on request'
    : new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(product.price);

/** Canonical product URL (the A/B splitter picks the variant). */
export const productHref = (product) => `/products/${product.slug}/`;

/** Enquiry page, pre-filled with whatever the visitor was looking at. */
export function enquireHref({ type, piece, colour, ref } = {}) {
  const q = new URLSearchParams();
  if (type) q.set('type', type);
  if (piece) q.set('piece', piece);
  if (colour) q.set('colour', colour);
  if (ref) q.set('ref', ref);
  const s = q.toString();
  return `/enquire/${s ? `?${s}` : ''}`;
}

export const productEnquireHref = (product, swatch) =>
  enquireHref({
    type: product.category,
    piece: product.name,
    colour: swatch.note ? `${swatch.name} (${swatch.note})` : swatch.name,
    ref: skuFor(product, swatch),
  });

export const formatMoney = (amount, locale = 'en-IN', currency = 'INR') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

/** The configured piece as a cart line (see store/cartStore.js for the shape). */
export const cartItemFor = (product, swatch, { dimension = null, price = product.price } = {}) => ({
  sku: skuFor(product, swatch),
  productName: product.name,
  configuredPrice: price ?? null, // null → price on request
  image: swatch.image,
  textileGrade: product.material.label,
  dimension,
  colour: swatch.name,
  category: product.category,
});

/** Enquiry page pre-filled from a whole cart. */
export function cartEnquireHref(items) {
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))];
  return enquireHref({
    type: categories.length === 1 ? categories[0] : undefined,
    piece: items.map((i) => (i.quantity > 1 ? `${i.productName} ×${i.quantity}` : i.productName)).join('; '),
    colour: items.map((i) => i.colour).filter(Boolean).join(', '),
    ref: items.map((i) => i.sku).join(', '),
  });
}

/** Plain-email fallback (used when no form endpoint is configured). */
export function mailtoHref(email, subject, lines) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}
