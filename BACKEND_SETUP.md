# TIHOM backend: D1 data layer and Keystatic CMS

Files:

| File | Purpose |
| --- | --- |
| `db/schema.sql` | D1 schema, indexes, views and seed data |
| `wrangler.jsonc` | Worker entry, static assets, `DB` binding |
| `keystatic.config.ts` | Products collection and Global Settings singleton |
| `astro.config.mjs` | Adds React, Markdoc, Keystatic and the Cloudflare adapter |
| `public/.assetsignore` | Keeps the Worker bundle out of the public assets |
| `.env.example` | Keystatic variables (copy to `.env`, never commit it) |

## 1. Install

```powershell
npm install @keystatic/core@^0.6 @keystatic/astro@^6 @astrojs/markdoc@^0.15 @astrojs/cloudflare@^12
npm install -D wrangler@^4
```

The versions are pinned because the latest `@astrojs/cloudflare` (14.x) and `@astrojs/markdoc` (2.x) require Astro 7. This project uses Astro 5.18.

## 2. D1 database

### Local (no Cloudflare account needed)

```powershell
npx wrangler d1 execute tihom-db --local --file=./db/schema.sql
```

You can run this again safely. It only adds what's missing (`IF NOT EXISTS` / `INSERT OR IGNORE`). The data is stored in `.wrangler/state/`.

To check the seed data:

```powershell
npx wrangler d1 execute tihom-db --local --command "SELECT * FROM v_sku_variants"
```

### Remote (production)

```powershell
npx wrangler login
npx wrangler d1 create tihom-db
```

Copy the `database_id` that `create` prints into `wrangler.jsonc`, replacing the zero placeholder. Then run:

```powershell
npx wrangler d1 execute tihom-db --remote --file=./db/schema.sql
```

After launch, make schema changes as numbered migrations: `npx wrangler d1 migrations create tihom-db <name>`, which writes to `db/migrations/`. Don't edit `schema.sql` and re-run it on a database that already has data.

### How a configured sofa becomes a contractor job

1. The customer picks options. Each value has a SKU code: `TH-CLS` + `PU` + `OLV` + `3S` + `WAL` gives `TH-CLS-PU-OLV-3S-WAL`.
2. `sku_registry` looks up that SKU and returns the final price, the accountable `supplier_id` and `total_production_days`. These values are stored when the SKU is registered.
3. `sku_production_steps` lists every contractor stage (frame, then finish and foam in parallel, then upholstery, then assembly). `v_sku_lead_time` checks that the stored lead time matches these steps.
4. At checkout the server reads the SKU again from D1 and ignores any price sent by the browser. It then writes `orders` (with the cart as frozen `cart_snapshot` JSON) and `order_items`. Each order item gets its own copy of `supplier_id`, so changing a SKU's contractor later never re-routes an order that's already in production.
5. `v_supplier_work_queue` lists each contractor's open jobs with due dates.

In code, the binding is available as `Astro.locals.runtime.env.DB` (and in `astro dev` too, through `platformProxy`).

## 3. Keystatic

* `npm run dev` uses **local** storage: open `http://localhost:4321/keystatic` and edits are written directly to `src/content/`.
* Production builds use **GitHub** storage: each save is a commit to `adityatrivedi2001/tihom-furniture`, and Cloudflare's Git integration rebuilds the site.

Product entries are saved as `src/content/products/<slug>.mdoc`, with images in `src/assets/products/`. Global settings are saved in `src/content/settings/global.json`. The CMS `slug` must match `products.slug` in D1.

## 4. GitHub App for the live `/keystatic` route

GitHub mode signs editors in through a GitHub App owned by your account. GitHub checks the repo permissions, so only people with write access to the repo can edit.

### 4a. Create the app (once, on your machine)

```powershell
Copy-Item .env.example .env
```

In `.env`, keep only the line `PUBLIC_KEYSTATIC_STORAGE=github` and leave the rest empty. Then run:

```powershell
npm run dev
```

1. Open `http://127.0.0.1:4321/keystatic`. Keystatic shows **"Create GitHub App"**.
2. Enter an app name, e.g. `tihom-keystatic`, and click Create. GitHub opens, so confirm there.
3. Keystatic writes `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET` and `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` into `.env`.
4. When asked, install the app on **only** the `tihom-furniture` repository.

### 4b. Add the production callback URL

On GitHub, go to **Settings → Developer settings → GitHub Apps → tihom-keystatic → General**:

* **Homepage URL:** `https://<your-live-domain>`
* **Callback URLs:** keep the localhost one and add `https://<your-live-domain>/api/keystatic/github/oauth/callback`

Add one callback URL for each domain you sign in from (the `*.workers.dev` / `*.pages.dev` URL, and later your custom domain). If a URL is missing, sign-in fails with "redirect_uri is not associated with this application".

### 4c. Give Cloudflare the credentials

Keystatic reads the three secrets **at runtime** (`getSecret()` from `astro:env/server`), but the app slug is fixed **at build time** (`import.meta.env`). They go in two different places.

**Runtime secrets.** Either run:

```powershell
npx wrangler secret put KEYSTATIC_GITHUB_CLIENT_ID
```
```powershell
npx wrangler secret put KEYSTATIC_GITHUB_CLIENT_SECRET
```
```powershell
npx wrangler secret put KEYSTATIC_SECRET
```

or add them in the dashboard under **Workers & Pages → tihom-furniture → Settings → Variables and Secrets** with type *Secret*.

**Build variable.** Under **Settings → Build → Variables and secrets**, add `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` = the slug from `.env`.

Redeploy, then open `https://<your-live-domain>/keystatic` and click **Log in with GitHub**.

### 4d. Security notes

* `.env` and `.dev.vars` are git-ignored. Never commit them. If the client secret leaks, regenerate it in the GitHub App settings.
* Access is controlled by GitHub repo permissions: an editor needs write access to the repo. To restrict access further, put `/keystatic*` and `/api/keystatic*` behind **Cloudflare Access** (Zero Trust → Access → Applications).
* `KEYSTATIC_SECRET` signs the session cookie. If you rotate it, everyone is signed out.

## 5. About "Pages"

`wrangler.jsonc` deploys this site as a **Worker with static assets** (the current Cloudflare default), not a classic Pages project. The live URL is therefore `*.workers.dev` or your custom domain. Everything above, including callback URLs and secrets, works the same way. Just use the domain the site is actually served from.
