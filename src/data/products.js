/**
 * TIHOM site data. Copy is taken from the 2026 Lounge Chair and Sofa Collection
 * catalogues; images are cropped from the same PDFs (wall wordmark removed).
 *
 * Placeholders to confirm before launch:
 *  • "Cloud Sofa" — the catalogue does not name its sofas; rename freely.
 *  • Single-colour swatch photos are the closest catalogue pieces, not the exact
 *    product in that fabric. Replace with real renders using the same file names.
 *  • Design titles in `designs` describe the photograph (no catalogue names exist).
 */

export const brand = {
  name: 'TIHOM Furniture',
  city: 'Mumbai',
  email: 'Tihom9201@gmail.com',
  phone: '+91-6263977280',
  promise: 'Custom-made. Quality-driven. Designed to stand out.',
  about: [
    'TIHOM Furniture is a Mumbai-based custom furniture house built for homes that refuse to look like everyone else’s.',
    'We design and make furniture to order — sculptural sofas, lounge chairs, modular seating, and statement pieces that start as a sketch or a 3D render and end as the exact piece in your living room.',
    'Colour, fabric, scale, and silhouette are not afterthoughts. They are the brief.',
  ],
  process:
    'We do not sell catalogue copies. We build one piece at a time. You choose the form, the fabric, the contrast, the comfort. We handle design, craft, and delivery so what you approved on screen is what arrives in the room.',
};

export const nav = [
  { label: 'Sofas', href: '/sofas/' },
  { label: 'Lounge Chairs', href: '/lounge-chairs/' },
  { label: 'About', href: '/#about' },
  { label: 'Enquire', href: '/enquire/' },
];

/* ─────────────────────────────── Categories ─────────────────────────────── */

export const TONES = [
  { id: 'all', label: 'All' },
  { id: 'neutral', label: 'Neutrals' },
  { id: 'earth', label: 'Earth tones' },
  { id: 'green', label: 'Greens' },
  { id: 'statement', label: 'Pattern & colour' },
];

const D = '/images/designs';

export const categories = [
  {
    slug: 'sofas',
    name: 'Sofas',
    singular: 'Sofa',
    index: '01',
    eyebrow: 'Sofa Collection — Timeless Elegance',
    headline: 'Sofas that belong to your home, not just your living room.',
    intro:
      'Every home is different. Every sitting style is different. That is why TIHOM sofas are designed around you.',
    cover: '/images/home/sofas.webp',
    coverAlt: 'A curved cream bouclé modular sofa wrapped around a round ottoman',
    closing: 'Your room is ready. The sofa should be too.',
    designs: [
      { ref: 'SF-01', title: 'Bolster sofa', note: 'Cream bouclé, walnut base', tone: 'neutral', image: `${D}/sf-01.webp` },
      { ref: 'SF-02', title: 'Serpentine sofa', note: 'Powder-blue bouclé', tone: 'statement', image: `${D}/sf-02.webp` },
      { ref: 'SF-03', title: 'Contour sofa', note: 'Mint and cream', tone: 'green', image: `${D}/sf-03.webp` },
      { ref: 'SF-04', title: 'Curved sectional', note: 'Cream bouclé, timber shell', tone: 'neutral', image: `${D}/sf-04.webp` },
      { ref: 'SF-05', title: 'Reclining sofa', note: 'Olive bouclé', tone: 'green', image: `${D}/sf-05.webp` },
      { ref: 'SF-06', title: 'Scalloped sofa', note: 'Oxblood bouclé', tone: 'earth', image: `${D}/sf-06.webp` },
      { ref: 'SF-07', title: 'Tufted sofa', note: 'Mustard velvet', tone: 'statement', image: `${D}/sf-07.webp` },
      { ref: 'SF-08', title: 'Curved sofa', note: 'Cream bouclé', tone: 'neutral', image: `${D}/sf-08.webp` },
      { ref: 'SF-09', title: 'Channel-back sofa', note: 'Green velvet, brass details', tone: 'green', image: `${D}/sf-09.webp` },
      { ref: 'SF-10', title: 'Curved loveseat', note: 'Olive bouclé', tone: 'green', image: `${D}/sf-10.webp` },
      { ref: 'SF-11', title: 'Lounge set', note: 'Cognac bouclé', tone: 'earth', image: `${D}/sf-11.webp` },
      { ref: 'SF-12', title: 'Botanical sectional', note: 'Embroidered cream', tone: 'statement', image: `${D}/sf-12.webp` },
    ],
  },
  {
    slug: 'lounge-chairs',
    name: 'Lounge Chairs',
    singular: 'Lounge Chair',
    index: '02',
    eyebrow: 'Lounge Chair Collection — Elegance & Comfort',
    headline: 'Built to be the first thing you notice, and the last thing you want to leave.',
    intro:
      'At TIHOM Furniture, every design starts with how you live — your space, your comfort, and the kind of elegance you want at home.',
    cover: '/images/home/lounge-chairs.webp',
    coverAlt: 'A cream bouclé barrel lounge chair in a sunlit living room',
    closing: 'Your room is ready. The lounge chair should be too.',
    designs: [
      { ref: 'LC-01', title: 'Sculpted chair', note: 'Cream bouclé, walnut legs', tone: 'neutral', image: `${D}/lc-01.webp` },
      { ref: 'LC-02', title: 'Rounded barrel chair', note: 'Chocolate bouclé', tone: 'earth', image: `${D}/lc-02.webp` },
      { ref: 'LC-03', title: 'Swivel barrel chair', note: 'Cream bouclé', tone: 'neutral', image: `${D}/lc-03.webp` },
      { ref: 'LC-04', title: 'High-arm lounge chair', note: 'Rust bouclé', tone: 'earth', image: `${D}/lc-04.webp` },
      { ref: 'LC-05', title: 'Club chair', note: 'Sage bouclé', tone: 'green', image: `${D}/lc-05.webp` },
      { ref: 'LC-06', title: 'Low swivel chair', note: 'Espresso bouclé', tone: 'earth', image: `${D}/lc-06.webp` },
      { ref: 'LC-07', title: 'Colour-block barrel chair', note: 'Cream, rust and charcoal', tone: 'statement', image: `${D}/lc-07.webp` },
      { ref: 'LC-08', title: 'Lattice lounge chair', note: 'Sand and cream jacquard', tone: 'statement', image: `${D}/lc-08.webp` },
      { ref: 'LC-09', title: 'Channel shell chair', note: 'Emerald velvet, brass legs', tone: 'green', image: `${D}/lc-09.webp` },
      { ref: 'LC-10', title: 'Botanical slipper chair', note: 'Printed cream bouclé', tone: 'statement', image: `${D}/lc-10.webp` },
      { ref: 'LC-11', title: 'Floral barrel chair', note: 'Printed red and cream', tone: 'statement', image: `${D}/lc-11.webp` },
      { ref: 'LC-12', title: 'Oversized lounge chair', note: 'Plum bouclé', tone: 'earth', image: `${D}/lc-12.webp` },
    ],
  },
];

export const getCategory = (slug) => categories.find((c) => c.slug === slug);

/* ──────────────────────────────── Products ──────────────────────────────── */

const SLC = '/images/signature-lounge-chair';
const CS = '/images/cloud-sofa';

export const products = [
  {
    slug: 'signature-lounge-chair',
    category: 'lounge-chairs',
    name: 'Signature Lounge Chair',
    nameLead: 'Signature',
    nameAccent: 'Lounge Chair',
    collection: 'Signature Lounge Chair Collection',
    collectionLine: 'Elegance & Comfort',
    skuPrefix: 'TH-SLC',
    tagline:
      'A sculptural two-tone barrel chair that wraps you in cream on one side and warm taupe on the other — two moods, one piece.',
    body:
      'Mumbai is our base because the city demands furniture that works in real homes: compact apartments, open living rooms, and sharp light. We do not sell catalog copies. We build one piece at a time. Choose the form, the fabric, the contrast, the comfort.',
    material: { id: 'premium-boucle', code: 'PB', label: 'Premium Bouclé Fabric' },
    price: null, // null → "Price on request"
    /** Option A stage: 'cover' fills the column; 'framed' mounts wide photos with margins. */
    stageFit: 'cover',
    /** Option B gallery card aspect (w / h). */
    cardAspect: 0.98,
    roomHeading: 'Choose the form, the fabric, the contrast, the comfort.',
    closing: 'We do not sell catalog copies. We build one piece at a time.',
    swatches: [
      {
        id: 'signature',
        code: 'SIG',
        name: 'Signature Two-Tone',
        short: 'Signature',
        note: 'Cream × Warm Taupe',
        hexes: ['#EEE8DC', '#76645A'],
        image: `${SLC}/signature-two-tone.webp`,
        focal: '50% 30%',
        alt: 'Signature Lounge Chair — a two-tone bouclé barrel chair, cream on one side and warm taupe on the other',
      },
      { id: 'cream', code: 'CRM', name: 'Cream', hex: '#EAE3D4', image: `${SLC}/cream.webp`, focal: '50% 45%', alt: 'Bouclé barrel lounge chair in cream' },
      { id: 'warm-taupe', code: 'WTP', name: 'Warm Taupe', hex: '#A8957F', image: `${SLC}/warm-taupe.webp`, focal: '45% 45%', alt: 'Bouclé barrel lounge chair in warm taupe' },
      { id: 'olive-green', code: 'OLV', name: 'Olive Green', hex: '#5E6A3B', image: `${SLC}/olive-green.webp`, focal: '45% 40%', alt: 'Bouclé barrel lounge chair in olive green' },
      { id: 'rust', code: 'RST', name: 'Rust', hex: '#A3452B', image: `${SLC}/rust.webp`, focal: '42% 45%', alt: 'Bouclé barrel lounge chair in rust' },
    ],
    lifestyle: [
      { src: `${SLC}/life-texture.webp`, w: 1364, h: 1800, caption: 'Soft where you rest. Strong where it matters.', alt: 'Close-up of soft fringed cushions in warm neutral fabric' },
      { src: `${SLC}/life-pair.webp`, w: 1175, h: 937, caption: 'Sit longer. Talk more. Rest better.', alt: 'A pair of bouclé lounge chairs facing each other beneath a timber arch' },
      { src: `${SLC}/life-panorama.webp`, w: 1536, h: 758, caption: 'Luxury should feel quiet, not loud.', alt: 'A sculpted taupe and cream chaise sofa in a warm, softly lit living room' },
      { src: `${SLC}/life-chaise.webp`, w: 1024, h: 1290, caption: 'Designed once. Lived with every day.', alt: 'A cream bouclé chaise beneath pendant lights and an abstract artwork' },
      { src: `${SLC}/life-rust-pair.webp`, w: 1122, h: 1023, caption: 'Every home is different. Every sitting style is different.', alt: 'Two patterned rust barrel chairs either side of a dark timber side table' },
      { src: `${SLC}/life-curve.webp`, w: 1541, h: 704, caption: 'Right scale. Right sit. Right finish.', alt: 'A curved cream bouclé sofa with a rust throw on a woven rug' },
    ],
    contact: {
      lead: 'A well-made lounge chair begins with a conversation.',
      body: 'Message us with your space, your style, and how you like to sit.',
    },
  },
  {
    slug: 'cloud-sofa',
    category: 'sofas',
    name: 'Cloud Sofa',
    nameLead: 'Cloud',
    nameAccent: 'Sofa',
    collection: 'Sofa Collection',
    collectionLine: 'Timeless Elegance',
    skuPrefix: 'TH-CLS',
    tagline:
      'A good sofa is not just fabric and foam. It is measured curves, balanced comfort, and finishing you notice up close.',
    body:
      'A sofa should not chase the season. It should hold the room. TIHOM Furniture builds seating around timeless elegance: balanced lines, generous comfort, and details that remain beautiful after daily use.',
    material: { id: 'premium-upholstery', code: 'PU', label: 'Premium Upholstery Fabric' },
    price: null,
    stageFit: 'framed',
    cardAspect: 1.7,
    roomHeading: 'Every home is different. Every sitting style is different.',
    closing: 'The best sofa does not demand attention. It earns it — through proportion, fabric, and the way it holds you.',
    swatches: [
      { id: 'cream', code: 'CRM', name: 'Cream', hex: '#E9E2D3', image: `${CS}/cream.webp`, focal: '50% 55%', alt: 'Rounded cloud sofa in cream bouclé on tapered timber legs' },
      { id: 'olive-green', code: 'OLV', name: 'Olive Green', hex: '#5C6B3A', image: `${CS}/olive-green.webp`, focal: '50% 50%', alt: 'Rounded cloud sofa in olive green bouclé' },
      { id: 'burnt-ochre', code: 'OCH', name: 'Burnt Ochre', hex: '#B0661F', image: `${CS}/burnt-ochre.webp`, focal: '50% 40%', alt: 'Rounded sofa in burnt ochre velvet with bolster cushions' },
      { id: 'oxblood', code: 'OXB', name: 'Oxblood', hex: '#5A2420', image: `${CS}/oxblood.webp`, focal: '50% 50%', alt: 'Rounded sofa in oxblood bouclé' },
    ],
    lifestyle: [
      { src: `${CS}/life-sectional.webp`, w: 1448, h: 847, caption: 'Your sofa should feel like a pause in a busy day.', alt: 'A cream modular sectional around low timber tables in warm evening light' },
      { src: `${CS}/life-pause.webp`, w: 1254, h: 752, caption: 'Sofas that belong to your home, not just your living room.', alt: 'A cream serpentine bouclé sofa in a sunlit room' },
      { src: `${CS}/life-modular.webp`, w: 1122, h: 1023, caption: 'You buy it for years of evenings, guests, and quiet mornings.', alt: 'A curved cream modular sofa around a round ottoman' },
      { src: `${CS}/life-red.webp`, w: 1427, h: 871, caption: 'Design for how you live.', alt: 'A rust-red modular sofa with a black side table on a woven rug' },
      { src: `${CS}/life-walnut.webp`, w: 1285, h: 894, caption: 'Comfort is a system, not a slogan.', alt: 'A cream bouclé sofa on a walnut base with patterned cushions' },
    ],
    contact: {
      lead: 'A well-made sofa begins with a conversation.',
      body: 'Message us with your space, your style, and how you like to sit.',
    },
  },
];

export const getProduct = (slug) => products.find((p) => p.slug === slug);
export const productsIn = (categorySlug) => products.filter((p) => p.category === categorySlug);
