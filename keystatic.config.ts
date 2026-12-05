/**
 * Keystatic CMS — marketing content and imagery only.
 *
 * Source of truth split:
 *   Keystatic (git)  → copy, images, narrative, display price      (this file)
 *   Cloudflare D1    → SKUs, real prices, suppliers, orders        (db/schema.sql)
 * The two meet on the product slug: src/content/products/<slug>.mdoc ↔ products.slug.
 *
 * Storage:
 *   `npm run dev`                    → local  (writes straight to src/content on disk)
 *   production build (.dev/.pages.dev) → github (every save is a commit → Cloudflare rebuilds)
 *   PUBLIC_KEYSTATIC_STORAGE=github  → force GitHub mode locally (needed once, to create the GitHub App)
 */
import { config, collection, singleton, fields } from '@keystatic/core';

const useGitHub = import.meta.env.PROD || import.meta.env.PUBLIC_KEYSTATIC_STORAGE === 'github';

const REPO = { owner: 'adityatrivedi2001', name: 'tihom-furniture' } as const;

/** Images are committed next to the content; relative paths keep astro:assets optimisation working. */
const productImage = (label: string, description?: string) =>
  fields.image({
    label,
    description,
    directory: 'src/assets/products',
    publicPath: '../../assets/products/',
    validation: { isRequired: true },
  });

export default config({
  storage: useGitHub ? { kind: 'github', repo: REPO } : { kind: 'local' },

  ui: {
    brand: { name: 'TIHOM Furniture' },
    navigation: {
      Catalogue: ['products'],
      Site: ['settings'],
    },
  },

  collections: {
    products: collection({
      label: 'Products',
      path: 'src/content/products/*',
      slugField: 'title',
      format: { contentField: 'narrative' }, // → src/content/products/<slug>.mdoc
      entryLayout: 'content',
      columns: ['title', 'category'],
      previewUrl: '/products/{slug}/',
      schema: {
        // Title + Slug in one field; the slug is the join key to D1 `products.slug`.
        title: fields.slug({
          name: { label: 'Title', validation: { length: { min: 2, max: 80 } } },
          slug: {
            label: 'Slug',
            description: 'URL handle. Must match products.slug in the D1 database (e.g. cloud-sofa).',
          },
        }),
        tagline: fields.text({
          label: 'Tagline',
          multiline: true,
          validation: { length: { min: 1, max: 220 } },
        }),
        category: fields.select({
          label: 'Category',
          options: [
            { label: 'Sofas', value: 'sofas' },
            { label: 'Lounge Chairs', value: 'lounge-chairs' },
          ],
          defaultValue: 'sofas',
        }),
        basePrice: fields.integer({
          label: 'Base Price (₹)',
          description:
            'Display "from" price only. Leave empty for "Price on request". Checkout always charges the SKU price from D1.',
          validation: { min: 0 },
        }),
        coverImage: productImage('Cover Image', 'Hero / card image. Landscape, at least 2000px wide.'),
        coverImageAlt: fields.text({
          label: 'Cover Image Alt Text',
          validation: { length: { min: 1, max: 160 } },
        }),
        gallery: fields.array(
          fields.object({
            image: productImage('Image'),
            alt: fields.text({ label: 'Alt Text', validation: { length: { min: 1, max: 160 } } }),
            caption: fields.text({ label: 'Caption (optional)' }),
          }),
          {
            label: 'Gallery Images',
            itemLabel: (props) => props.fields.caption.value || props.fields.alt.value || 'Image',
          },
        ),
        narrative: fields.markdoc({
          label: 'Product Narrative',
          options: {
            image: {
              directory: 'src/assets/products/narrative',
              publicPath: '../../assets/products/narrative/',
            },
          },
        }),
      },
    }),
  },

  singletons: {
    settings: singleton({
      label: 'Global Settings',
      path: 'src/content/settings/global',
      format: { data: 'json' },
      schema: {
        supportPhone: fields.text({
          label: 'Support Phone',
          description: 'International format, e.g. +91-62639-77280',
          validation: {
            length: { min: 8, max: 20 },
            pattern: { regex: /^\+?[\d\s-]{8,20}$/, message: 'Digits, spaces, dashes and a leading + only' },
          },
        }),
        supportEmail: fields.text({
          label: 'Support Email',
          validation: {
            pattern: { regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' },
          },
        }),
        instagramUrl: fields.url({
          label: 'Instagram URL',
          validation: { isRequired: false },
        }),
      },
    }),
  },
});
