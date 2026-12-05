-- ============================================================================
--  TIHOM Furniture — Cloudflare D1 schema (SQLite)
-- ============================================================================
--
--  Modelled on the vercel/commerce domain types (lib/shopify/types.ts):
--
--    commerce type                   → table(s) here
--    ─────────────────────────────── ─────────────────────────────────────────
--    Product { handle, title, … }    → products            (handle = slug)
--    ProductOption { name, values[] }→ product_options + product_option_values
--    ProductVariant { id, title,     → sku_registry
--      availableForSale, price,
--      selectedOptions[] }           → sku_option_values (join) / v_sku_variants
--    Money { amount, currencyCode }  → *_paise INTEGER + currency_code TEXT
--    Cart { lines: CartItem[], cost }→ orders.cart_snapshot (JSON, frozen at checkout)
--    CartItem { merchandise, qty }   → order_items
--
--  TIHOM additions for distributed manufacturing:
--    suppliers                 the Panvel contractors
--    materials                 fabric grades and wood finishes (+ price modifier)
--    sku_production_steps      which contractor does which stage of a SKU
--    sku_registry.supplier_id  the contractor accountable for the finished piece
--
--  Conventions
--    • Money is stored as INTEGER paise (₹1 = 100 paise). Never REAL: floats
--      cannot represent ₹1,86,500.00 exactly. Format to Money { amount: "186500.00",
--      currencyCode: "INR" } at the API edge, exactly like commerce does.
--    • Timestamps are ISO-8601 UTC TEXT (sortable, JSON-friendly).
--    • STRICT tables: SQLite rejects wrong types instead of silently coercing.
--    • D1 enforces foreign keys by default (no PRAGMA needed).
--    • SQLite does NOT auto-index foreign-key columns — every FK below has an
--      explicit index so joins and ON DELETE checks stay O(log n).
--    • Idempotent: CREATE … IF NOT EXISTS / INSERT OR IGNORE, so this file can be
--      re-run locally without errors or duplicate seed rows. For schema changes
--      after launch, move to `wrangler d1 migrations` (see db/README.md).
-- ============================================================================


-- ----------------------------------------------------------------------------
--  1. suppliers — manufacturing contractors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
  id                   INTEGER PRIMARY KEY,
  code                 TEXT    NOT NULL UNIQUE,            -- stable handle, e.g. PNV-WF-01
  name                 TEXT    NOT NULL,
  specialty            TEXT    NOT NULL CHECK (specialty IN (
                         'Wood Framing', 'Upholstery', 'Foam & Cushioning',
                         'Wood Finishing', 'Metalwork', 'Final Assembly')),
  contact_name         TEXT,
  phone                TEXT,
  email                TEXT,
  address_line         TEXT,
  locality             TEXT,                                -- e.g. 'B1D Road'
  city                 TEXT    NOT NULL DEFAULT 'Panvel',
  state                TEXT    NOT NULL DEFAULT 'Maharashtra',
  base_lead_time_days  INTEGER NOT NULL CHECK (base_lead_time_days >= 0),
  capacity_per_week    INTEGER CHECK (capacity_per_week > 0), -- pieces; NULL = unknown
  is_active            INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- "Give me every active upholsterer" — the routing lookup.
CREATE INDEX IF NOT EXISTS idx_suppliers_specialty_active
  ON suppliers (specialty) WHERE is_active = 1;


-- ----------------------------------------------------------------------------
--  2. products — base furniture models  (commerce: Product)
-- ----------------------------------------------------------------------------
--  Marketing copy and imagery live in Keystatic (src/content/products/*.mdoc).
--  The two are joined on `slug`. This table owns only what checkout needs.
CREATE TABLE IF NOT EXISTS products (
  id                    INTEGER PRIMARY KEY,
  slug                  TEXT    NOT NULL UNIQUE,           -- commerce `handle`; = Keystatic slug
  sku_prefix            TEXT    NOT NULL UNIQUE,           -- e.g. TH-CLS (matches src/data/products.js)
  title                 TEXT    NOT NULL,
  category              TEXT    NOT NULL CHECK (category IN ('sofas', 'lounge-chairs')),
  description           TEXT,
  base_price_paise      INTEGER NOT NULL CHECK (base_price_paise >= 0),
  currency_code         TEXT    NOT NULL DEFAULT 'INR' CHECK (length(currency_code) = 3),
  base_production_days  INTEGER NOT NULL DEFAULT 0 CHECK (base_production_days >= 0),
  status                TEXT    NOT NULL DEFAULT 'draft'
                          CHECK (status IN ('draft', 'active', 'archived')),
  created_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- Category listing pages: WHERE category = ? AND status = 'active'.
CREATE INDEX IF NOT EXISTS idx_products_category_status ON products (category, status);


-- ----------------------------------------------------------------------------
--  3. materials — fabric grades and wood finishes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS materials (
  id                    INTEGER PRIMARY KEY,
  code                  TEXT    NOT NULL UNIQUE,           -- SKU segment, e.g. PU, PB, WAL
  kind                  TEXT    NOT NULL CHECK (kind IN ('fabric', 'wood_finish')),
  name                  TEXT    NOT NULL,                  -- 'Premium Bouclé Fabric'
  grade                 TEXT,                              -- fabric grade 'A' | 'B' | 'C'; NULL for finishes
  price_modifier_paise  INTEGER NOT NULL DEFAULT 0,        -- added to the base price; may be negative
  extra_lead_days       INTEGER NOT NULL DEFAULT 0 CHECK (extra_lead_days >= 0), -- e.g. imported fabric
  default_supplier_id   INTEGER REFERENCES suppliers (id) ON DELETE SET NULL, -- who works this material
  is_active             INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (kind = 'fabric' OR grade IS NULL)                 -- finishes have no grade
) STRICT;

CREATE INDEX IF NOT EXISTS idx_materials_kind_active      ON materials (kind) WHERE is_active = 1;
CREATE INDEX IF NOT EXISTS idx_materials_default_supplier ON materials (default_supplier_id);


-- ----------------------------------------------------------------------------
--  4. product_options / product_option_values  (commerce: ProductOption)
-- ----------------------------------------------------------------------------
--  Exactly commerce's shape: a product has named options ("Size", "Fabric",
--  "Colour", "Leg Finish"), each with a list of values. Every value carries the
--  SKU segment it contributes plus its own price / lead-time delta. A value that
--  IS a material (a fabric or finish) points at `materials` and inherits that
--  material's modifier — so a fabric price change is made in one place.
CREATE TABLE IF NOT EXISTS product_options (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  name        TEXT    NOT NULL,                            -- 'Size' | 'Fabric' | 'Colour' | 'Leg Finish'
  position    INTEGER NOT NULL DEFAULT 0,                  -- also the order of segments in the SKU
  UNIQUE (product_id, name),
  UNIQUE (product_id, position)
) STRICT;

CREATE TABLE IF NOT EXISTS product_option_values (
  id                    INTEGER PRIMARY KEY,
  option_id             INTEGER NOT NULL REFERENCES product_options (id) ON DELETE CASCADE,
  value                 TEXT    NOT NULL,                  -- display: '3-Seater', 'Olive Green'
  code                  TEXT    NOT NULL,                  -- SKU segment: '3S', 'OLV'
  material_id           INTEGER REFERENCES materials (id) ON DELETE RESTRICT,
  price_modifier_paise  INTEGER NOT NULL DEFAULT 0,        -- for non-material values (e.g. size)
  extra_lead_days       INTEGER NOT NULL DEFAULT 0 CHECK (extra_lead_days >= 0),
  hex                   TEXT,                              -- colour swatch, optional
  position              INTEGER NOT NULL DEFAULT 0,
  UNIQUE (option_id, code),
  UNIQUE (option_id, value)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_product_options_product ON product_options (product_id);
CREATE INDEX IF NOT EXISTS idx_option_values_option    ON product_option_values (option_id);
CREATE INDEX IF NOT EXISTS idx_option_values_material  ON product_option_values (material_id);


-- ----------------------------------------------------------------------------
--  5. sku_registry — one row per sellable configuration (commerce: ProductVariant)
-- ----------------------------------------------------------------------------
--  SKU format: {sku_prefix}-{Fabric}-{Colour}-{Size}-{Leg Finish}
--      e.g.    TH-CLS-PU-OLV-3S-WAL
--  The first three segments are identical to what src/lib/product.js already
--  builds (`TH-CLS-PU-OLV`), so existing cart lines stay recognisable.
--
--  price_paise and total_production_days are MATERIALISED when the SKU is
--  registered (base + every selected value's modifier; critical path of the
--  production steps). Checkout reads them directly — one indexed lookup by
--  `sku`, no runtime arithmetic, and the price a customer saw is auditable.
--  Re-register (UPDATE) a SKU when a modifier changes.
CREATE TABLE IF NOT EXISTS sku_registry (
  id                     INTEGER PRIMARY KEY,
  sku                    TEXT    NOT NULL UNIQUE,
  product_id             INTEGER NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  title                  TEXT    NOT NULL,                 -- commerce variant title: 'Olive Green / 3-Seater / Walnut'
  option_signature       TEXT    NOT NULL,                 -- sorted option_value ids, e.g. '3,6,9,15'
  price_paise            INTEGER CHECK (price_paise >= 0), -- NULL → "price on request" (matches the site)
  currency_code          TEXT    NOT NULL DEFAULT 'INR' CHECK (length(currency_code) = 3),
  supplier_id            INTEGER NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT, -- accountable contractor
  total_production_days  INTEGER NOT NULL CHECK (total_production_days >= 0),
  available_for_sale     INTEGER NOT NULL DEFAULT 1 CHECK (available_for_sale IN (0, 1)),
  created_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  -- A product can never have two SKUs for the same combination of choices.
  UNIQUE (product_id, option_signature)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_sku_product   ON sku_registry (product_id) WHERE available_for_sale = 1;
CREATE INDEX IF NOT EXISTS idx_sku_supplier  ON sku_registry (supplier_id);

-- The selected options behind a SKU (commerce: ProductVariant.selectedOptions).
CREATE TABLE IF NOT EXISTS sku_option_values (
  sku_id           INTEGER NOT NULL REFERENCES sku_registry (id) ON DELETE CASCADE,
  option_value_id  INTEGER NOT NULL REFERENCES product_option_values (id) ON DELETE RESTRICT,
  PRIMARY KEY (sku_id, option_value_id)
) WITHOUT ROWID, STRICT;

-- Reverse lookup: "which SKUs use Oxblood?" (to re-price or retire them).
CREATE INDEX IF NOT EXISTS idx_sku_option_values_value ON sku_option_values (option_value_id);

-- Production routing: which contractor does which stage of a SKU.
-- Steps that share a `sequence` run in parallel; sequences run in order.
-- Lead time of a SKU = Σ over sequences of MAX(lead_days) — see v_sku_lead_time.
CREATE TABLE IF NOT EXISTS sku_production_steps (
  sku_id       INTEGER NOT NULL REFERENCES sku_registry (id) ON DELETE CASCADE,
  sequence     INTEGER NOT NULL CHECK (sequence >= 1),
  supplier_id  INTEGER NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
  stage        TEXT    NOT NULL,                           -- 'Frame', 'Leg finish', 'Foam', 'Upholstery', 'Assembly & QC'
  lead_days    INTEGER NOT NULL CHECK (lead_days >= 0),
  PRIMARY KEY (sku_id, sequence, supplier_id)
) WITHOUT ROWID, STRICT;

CREATE INDEX IF NOT EXISTS idx_production_steps_supplier ON sku_production_steps (supplier_id);


-- ----------------------------------------------------------------------------
--  6. orders / order_items
-- ----------------------------------------------------------------------------
--  The storefront cart lives in the browser (src/store/cartStore.js). At
--  checkout the server re-reads every line's SKU from sku_registry — never
--  trust a client-side price — and writes:
--    • orders.cart_snapshot: the full commerce-shaped Cart as JSON, frozen
--      forever (what the customer saw, even if SKUs are later re-priced).
--    • one order_items row per line, with the contractor assignment copied in,
--      so a later change to sku_registry.supplier_id never re-routes an order
--      already in production.
CREATE TABLE IF NOT EXISTS orders (
  id                     INTEGER PRIMARY KEY,
  order_number           TEXT    NOT NULL UNIQUE,          -- public reference, e.g. TH-2026-000123
  status                 TEXT    NOT NULL DEFAULT 'pending_payment' CHECK (status IN (
                           'pending_payment', 'paid', 'in_production', 'ready',
                           'dispatched', 'delivered', 'cancelled', 'refunded')),
  customer_name          TEXT    NOT NULL,
  customer_email         TEXT    NOT NULL COLLATE NOCASE,
  customer_phone         TEXT,
  shipping_address       TEXT    CHECK (shipping_address IS NULL OR json_valid(shipping_address)),
  subtotal_paise         INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  tax_paise              INTEGER NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),      -- GST
  shipping_paise         INTEGER NOT NULL DEFAULT 0 CHECK (shipping_paise >= 0),
  total_paise            INTEGER NOT NULL CHECK (total_paise >= 0),
  currency_code          TEXT    NOT NULL DEFAULT 'INR' CHECK (length(currency_code) = 3),
  -- Commerce Cart shape:
  -- { "id": "...", "totalQuantity": 1,
  --   "cost": { "subtotalAmount": {"amount":"186500.00","currencyCode":"INR"}, ... },
  --   "lines": [ { "quantity": 1, "cost": { "totalAmount": {...} },
  --                "merchandise": { "id": "TH-CLS-PU-OLV-3S-WAL", "title": "...",
  --                                 "selectedOptions": [ {"name":"Fabric","value":"..."} ],
  --                                 "product": { "handle": "cloud-sofa", "title": "Cloud Sofa" } } } ] }
  cart_snapshot          TEXT    NOT NULL CHECK (json_valid(cart_snapshot)),
  payment_provider       TEXT,                             -- 'razorpay' | 'stripe' | ...
  payment_reference      TEXT    UNIQUE,                   -- provider payment id; UNIQUE = idempotent webhooks
  estimated_ready_date   TEXT,                             -- placed_at + max(line production days)
  notes                  TEXT,
  placed_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (total_paise = subtotal_paise + tax_paise + shipping_paise)
) STRICT;

-- Admin dashboard: newest orders by status. Customer "my orders" lookup.
CREATE INDEX IF NOT EXISTS idx_orders_status_placed ON orders (status, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer      ON orders (customer_email, placed_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id                     INTEGER PRIMARY KEY,
  order_id               INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  sku_id                 INTEGER NOT NULL REFERENCES sku_registry (id) ON DELETE RESTRICT,
  -- Snapshots: what was sold, at what price, to be built by whom.
  sku                    TEXT    NOT NULL,
  title                  TEXT    NOT NULL,                 -- 'Cloud Sofa — Olive Green / 3-Seater / Walnut'
  selected_options       TEXT    NOT NULL CHECK (json_valid(selected_options)), -- [{"name":..,"value":..}]
  quantity               INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10), -- = MAX_QUANTITY in cartStore.js
  unit_price_paise       INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  line_total_paise       INTEGER GENERATED ALWAYS AS (quantity * unit_price_paise) STORED,
  supplier_id            INTEGER NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
  production_days        INTEGER NOT NULL CHECK (production_days >= 0),
  production_status      TEXT    NOT NULL DEFAULT 'queued' CHECK (production_status IN (
                           'queued', 'in_progress', 'qc', 'complete', 'cancelled')),
  created_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (order_id, sku)                                   -- one line per SKU, like the cart
) STRICT;

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_sku   ON order_items (sku_id);
-- Contractor work queue: "everything open at supplier X".
CREATE INDEX IF NOT EXISTS idx_order_items_supplier_queue
  ON order_items (supplier_id, production_status)
  WHERE production_status NOT IN ('complete', 'cancelled');


-- ----------------------------------------------------------------------------
--  7. updated_at triggers
-- ----------------------------------------------------------------------------
--  The WHEN guard skips the inner UPDATE if the caller already set updated_at,
--  so the trigger never fires on its own write.
CREATE TRIGGER IF NOT EXISTS trg_suppliers_updated AFTER UPDATE ON suppliers
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN UPDATE suppliers SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_products_updated AFTER UPDATE ON products
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN UPDATE products SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_sku_registry_updated AFTER UPDATE ON sku_registry
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN UPDATE sku_registry SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_orders_updated AFTER UPDATE ON orders
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;


-- ----------------------------------------------------------------------------
--  8. Read views
-- ----------------------------------------------------------------------------
--  v_sku_variants: one row per SKU in commerce ProductVariant shape, with
--  selectedOptions pre-built as JSON. The variant picker / cart API can return
--  this almost verbatim.
CREATE VIEW IF NOT EXISTS v_sku_variants AS
SELECT
  s.sku                                     AS id,
  s.sku,
  p.slug                                    AS product_handle,
  s.title,
  s.available_for_sale                      AS availableForSale,
  s.price_paise,
  s.currency_code,
  s.total_production_days,
  sup.code                                  AS supplier_code,
  (SELECT json_group_array(json_object('name', ov.name, 'value', ov.value))
     FROM (SELECT o.name AS name, v.value AS value
             FROM sku_option_values sov
             JOIN product_option_values v ON v.id = sov.option_value_id
             JOIN product_options       o ON o.id = v.option_id
            WHERE sov.sku_id = s.id
            ORDER BY o.position) AS ov
  )                                         AS selectedOptions
FROM sku_registry s
JOIN products  p   ON p.id   = s.product_id
JOIN suppliers sup ON sup.id = s.supplier_id;

--  v_sku_lead_time: critical-path lead time from the production steps.
--  Use it to (re)compute sku_registry.total_production_days, or to audit it:
--    SELECT * FROM v_sku_lead_time WHERE computed_days <> registered_days;
CREATE VIEW IF NOT EXISTS v_sku_lead_time AS
SELECT
  s.id                                      AS sku_id,
  s.sku,
  COALESCE(SUM(st.stage_days), 0)           AS computed_days,
  s.total_production_days                   AS registered_days
FROM sku_registry s
LEFT JOIN (
  SELECT sku_id, sequence, MAX(lead_days) AS stage_days
    FROM sku_production_steps
   GROUP BY sku_id, sequence
) st ON st.sku_id = s.id
GROUP BY s.id;

--  v_supplier_work_queue: open order lines per contractor, oldest first.
CREATE VIEW IF NOT EXISTS v_supplier_work_queue AS
SELECT
  sup.code                                  AS supplier_code,
  sup.name                                  AS supplier_name,
  o.order_number,
  oi.sku,
  oi.title,
  oi.quantity,
  oi.production_status,
  o.placed_at,
  date(o.placed_at, '+' || oi.production_days || ' days') AS due_date
FROM order_items oi
JOIN orders    o   ON o.id   = oi.order_id
JOIN suppliers sup ON sup.id = oi.supplier_id
WHERE oi.production_status NOT IN ('complete', 'cancelled')
  AND o.status NOT IN ('cancelled', 'refunded', 'pending_payment');


-- ============================================================================
--  SEED DATA (development) — dummy contractors, placeholder contact details
-- ============================================================================
--  Explicit ids keep the seed readable and make INSERT OR IGNORE idempotent.
--  Phone numbers use the reserved-looking 90000-0000x range and @example.com
--  addresses so nothing real is ever contacted from a dev database.

INSERT OR IGNORE INTO suppliers
  (id, code, name, specialty, contact_name, phone, email, address_line, locality, base_lead_time_days, capacity_per_week)
VALUES
  (1, 'PNV-WF-01', 'Shree Ganesh Timber Works',   'Wood Framing',      'Ramesh Patil',   '+91-90000-00001', 'frames@example.com',   'Gala 7, Shed Lane',        'B1D Road',          7, 6),
  (2, 'PNV-UP-01', 'Royal Upholstery Studio',     'Upholstery',        'Imran Shaikh',   '+91-90000-00002', 'upholstery@example.com','Unit 3, Gajanan Complex',  'B1D Road',          6, 8),
  (3, 'PNV-FC-01', 'Konkan Foam & Fibre',         'Foam & Cushioning', 'Sunil Mhatre',   '+91-90000-00003', 'foam@example.com',     'Plot 21',                  'B1D Road',          3, 20),
  (4, 'PNV-FN-01', 'Sahyadri Polish & Finishing', 'Wood Finishing',    'Prakash Kadam',  '+91-90000-00004', 'finish@example.com',   'Gala 12, Krishna Estate',  'B1D Road',          4, 10),
  (5, 'PNV-AS-01', 'Panvel Craft Assembly',       'Final Assembly',    'Vikram Gharat',  '+91-90000-00005', 'assembly@example.com', 'Shed 4, Old Industrial Rd','Panvel MIDC',       3, 12);

INSERT OR IGNORE INTO materials
  (id, code, kind, name, grade, price_modifier_paise, extra_lead_days, default_supplier_id)
VALUES
  -- Fabrics (worked by the upholsterer)
  (1, 'PU',  'fabric',      'Premium Upholstery Fabric', 'B',        0, 0, 2),
  (2, 'PB',  'fabric',      'Premium Bouclé Fabric',     'A',  1800000, 2, 2),  -- +₹18,000
  (3, 'VLV', 'fabric',      'Italian Velvet',            'A',  2400000, 5, 2),  -- +₹24,000, imported
  -- Wood finishes (worked by the polisher)
  (4, 'NAT', 'wood_finish', 'Natural Teak Oil',          NULL,       0, 0, 4),
  (5, 'WAL', 'wood_finish', 'Walnut Stain',              NULL,  650000, 1, 4),  -- +₹6,500
  (6, 'EBN', 'wood_finish', 'Ebonised Black',            NULL,  900000, 2, 4);  -- +₹9,000

-- One base product: the Cloud Sofa from src/data/products.js.
-- Base price is a placeholder (the live site currently shows "Price on request").
INSERT OR IGNORE INTO products
  (id, slug, sku_prefix, title, category, description, base_price_paise, base_production_days, status)
VALUES
  (1, 'cloud-sofa', 'TH-CLS', 'Cloud Sofa', 'sofas',
   'Rounded, generously proportioned sofa on tapered timber legs. Measured curves, balanced comfort.',
   14500000, 18, 'active');                                                   -- ₹1,45,000

-- Options, in SKU-segment order: Fabric → Colour → Size → Leg Finish.
INSERT OR IGNORE INTO product_options (id, product_id, name, position) VALUES
  (1, 1, 'Fabric',     1),
  (2, 1, 'Colour',     2),
  (3, 1, 'Size',       3),
  (4, 1, 'Leg Finish', 4);

INSERT OR IGNORE INTO product_option_values
  (id, option_id, value, code, material_id, price_modifier_paise, extra_lead_days, hex, position)
VALUES
  -- Fabric (price comes from materials)
  ( 1, 1, 'Premium Upholstery Fabric', 'PU',  1, 0, 0, NULL,      1),
  ( 2, 1, 'Premium Bouclé Fabric',     'PB',  2, 0, 0, NULL,      2),
  ( 3, 1, 'Italian Velvet',            'VLV', 3, 0, 0, NULL,      3),
  -- Colour (swatch codes match src/data/products.js)
  ( 4, 2, 'Cream',                     'CRM', NULL, 0, 0, '#E9E2D3', 1),
  ( 5, 2, 'Olive Green',               'OLV', NULL, 0, 0, '#5C6B3A', 2),
  ( 6, 2, 'Burnt Ochre',               'OCH', NULL, 0, 0, '#B0661F', 3),
  ( 7, 2, 'Oxblood',                   'OXB', NULL, 0, 0, '#5A2420', 4),
  -- Size (price delta lives on the value itself)
  ( 8, 3, '2-Seater',                  '2S',  NULL,       0, 0, NULL, 1),
  ( 9, 3, '3-Seater',                  '3S',  NULL, 3500000, 2, NULL, 2),  -- +₹35,000, +2 days
  (10, 3, 'L-Sectional',               'LS',  NULL, 9500000, 5, NULL, 3),  -- +₹95,000, +5 days
  -- Leg finish (price comes from materials)
  (11, 4, 'Natural Teak Oil',          'NAT', 4, 0, 0, NULL, 1),
  (12, 4, 'Walnut Stain',              'WAL', 5, 0, 0, NULL, 2),
  (13, 4, 'Ebonised Black',            'EBN', 6, 0, 0, NULL, 3);

-- One registered SKU: Cloud Sofa, Premium Upholstery, Olive Green, 3-Seater, Walnut legs.
--   price = 1,45,000 (base) + 0 (PU) + 0 (OLV) + 35,000 (3S) + 6,500 (WAL) = ₹1,86,500
--   lead  = frame 9 → max(finish 5, foam 3) → upholstery 6 → assembly 3 = 23 days
INSERT OR IGNORE INTO sku_registry
  (id, sku, product_id, title, option_signature, price_paise, supplier_id, total_production_days)
VALUES
  (1, 'TH-CLS-PU-OLV-3S-WAL', 1, 'Premium Upholstery Fabric / Olive Green / 3-Seater / Walnut Stain',
   '1,5,9,12', 18650000, 5, 23);

INSERT OR IGNORE INTO sku_option_values (sku_id, option_value_id) VALUES
  (1, 1), (1, 5), (1, 9), (1, 12);

INSERT OR IGNORE INTO sku_production_steps (sku_id, sequence, supplier_id, stage, lead_days) VALUES
  (1, 1, 1, 'Frame (3-Seater)',       9),   -- 7 base + 2 for 3-Seater
  (1, 2, 4, 'Leg finish (Walnut)',    5),   -- 4 base + 1 for Walnut     ┐ run in
  (1, 2, 3, 'Foam & cushions',        3),   --                           ┘ parallel
  (1, 3, 2, 'Upholstery (PU, Olive)', 6),
  (1, 4, 5, 'Assembly & QC',          3);
