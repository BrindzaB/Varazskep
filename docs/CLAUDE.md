# CLAUDE.md — Varázskép Webshop

Hungarian custom-printed clothing and mugs webshop. Customers design products via a Fabric.js canvas, then check out as guests.

**Companion documents — read these for detail:**
- `docs/ARCHITECTURE.md` — project structure, schema, architectural decisions, designer system, Malfini API facts
- `public/swagger.json` — full Malfini REST API v4 OpenAPI spec (use this; docs site requires JS rendering)

---

## Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 14 (App Router) | TypeScript strict mode |
| Database | PostgreSQL via Supabase | Prisma ORM; migrations only |
| Designer | Fabric.js v7 | Client-side canvas; serializes types as `"Image"` / `"IText"` (capital I) |
| Storage | Supabase Storage | `clipart` bucket (permanent) · `designs` bucket (45-day expiry) · `order-files` bucket (private) |
| Malfini data | Postgres copy | `MalfiniProduct` / `MalfiniSku`, refreshed by a daily sync (no Redis) |
| Payments | Stripe | Checkout + Webhooks |
| Email | Resend + React Email | Hungarian templates |
| Hosting | Vercel | main branch; region fra1; daily Malfini sync cron at 03:00 UTC |
| Styling | Tailwind CSS | No inline styles except dynamic runtime values (hex color, fontFamily) |
| Brand colors | `tailwind.config.ts` | `brand-blue: #0fa0e4` · `brand-violet: #e5197f` · `charcoal: #4d4a48` (text) |

---

## Hard Constraints

- Guest-only checkout — no user accounts
- Webshop orders created **only** in `stripe/webhook` handler, never before. The one
  exception is the unpaid order form (megrendelő lap, `POST /api/order-form`), which creates
  `channel: ORDER_FORM` orders with no price — see ARCHITECTURE.md § Order form
- All customer-facing text in **Hungarian**
- No `any` type — TypeScript strict throughout
- No inline `style={{}}` — Tailwind only (exceptions: hex backgroundColor, fontFamily from data)
- All DB access via `lib/services/` — components never call Prisma directly
- Schema changes via `npx prisma migrate dev --name <name>` only — no raw SQL

---

## Product Sources

- **Clothing and bags** (t-shirts, sweatshirts, polo shirts; gym bag 912, tote bag 921) — Malfini REST API, copied into Postgres by the daily sync (lib/malfini/sync.ts)
- **Other** (mugs, etc.) — local Prisma `Product` + `Variant` tables
- **Photo products** (canvas print `canvas_print`, puzzle `puzzle`) — local products whose
  size (variant) and orientation (design) give the print area; printing in the price, some
  sizes order-form only — see ARCHITECTURE.md § Photo products

---

## Key File Locations

| File | Purpose |
|---|---|
| `lib/malfini/client.ts` | Malfini HTTP calls only (sync + live stock + recommended prices) |
| `lib/malfini/catalog.ts` | DB reads: `getProduct()`, `getStorefrontCards()`, `getMalfiniCostMap()`, `getAvailabilities()` |
| `lib/malfini/sync.ts` | `syncMalfiniCatalog()` — Malfini → `MalfiniProduct` / `MalfiniSku` |
| `lib/pricing/resolve.ts` | **Every product price resolves here** — see ARCHITECTURE.md § Pricing |
| `lib/pricing/settings.ts` | Admin-editable árrés / VAT / price endings / print fees (`PricingSetting` table) |
| `lib/pricing/printFee.ts` | Per-object print fee, 10×10 / A4 / A3 tiers + A3 cap — shared by the designer and the checkout |
| `lib/pricing/overrides.ts` | Manual per-SKU Malfini prices (`PriceOverride`) — wins over the árrés rule |
| `lib/malfini/categoryConfig.ts` | What Malfini sells: storefront category + designer print area per product (`getProductDesignConfig`) |
| `lib/malfini/types.ts` | TypeScript interfaces for Malfini API responses |
| `lib/services/design.ts` | Design serialization + SVG building (`buildDesignSvg`) |
| `lib/services/productionSvg.ts` | Production SVG: real size in mm, original uploads (webhook export + admin preview) |
| `lib/services/order.ts` | Order business logic |
| `lib/cart/cartStore.ts` | Zustand cart (`source: "local" \| "malfini"`) |
| `lib/kvikk/pricing.ts` | Shipping fee: Kvikk net cost + VAT, rounded UP to a permitted ending |
| `lib/kvikk/` | Kvikk Shipping API: `client.ts`, `pricing.ts`, `account.ts`, `deliveryOptions.ts`, `deliveryPointMap.ts`, `types.ts` |
| `lib/services/shipping.ts` | Parcel weight resolver + create-shipment + delivery-note (admin) |
| `lib/shipping/display.ts` | `describeShipping()` — courier/point label for an order (Kvikk + legacy fallback) |
| `lib/shipping/config.ts` | `SHIPPING_LABELS` — legacy labels for pre-Kvikk orders only |
| `components/shop/KvikkMapWidget.tsx` | Kvikk Map widget embed (pickup-point selection); Maps key is domain-bound |
| `app/api/kvikk/webhook/route.ts` | Kvikk status webhook (HMAC-verified) → advances order status |
| `components/designer/DesignerLayout.tsx` | Designer state, toolbar, canvas, panels (both product modes) |
| `components/designer/DesignerCanvas.tsx` | Fabric.js canvas ref: `addClipart`, `addImage`, `addText`, `getCanvasJson` |
| `app/(shop)/designer/page.tsx` | Routes `?code` → Malfini, `?slug` → local, no params → product picker |
| `app/api/designs/upload-url/route.ts` | Signed upload URLs for a customer image (print file + display copy, `designs` bucket `uploads/`); the browser uploads directly — see `lib/designer/uploadRules.ts` |
| `app/api/cron/malfini-sync/route.ts` | Daily Malfini sync (Vercel cron); the admin button calls `/api/admin/malfini-sync` |
| `prisma/schema.prisma` | Database schema |
| `public/Fekvo-logo.svg` | Brand logo — used in Header and Footer |
| `public/images/hero-bg.jpg` | Homepage hero background photo (add file here) |
| `lib/designer/templates.ts` | Print template model + `templateGeometry()` — shared by designer and checkout |
| `lib/designer/mockupConfig.ts` | Print templates for local products (by `mockupType`) |
| `lib/designer/photoTemplates.ts` | Photo products: sizes, channels, `photoTemplate(type, size, orientation)` |
| `lib/designer/colorUtils.ts` | SVG color replacement for local mockups |
| `lib/consent/consentStore.ts` | Cookie consent (Zustand, localStorage `varazskep-consent`) — gates every tracker |
| `lib/analytics/track.ts` | **Every analytics event goes through here** (GA4 + Meta Pixel, consent-checked) |
| `components/ui/CookieConsent.tsx` | Cookie banner + "Sütibeállítások" panel, mounted in the shop layout |

---

## Language Standard

| Context | Language |
|---|---|
| Customer-facing UI, error messages, emails | Hungarian |
| Admin panel UI | Hungarian |
| Code, comments, commit messages, this file | English |

---

## Development Rules

- **Folders**: designer components → `components/designer/`, shop → `components/shop/`, shared → `components/ui/`; one component per file
- **Testing**: Vitest required only for `stripe/webhook`, `lib/services/order.ts`, `lib/services/design.ts`
- **Migrations**: always `npx prisma migrate dev --name <descriptive-name>`
- **Fabric v7**: types serialize as `"Image"` / `"IText"` — normalize with `.toLowerCase()` before comparing

---

## GDPR Essentials

- No tracking script (GA4, Meta Pixel) loads or fires before consent; new trackers go through
  the consent store and `lib/analytics/track.ts`, never a raw `<Script>`

- Orders + customer PII: 8-year retention (Hungarian tax law)
- `Design.canvasJson`: nulled after 45 days; `designs` bucket (SVGs + customer uploads): 45-day lifecycle
- Admin GDPR erasure: nulls PII fields on demand, order row is kept

---

## Environment Variables

```
DATABASE_URL
STRIPE_SECRET_KEY  STRIPE_WEBHOOK_SECRET  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY  NEXT_PUBLIC_SUPABASE_URL
SUPABASE_STORAGE_BUCKET_CLIPART  SUPABASE_STORAGE_BUCKET_DESIGNS
RESEND_API_KEY  JWT_SECRET  NEXT_PUBLIC_APP_URL  CRON_SECRET
MALFINI_API_URL  MALFINI_USERNAME  MALFINI_PASSWORD
KVIKK_API_KEY  NEXT_PUBLIC_KVIKK_MAP_API_KEY  KVIKK_WEBHOOK_SECRET  KVIKK_LIVE
NEXT_PUBLIC_GA_MEASUREMENT_ID  NEXT_PUBLIC_META_PIXEL_ID
```

`NEXT_PUBLIC_GA_MEASUREMENT_ID` (`G-…`) and `NEXT_PUBLIC_META_PIXEL_ID` (digits) are optional:
when one is missing or malformed, that tracker and its events do nothing (local dev). Both
load only after the visitor's consent — see ARCHITECTURE.md § Analytics and cookie consent.

`KVIKK_LIVE` must be `"true"` in production to allow real shipment/delivery-note creation;
leave it unset in dev so the admin actions don't create real Kvikk shipments. The Kvikk Maps
key (`NEXT_PUBLIC_KVIKK_MAP_API_KEY`) is bound to the production domain, so the map widget only
works on the deployed site (localhost shows the text fallback).
