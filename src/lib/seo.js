/** Structured data helpers. */

export const productJsonLd = (product, brand, base) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: product.name,
  brand: { '@type': 'Brand', name: brand.name },
  description: product.tagline,
  image: product.swatches.map((s) => new URL(s.image, base).href),
  material: product.material.label,
  color: product.swatches.map((s) => s.name).join(', '),
});

export const orgJsonLd = (brand, base) => ({
  '@context': 'https://schema.org',
  '@type': 'FurnitureStore',
  name: brand.name,
  url: new URL('/', base).href,
  email: brand.email,
  telephone: brand.phone,
  address: { '@type': 'PostalAddress', addressLocality: brand.city, addressCountry: 'IN' },
  description: brand.about[0],
});
