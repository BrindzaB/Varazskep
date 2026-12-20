# ARCHITECTURE.md — Varázskép Technical Reference

Full technical reference. Read alongside `CLAUDE.md` (session rules). `prisma/schema.prisma`
is the source of truth for the data model; this document explains how the pieces fit.

---

## Overview

One Next.js 14 App Router application on Vercel (`fra1`), backed by Supabase (Postgres +
Storage). Customers browse the shop, design a product on a Fabric.js canvas, and pay as
guests through Stripe. The shop fulfils orders by hand and ships them through Kvikk.

```
Malfini API ──daily sync──▶ Postgres (Supabase) ◀── Prisma ── lib/services, lib/malfini, lib/pricing
                                                              │
Browser ── storefront (ISR) / designer / cart ── API routes ──┤── Stripe (checkout + webhook)
                                                              ├── Kvikk (shipping quote, shipments, webhook)
                                                              ├── Supabase Storage (clipart, products, designs, order-files)
                                                              └── Resend (emails)
```

---

## Project Structure

```
varazskep/
├── app/
│   ├── (shop)/                          # customer-facing pages (Header + Footer layout)
│   │   ├── page.tsx                     # Home page
│   │   ├── [landing]/                   # Admin-editable SEO category pages (/egyedi-polo, …)
│   │   ├── products/
│   │   │   ├── (list)/                  # Termékek page (categories, search, popular row)
│   │   │   ├── [slug]/                  # Local product detail (mugs, pillow)
│   │   │   └── malfini/[code]/          # Malfini product detail (clothing, bags)
│   │   ├── designer/                    # Designer (Fabric.js)
│   │   ├── cart/  checkout/  order/[id]/ # Cart, checkout form, order confirmation
│   │   ├── megrendelo-lap/              # Order form (unpaid bulk request)
│   │   └── contact/
│   ├── admin/                           # Admin panel (JWT cookie, see § Admin Panel)
│   ├── api/
│   │   ├── stripe/checkout · stripe/webhook
│   │   ├── designs (POST: Design + preview PNG) · designs/upload-url (signed URLs for a customer image)
│   │   ├── clipart (GET, force-dynamic)
│   │   ├── shipping/quote · kvikk/webhook
│   │   ├── order-form · order-form/upload-url
│   │   ├── image-proxy                  # same-origin proxy for Malfini photos (designer)
│   │   ├── cron/malfini-sync            # Vercel cron, daily 03:00 UTC
│   │   └── admin/…                      # admin-authenticated routes
│   ├── sitemap.ts · robots.ts · opengraph-image.png
│   └── layout.tsx · globals.css
├── components/
│   ├── designer/                        # DesignerLayout, DesignerCanvas, DesignerWorkbench,
│   │                                    # ClipartPicker, TextToolbar, ProductPickerPanel
│   ├── shop/                            # product cards/grid, detail pages, cart, CheckoutForm,
│   │                                    # KvikkMapWidget, OrderForm, ProductsPageClient
│   ├── home/                            # home-page widgets (MorePrintsScroller, RotatingWord)
│   ├── admin/                           # admin forms and editors
│   ├── analytics/                       # GoogleAnalytics, MetaPixel, AnalyticsScripts, PurchaseTracker
│   ├── seo/JsonLd.tsx
│   └── ui/                              # Header, Footer, HideOnDesigner, PageSpinner,
│                                        # CookieConsent, CookieBanner, CookieSettingsDialog/Link
├── lib/
│   ├── db.ts                            # Prisma singleton (generated client: lib/generated/prisma)
│   ├── supabase.ts                      # Supabase admin client + bucket constants
│   ├── services/                        # DB access for pages and routes
│   ├── malfini/                         # API client, auth, sync, catalogue reads, category config
│   ├── pricing/                         # every product price + print fee (see § Pricing)
│   ├── kvikk/                           # Kvikk API client, pricing, account, delivery options, weight
│   ├── shipping/                        # describeShipping(), legacy labels
│   ├── checkout/                        # billing validation, Stripe cart metadata codec
│   ├── orders/                          # order lines (legacy + new), invoice lines, status labels
│   ├── orderForm/                       # order form types + validation
│   ├── designer/                        # print templates, local mockup config, colour utils
│   ├── shop/                            # Termékek list logic, gender filter, icons, store info
│   ├── cart/cartStore.ts                # Zustand cart
│   ├── consent/consentStore.ts          # cookie consent (Zustand)
│   ├── analytics/                       # GA4 + Meta Pixel: config, loaders, track.ts helper
│   ├── auth/jwt.ts                      # admin JWT helpers
│   ├── seo.ts · landingPages.ts         # JSON-LD builders · landing page validation/parsing
│   ├── revalidateStorefront.ts · landingPagesRevalidate.ts
│   ├── rateLimit.ts                     # Postgres fixed-window rate limit
│   └── utils/                           # formatHuf, colours, Hungarian phone
├── emails/                              # React Email templates (Hungarian)
├── prisma/schema.prisma · prisma/migrations/
├── scripts/                             # clipart upload, landing page seed
├── __tests__/                           # Vitest
└── public/
    ├── mug-flat-template.svg · pillow-mockup.png · mugs/   # local product mockups/photos
    ├── images/                          # home + landing photos
    └── swagger.json                     # Malfini REST API v4 OpenAPI spec
```

---

## Data Model

Prices are HUF integers. JSON columns are JSONB — never stringify manually.

| Group | Models | Notes |
|---|---|---|
| Local products | `Product`, `Variant` | `Product.category` = storefront tab; `mockupType` = designer template (null = not designable). `Variant.imageUrl` = per-colour photo, `Product.galleryImages` = extra product-page photos (thumbnail strip after the main photo, admin "Galéria képek"), `weightGrams` = parcel weight |
| Malfini copy | `MalfiniProduct`, `MalfiniSku`, `ShownMalfiniProduct`, `MalfiniSyncRun` | See § Malfini catalogue copy |
| Designs | `Design`, `Clipart` | `Design.canvasJson` + `svgUrl` (print export) + `previewUrl` (PNG snapshot); `Clipart.darkSvgUrl` = optional dark-background variant |
| Orders | `Order`, `OrderItem`, `OrderAttachment` | See below |
| Pricing | `PricingSetting`, `PriceOverride` | See § Pricing |
| Shop curation | `PopularProduct`, `CategoryIcon`, `LandingPage`, `ShopSetting` | Admin-edited lists and settings |
| Infra | `RateLimitWindow` | `lib/rateLimit.ts` |

**Order.** `channel` is `WEBSHOP` (paid through Stripe) or `ORDER_FORM` (unpaid request).
Each cart line is an `OrderItem` with its quantity, the gross unit price and per-piece print
fee actually charged, and an optional `designId`. The order also carries customer info,
`shippingAddress`, billing (`billingType` PRIVATE/COMPANY, name, tax number, address), the
total, and the Kvikk shipping fields (`shippingCourier`, `deliveryType`, `deliveryPointType`,
`deliveryPointId`, `parcelWeightGrams`, `customerPhone`, tracking numbers, `kvikkShipmentId`,
`deliveryNoteId`).

Legacy fields, read-only and set only on old orders: the single-item fields on `Order`
(`variantId`, `productSizeCode`, `productCode`, `productName`, `colorName`, `sizeName`,
`designId`) from before `OrderItem`, and `shippingMethod` / `pickupPointId` from before Kvikk.
`lib/orders/lines.ts` presents both line shapes as line items; `lib/shipping/display.ts`
describes both shipping shapes.

`ORDER_FORM` orders leave `stripeSessionId`, `shippingAddress`, billing, `totalAmount` and
the line prices null, and carry `customerNote` + attachments.

**OrderStatus:** `REQUESTED` (order form received) · `PENDING` · `PAID` · `IN_PRODUCTION` ·
`SHIPPED` · `COMPLETE` · `RETURNED` · `CANCELLED`.

**Settings tables.** `PricingSetting` and `ShopSetting` are key/value; missing rows fall back
to code defaults (`PRICING_DEFAULTS`, `SHOP_SETTINGS_DEFAULTS`), so an empty table is valid.
`ShopSetting.notification_email` is where the shop is notified about every new order.

Deleting an `Order` row does **not** cascade to `Design` or Storage — the FK is on the order side.

---

## Supabase Storage Layout

| Bucket | Path | Written by | Expiry |
|--------|------|-----------|--------|
| `clipart` | SVG + optional dark variant | Admin clipart upload | Permanent |
| `products` | product / per-colour photos | Admin product upload | Permanent |
| `designs` | `{designId}.svg` | Stripe webhook (SVG export) | 45 days |
| `designs` | `{designId}-preview.png` | `POST /api/designs` (canvas snapshot) | 45 days |
| `designs` | `uploads/{uuid}.{ext}` + `uploads/{uuid}-display.{ext}` | browser, via `POST /api/designs/upload-url` | 45 days |
| `order-files` (private) | `{yyyy-mm}/{uuid}.{ext}` | Browser, via signed upload URL from `POST /api/order-form/upload-url` | None set |

Bucket names come from env vars with these defaults (`lib/supabase.ts`).

---

## Rendering and Caching

There is no Redis: Upstash was dropped when the Malfini catalogue moved into Postgres.

- **Storefront pages** (home, Termékek, product pages, landing pages, sitemap) are ISR,
  rebuilt on demand. `revalidateStorefront()` runs after the Malfini sync and after any admin
  change they show (prices, overrides, local products, visibility, popular list);
  `revalidateLandingPages()` does the same for landing page edits.
- **Next data cache** holds external calls that change rarely: Kvikk `account-details` (1 h),
  Malfini live stock and recommended prices (5 min). A failed call is not cached.
- **Per-request dedup:** catalogue reads in `lib/malfini/catalog.ts` are wrapped in React `cache()`.
- `GET /api/clipart` is `force-dynamic` — a cached route handler once served a stale clipart
  list for weeks.
- **Rate limiting** (order form) uses the `RateLimitWindow` table: one atomic upsert per call.

---

## Malfini catalogue copy

The webshop never calls the Malfini catalogue or price endpoints on a customer request.
A sync copies them into our own Postgres tables, and every page reads from there:

```
Malfini API ──(daily cron + admin button)──▶ MalfiniProduct / MalfiniSku ──▶ pages (ISR)
```

- `lib/malfini/sync.ts` `syncMalfiniCatalog()`: discovers the product codes from the stock
  and price lists, fetches the products 20 codes per call (4 in parallel), stores every
  product (`data` = full record, `card` = the slice a product card needs, `lib/malfini/card.ts`)
  and every SKU (lowest-tier net cost, summed stock). Products Malfini drops are deleted only
  after a complete run. Measured 2026-12-08: ~30 s for 391 products; the unfiltered
  `/api/v4/product` call took 72 s and returns 504 under load, hence the batches.
- Runs: Vercel cron `/api/cron/malfini-sync` daily at 03:00 UTC (Hobby: once a day, ±59 min),
  and Admin → Kínálat → Malfini katalógus → "Szinkronizálás most" (`/api/admin/malfini-sync`).
  Each run is logged in `MalfiniSyncRun`.
- `lib/malfini/catalog.ts`: the reads. Listings read only the `card` column (~330 KB for all
  sold products vs ~6.7 MB of full records): this keeps Supabase egress low.
- Stock is the exception: product pages and the designer ask Malfini live for one product
  (cached 5 min) and fall back to the synced `stockQty` if Malfini does not answer.
- Functions run in `fra1` (vercel.json `regions`), next to the Supabase database (eu-central-1).
- Visibility: the admin switches each sold product on or off (Admin → Malfini katalógus,
  `ShownMalfiniProduct`; no row = hidden, so new Malfini products start hidden). A hidden
  product is not listed, its page is a 404, the designer redirects away, checkout rejects
  it, and hiding also removes it from the popular list. Customer
  pages use `getShownProduct` / `getStorefrontCards`; `getProduct` (any product) is for
  the admin, pricing and shipping.

---

## Architectural Decisions

**Orders only via Stripe webhook:** Checkout can be abandoned or fraudulent. The webhook fires only after successful payment — single source of truth. This holds for every *paid* order; the order form is a separate, unpaid channel.

**Guest checkout:** Small local business; registration kills conversion. Email order tracking is sufficient.

**Single Next.js app:** No separate backend needed at this scale.

**Design record before payment:** Canvas JSON exceeds Stripe metadata limits (500 chars/value). A `Design` row is created when the customer clicks "Kosárba" — only the `Design`, never the `Order`. The `designId` travels through Stripe metadata and is linked to its `OrderItem` by the webhook.

**Clipart catalog via database:** Admin manages clipart through the admin panel. SVG files live in the Supabase `clipart` bucket (permanent). The `Clipart` table stores metadata + public URLs.

**Malfini catalogue in Postgres:** the live catalogue call is too slow and unreliable to serve pages from — see § Malfini catalogue copy.

---

## Order Flows

### Webshop (paid)

1. **Designer → cart:** "Kosárba" posts the canvas JSON and a PNG snapshot of the canvas to
   `POST /api/designs`, which creates the `Design` and stores the preview. The Zustand cart
   (`lib/cart/cartStore.ts`, `source: "local" | "malfini"`) keeps the line with its `designId`.
2. **Checkout** (`CheckoutForm`): contact + phone (validated as Hungarian), billing data
   (private person, or company with tax number — `lib/checkout/billing.ts`), shipping choice
   (§ Shipping). `POST /api/stripe/checkout` re-prices every line server-side
   (`lib/pricing/resolve.ts`), re-validates the shipping quote and the product's visibility,
   then creates the Stripe session. Cart lines travel as one `item_<n>` metadata key each plus
   `itemCount` (`lib/checkout/cartMetadata.ts`) — a single JSON value overflowed Stripe's
   500-character limit after two or three lines.
3. **Webhook** (`POST /api/stripe/webhook`): creates the `Order` + `OrderItem`s, exports each
   design to SVG in the `designs` bucket, then emails the customer a confirmation and the
   shop a notification — independently, so one failing never blocks the other or fails the
   webhook.
4. **Admin** moves the order through production, creates the Kvikk shipment and requests the
   courier; the Kvikk webhook moves it to shipped/complete (§ Shipping — Kvikk).

**Invoicing** happens in Billingo, by hand for now. `lib/orders/invoiceLines.ts` builds the
invoice lines (one per cart line, print fee folded into the unit price, shipping as its own
line) and the admin order page shows them; a later automated Billingo call can reuse it.

### Order form (megrendelő lap)

`/megrendelo-lap` — a quick request for larger, typically corporate orders, replacing the
old site's `/rendeles` form (permanently redirected). Linked only from the Termékek page
header, so the designer stays the primary path. No prices, no payment, no shipping choice:
the shop agrees the price, delivery and payment with the customer afterwards.

- **Catalogue:** the Malfini products on the popular list (`PopularProduct`, edited at
  `/admin/products`, same choice as the designer picker) + every active local product,
  popular ones first in list order (`getOrderFormCatalog()` in `lib/services/orderForm.ts`).
- **Submission** (`POST /api/order-form`): validated by `lib/orderForm/validate.ts` against
  that catalogue — names/colours/sizes are taken from it, never from the request. Creates an
  `ORDER_FORM` order in `REQUESTED` status (→ `IN_PRODUCTION` once agreed), emails the
  customer a confirmation and the shop a notification (Reply-To: customer).
  Honeypot field + rate limit (5 / 10 min / IP, `lib/rateLimit.ts`) against bots.
- **Uploads:** PNG/JPG/WebP/PDF/SVG/AI/EPS, ≤ 20 MB, ≤ 10 files. The browser uploads
  straight to the private `order-files` bucket with a signed upload URL — a Vercel function
  cannot accept a body over ~4.5 MB. The bucket's own `fileSizeLimit` enforces the cap (the
  client-declared size is not trusted). The submission only accepts paths in the shape the
  upload route issues and checks each object exists. The admin downloads through
  `/api/admin/orders/[id]/attachments/[attachmentId]` → 60 s signed URL.

### Emails (`emails/`, sent from `lib/services/email.ts`)

| Template | When |
|---|---|
| `OrderConfirmation` / `OrderNotification` | Stripe webhook — customer / shop |
| `OrderFormReceived` / `OrderFormNotification` | Order form submission — customer / shop |
| `ShipmentNotification` | Kvikk webhook: home-delivery parcel shipped (tracking link) |
| `PickupReady` | Kvikk webhook: parcel ready to collect at the pickup point |

---

## Storefront

- **Home** (`app/(shop)/page.tsx`): hero, category tiles (linking to the active landing page
  where one exists), the print row and the more-prints scroller.
- **Termékek** (`components/shop/ProductsPageClient.tsx`): both product sources in one grid.
  Category shelf with duotone icons, gender filter, name search (accent- and
  case-insensitive, also matches the category), A–Z order (Hungarian collation) or by price,
  and the popular row — shown only on the unfiltered first page. List logic is pure in
  `lib/shop/productList.ts`.
- **Product detail** (`ProductDetailLayout` + `MalfiniProductDetails` / `ProductDetails`):
  colour and size choice, live stock, "Ehhez hasonlók" similar products (`getSimilarCards`,
  `lib/shop/similar.ts`), button into the designer.
- **Landing pages** (`app/(shop)/[landing]`, `LandingPage` model): one admin-edited SEO page
  per category — heading, lead, up to three mockup photos, intro sections, the category's
  popular products and an FAQ. `categoryKind` is `malfini` (a storefront category key) or
  `local` (a `Product.category`); `gender` optionally narrows Malfini products. Slugs that
  clash with app routes are refused (`RESERVED_SLUGS` in `lib/landingPages.ts`) — add every
  new top-level route there.
- **SEO:** per-page metadata + canonical, JSON-LD (`lib/seo.ts`: store, website, product,
  breadcrumb, collection, FAQ), `sitemap.ts` (products + active landing pages; the designer
  and the order form are noindex and left out), `robots.ts`, Open Graph image.

---

## Analytics and cookie consent

GA4 and the Meta Pixel, both loaded **only after consent**. No consent SaaS: the banner and
the store are our own.

**Consent** (`lib/consent/consentStore.ts`): Zustand, persisted in localStorage
`varazskep-consent` as `{ analytics, marketing, decidedAt }`. Categories: necessary (always
on, not stored), `analytics` → GA4, `marketing` → Meta Pixel. A choice expires after 12
months; raising `CONSENT_VERSION` drops every stored choice (do it when the categories or
processors in the cookie notice change). `components/ui/CookieConsent.tsx` (shop layout)
shows `CookieBanner` until the visitor chooses ("Összes elfogadása" / "Csak szükségesek" equally
prominent, "Beállítások") and `CookieSettingsDialog` when opened — from the banner or the
footer's "Sütibeállítások" link. Admin pages have neither banner nor trackers.

**Loading** (`components/analytics/AnalyticsScripts.tsx`, shop layout): `GoogleAnalytics`
and `MetaPixel` each render their `next/script` only when their category is granted and
their env ID is set (`lib/analytics/config.ts`, validated). Before the script tag, the
dataLayer / fbq stub is set up in code (`lib/analytics/gtag.ts`, `pixel.ts`):

- GA4 uses Google Consent Mode v2: `consent default` all denied → `consent update`
  `analytics_storage: granted` → `config`. `ad_*` stay denied (no Google Ads). Because gtag.js
  is not loaded at all without consent, Google receives no cookieless pings ("basic" mode).
- The Pixel gets `consent grant` → `init` → `PageView`, plus a `PageView` on each client-side
  route change (GA4 counts those via enhanced measurement).
- Withdrawing consent sets gtag's `ga-disable-<id>` flag (stops even enhanced-measurement
  hits) and sends `consent update … denied` / `fbq('consent','revoke')`; the scripts are gone
  from the next page load. Whenever a category is not granted (refused, withdrawn, expired),
  its cookies are deleted: `_ga*`, `_gid`, `_gat*` / `_fbp`, `_fbc`.

**Events** — only through `lib/analytics/track.ts`, which sends each event to the trackers
whose consent is granted and drops it otherwise (never queued). Item ids are shared by every
event (`lib/analytics/items.ts`): Malfini product code, or `local-<slug>`; prices gross HUF
with the print fee included.

| When | Where | GA4 | Meta Pixel |
|---|---|---|---|
| Product page opened | `MalfiniProductDetails`, `ProductDetails` | `view_item` | `ViewContent` |
| Designer opened for a product | `DesignerLayout` (both modes) | `designer_open` (custom) | `DesignerOpen` (custom) |
| "Kosárba" (product page or designer; not when an edited cart line is replaced) | same | `add_to_cart` | `AddToCart` |
| Checkout form submitted, before the Stripe call | `CheckoutForm` | `begin_checkout` | `InitiateCheckout` |
| Order confirmation page | `order/[id]` → `PurchaseTracker` | `purchase` | `Purchase` |

`purchase`: `transaction_id` = `Order.id`, currency HUF. GA4 gets `value` = items only
(paid total − shipping) and `shipping` separately, per its ecommerce convention; Meta's
`Purchase` gets the paid total. Each order id is remembered per tracker in localStorage
`varazskep-tracked-purchases`, so reloading the page does not count it twice; the Pixel event
carries `eventID` = `Order.id` for deduplication with a future Conversions API. While the
webhook has not yet created the order, the confirmation page refreshes itself every 3 s
(`OrderPendingRefresh`, up to 30 s) so the purchase is still reported.

GA4 admin: add `checkout.stripe.com` to the unwanted referrals, or purchases are attributed
to Stripe. Server-side Meta Conversions API: not built (possible v2).

---

## Designer System

### Components

| File | Role |
|---|---|
| `app/(shop)/designer/page.tsx` | Routes `?code` → Malfini, `?slug` → local, no params → product picker; reads print fees from settings |
| `DesignerLayout.tsx` | Designer state (both modes), sides, colour/size, add to cart |
| `DesignerWorkbench.tsx` | Stúdió layout: tool rail, canvas card, product card; panels open beside the rail (under the canvas on phones) |
| `DesignerCanvas.tsx` | Fabric.js canvas; ref API: `addClipart`, `addImage`, `addText`, text styling, `getCanvasJson`, `getPreviewDataUrl` |
| `ClipartPicker.tsx` | Motif library: category capsules over a grid; light/dark variant toggle |
| `TextToolbar.tsx` | Font + colour controls for the selected text |
| `ProductPickerPanel.tsx` | Product chooser (popular-list Malfini products + designable local products, popular first; `lib/designer/pickerProducts.ts`) |

From `lg` up the designer fills the window under the header and the footer is hidden
(`HideOnDesigner`); phones and tablets scroll it as a page.

### Print templates

Every designable product resolves to one `PrintTemplate` (`lib/designer/templates.ts`):
- the mockup's natural pixel size;
- its real-world scale (`mockupPxPerCm`, mockup px per real cm);
- the print area's real size in cm (`printAreaCm`) and centre on the mockup (`printCenterPx`);
- `hasSides`.

Templates never hold canvas pixels. `templateGeometry()` derives the canvas print area from the template, the canvas size (500×600, mugs 310 high) and `mockupPlacement()`, which is the same 95%-fit-and-centre the canvas uses to lay out the mockup. The designer (`DesignerLayout` → `DesignerCanvas`) and the checkout (`lib/pricing/resolve.ts` → `computePrintFeeHuf`) both call `templateGeometry()`, so the cm sizes, fee tiers and the A3 cap agree.

**One scale per template.** With a single `mockupPxPerCm`, a design keeps its proportions in cm, and the A3 cap matches what the customer sees on the mockup. Garment scales come from the Malfini size chart (size M, length "A") against the reference photo. Width is not used because the photos are 3D: the cloth wraps the body, so it looks narrower than its flat width. The mug wrap is the one template not measured yet, so it still has separate x/y scales. `__tests__/designerTemplates.test.ts` enforces this and checks that every print area lies on its mockup.

**Changing a template.** The server re-prices saved designs (in carts) with the *current* geometry. Never make a template map the same canvas pixels to more centimetres, or a saved design may jump a fee tier or fail the A3 check at checkout. The test pins the geometry each template had before the move to mockup coordinates and fails on any such growth.

**Local products:** `Product.mockupType` → `lib/designer/mockupConfig.ts` (`basic_mug`,
`mug_with_spoon`, `pillow`), which adds the label (admin dropdown) and the mockup file
(`svgPaths`). The two mugs share one flat wrap template (`/mug-flat-template.svg`, landscape
canvas). `colorReplaceable` SVG mockups would be recoloured via `buildColoredDataUrl()`; the
current templates are static.

**Malfini products** (clothing, bags): `lib/malfini/categoryConfig.ts`, one template per storefront category (`t-shirts`, `sweatshirts`, `polo-shirts`, `gym-bags`, `tote-bags`), on the per-colour Malfini photo (400×453). `viewCode "a"` = front, `"b"` = back (falls back to the front photo). A category template is exact for its reference product. Other products in the category photograph slightly differently; hoodies, for example, look smaller because of the hood.

Malfini photos load through `/api/image-proxy` (locked to Malfini's image CDN, so it is not an
open proxy), which keeps the canvas CORS-clean and exportable as a PNG. If the proxy fails,
the photo loads directly and only the preview is skipped.

`DesignerCanvas` receives a single `imageUrl: string` prop — the parent (`DesignerLayout`) computes the correct URL regardless of source.

### Photo products (canvas print, puzzle)

Local products whose `mockupType` is `canvas_print` or `puzzle`. They are **not** in
`MOCKUP_CONFIG` (`getMockupConfig()` is null for them on purpose): the print area depends on
the chosen size and orientation, so `lib/designer/photoTemplates.ts` builds the template —
`photoTemplate(mockupType, variant.size, orientation)`. `isDesignableMockup()` (mockupConfig)
is the gate for "has a designer" (designer page, product chooser, Minták page).

- **Sizes** are the variant's `size`, which must be a template key (`PHOTO_PRODUCTS`): canvas
  A4–A0, puzzle A6/A4/A3/A3+. The admin variant editor and the variant API refuse any other
  (`photoVariantSizeProblem`). Each size has a `channel`: canvas A1/A0 and puzzle A3+ are
  `orderForm` — kept as variants for the order form, but **`isShopSize()` hides them** from the
  product page, the designer and the Minták page, and the checkout refuses them.
- **Geometry:** print area = face + `wrapCm` (canvas 3 cm wrap round the frame) on every side;
  the puzzle has a piece grid (its `safeCm` margin guide is 0, off, for now) (`puzzleGrid`). The mockup is a
  generated SVG (`photoMockupDataUrl`). The canvas is 500 × 600 (portrait) or 500 × 420
  (landscape). The **orientation** is saved in the design (`canvasJson.orientation`).
- **Designer:** `PhotoDesignerLayout` (size, orientation, Kitöltés / Teljes kép, print quality
  badge — `lib/designer/photoQuality.ts`, ≥150 DPI jó, ≥100 elfogadható). `DesignerCanvas`
  photo mode: no A3 cap and no per-object fee; pictures may overhang the print area (cropped
  at its edge, the overhang shown faintly while selected, the centre kept on the product);
  the first upload fills the product; wrap band / safe margin / puzzle cut guides
  (`lib/designer/photoGuides.ts`, never saved or printed); a 3D-ish preview. Changing size or
  orientation mounts a new canvas and lays the design out again (`loadDesign`).
- **Price:** printing is in the variant price (`printFee: "included"`). The checkout prices
  the variant only, after `photoDesignProblem()` confirms the design was made for exactly this
  size and orientation; a photo product line needs a design.
- **Storefront:** the product page offers the webshop sizes with cm (and pieces), a line to
  the order form for the larger sizes, and **"Kép feltöltése"** (into the designer) instead of
  Kosárba — the picture is the product.

### URL params

| Mode | URL format |
|------|-----------|
| Malfini | `/designer?code=M150&colorCode=01&sizeCode=M` |
| Local | `/designer?slug=egyedi-bogre&color=Fehér&size=330ml` |
| No params | Product picker (`ProductPickerPanel`) |

### Front/back design
`DesignerLayout` holds `side: "front" | "back"` state. Off-screen side objects are stored in a ref — switching is instant. Canvas JSON is saved as `{ front: [...], back: [...], printAreaPx: {...} }`.

### Saved design artefacts
- `Design.canvasJson` — the source of truth; the checkout re-prices from it.
- `Design.previewUrl` — PNG of mockup + design as the customer saw it, captured at add to cart.
- `Design.svgUrl` — print SVG exported by the webhook (`exportDesignSvg`,
  `lib/services/productionSvg.ts`). The ordered product's print area is resolved as the
  checkout does (`resolvePrintArea`), so the SVG states its real size in mm (viewBox in
  canvas px); objects are cropped at the print area (a photo product's picture overhangs
  it); each customer image links its original upload (`_printSrc`, accepted only for our
  own `uploads/` files — `printSourceOf`), not the display copy. The admin preview route
  serves the same file.
- Photo products: the checkout writes the design's orientation into the line's size
  ("A3 · Fekvő"), so emails, the order page and the admin show it; the admin order page adds
  a production card (finished / printed size, wrap, pieces, lowest photo DPI —
  `lib/orders/photoProduction.ts`).
- The admin order page shows the preview (with an open-in-new-tab link), the SVG
  (`/api/admin/orders/[id]/design`) and every customer upload.

### Customer image upload
PNG/JPG/WebP ≤ 25 MB via the designer's image tool. The browser prepares the files
(`lib/designer/prepareUpload.ts`): the **print file** is the original, or an upright JPEG
re-encode when a JPEG carries an EXIF orientation tag; a **display copy** (≤ 2500 px) is made
when the image is larger. `POST /api/designs/upload-url` (no auth, rate-limited, MIME + size
validated by `lib/designer/uploadRules.ts`) returns signed upload URLs; the browser uploads
straight to the `designs` bucket (`uploads/{uuid}.{ext}`, `uploads/{uuid}-display.{ext}`) —
a serverless function cannot take a body over ~4.5 MB. The canvas shows the display copy
(`addImage(displayUrl, { printSrc, width, height })`) and saves `_printSrc`, `_srcW`,
`_srcH` with the object; the print resolution (photo products' quality badge) is measured
against `_srcW`. The bucket's own file size limit must allow 25 MB. The admin order detail finds image
objects whose `src` contains `/uploads/` and links them. Detection uses
`(o.type ?? "").toLowerCase() === "image"` — Fabric v7 serializes `"Image"` with a capital I.

---

## Malfini API

- **Base URL:** `https://api.malfini.com` (`MALFINI_API_URL`)
- **Auth:** `POST /api/v4/api-auth/login` → `{ access_token, expires_in }` — cached until `expires_in - 1min`, auto-refreshed on 401 (`lib/malfini/auth.ts`)
- Full OpenAPI spec: `public/swagger.json`

### Endpoints (`lib/malfini/client.ts`)

| Endpoint | Called by | Notes |
|---|---|---|
| `GET /api/v4/product?language=hu&productCodes=…` | Sync only | 20 codes per call; the unfiltered call takes 70 s+ |
| `GET /api/v4/product/availabilities?includeFuture=true` | Sync (all) + live stock for one product | Live: 5 min cache, falls back to `MalfiniSku.stockQty` |
| `GET /api/v4/product/prices` | Sync only | **Our net purchase cost**, quantity tiers (`limit` 1/10/100/1000) |
| `GET /api/v4/product/recommended-prices?productCodes=…` | Admin SKU price editor | Malfini's suggested retail figure — reference only; 5 min cache |

`productCodes` is the 3-char product code (e.g. `"M150"`), not the 7-char SKU.

### Pricing facts
This account returns prices in **HUF** (`currency: "HUF"`), and is invoiced under EU
reverse charge — **every Malfini figure is NET** (verified on invoice `26F1HU0100027073`:
`vatRate: 0`, `vatCode: "PEZ00"`). Hungarian VAT is our own liability on the sale.

Selling prices are **not** taken from `recommended-prices`: measured across all 11 143
sellable SKUs it yields a ~17.5% median margin, i.e. it is a net figure. Prices come from
`lib/pricing/` — see § Pricing.

Cost lookups verified against a real order: KT18039054 bought SKU `1340015` at 10 pieces
for `unitNetPrice` 1189 HUF, exactly the `limit: 10` tier.

### Images
`viewCode` lowercase: `"a"` = front, `"b"` = back, `"c"` = detail. **Always filter** products/variants to those with at least one `viewCode === "a"` image.

### Data shapes

```typescript
MalfiniProduct {
  code: string          // 3-char — URL identifier, productCodes filter param
  name: string
  categoryCode: string  // determines designer eligibility
  categoryName: string
  genderCode?: string   // GENTS | LADIES | KIDS | UNISEX | GENTS/KIDS | UNISEX/KIDS
  variants: MalfiniVariant[]
}

MalfiniVariant {
  code: string          // variant identifier = colorCode in URL params
  colorCode: string
  colorIconLink: string // color swatch image URL — use <img>, not backgroundColor
  name: string          // color display name
  images: { viewCode: string; link: string }[]
  nomenclatures: MalfiniNomenclature[]
}

MalfiniNomenclature {
  productSizeCode: string  // 7-char SKU — key for price/availability maps
  sizeCode: string         // for sorting (XS, S, M, L, XL...)
  sizeName: string         // display name e.g. "M", "110 cm/4 éves"
}
```

### Confirmed field values (from live API)

**genderCode → UI filter:**
`GENTS` → Férfi · `LADIES` → Női · `KIDS` → Gyerek · `UNISEX` → Férfi + Női · `GENTS/KIDS` → Férfi + Gyerek · `UNISEX/KIDS` → Férfi + Női + Gyerek

**All categoryCode values:** `accessories`, `additional-assortment`, `bags`, `caps`, `fleece`, `jackets-vests`, `outlet`, `polo-shirts`, `promotional-materials`, `safety-footwear`, `shirts`, `sweatshirts`, `t-shirts`, `terry`, `trousers-shorts`

**Designer-enabled (sold) categories:** `t-shirts`, `sweatshirts`, `polo-shirts`, plus two bags. Malfini puts every bag (900 Handy, 901 Carry, 912 Energy, 921 Shopper, 922 Easygo) into the single `bags` category. So bags are picked by product code, and each gets its own storefront category:
- `912` → `gym-bags` ("Tornazsákok"), front only;
- `921` → `tote-bags` ("Vászontáskák"), front + back, and the back reuses the front photo because Malfini has no back photo.

Every other bag stays unsold. Bags are one-size (`sizeName` "uni", shown as "Egy méret" via `malfiniSizeLabel`).

`getProductDesignConfig(product) !== null` is the one check for "sold and designable": it
gates the storefront, the designer route, the admin pickers, pricing and the sitemap.

### Size ordering
Sort nomenclatures using `SIZE_ORDER` (`lib/malfini/sizeOrder.ts`): `3XS → XXS → XS → S → M → L → XL → XXL → 3XL → 4XL → 5XL → 6XL → 86–170`. Unknown codes fall to the end.

---

## Admin Panel

- Single admin user — credentials in env vars; no self-registration
- Auth: JWT in HTTP-only cookie (24h expiry) — all `/admin/*` routes protected by `middleware.ts`
- Layout: `app/admin/(panel)/layout.tsx` wraps every signed-in page (route group, not in the
  URL; `/admin/login` stays outside it). Navigation is the left sidebar
  `components/admin/AdminSidebar.tsx` (mobile: top bar + drawer); `/admin` redirects to
  `/admin/orders`
- Menu groups follow how often a page is used: daily work first, rare settings last

| Group | Menu | Route | What it does |
|---|---|---|---|
| Értékesítés | Rendelések | `/admin/orders` | List + detail: status, lines, invoice lines, billing, design preview/SVG/uploads, order-form attachments, shipment actions ("Csomagfeladás", label), recipient phone edit, GDPR erasure |
| | Futárrendelés | `/admin/shipping` | Batch delivery note ("Futár hívása") — requests the courier for created shipments |
| Kínálat | Termékek | `/admin/products` | Popular list (storefront popular row + designer picker + order form); local category icons; local product CRUD (variants, per-colour photos, category, template) |
| | Malfini katalógus | `/admin/products/malfini` | Malfini catalogue: visibility switch per product, sync button + recent runs |
| | | `/admin/products/malfini/[code]` | Per-SKU price editor (cost / rule price / árrés / Malfini reference beside the override) |
| | Minták | `/admin/clipart` | Upload SVG (+ optional dark variant), edit, toggle active |
| Webshop tartalom | Termékoldalak (SEO) | `/admin/landing-pages` | SEO landing pages |
| Elemzés | Vásárlók | `/admin/customers` | Customers derived from orders by email (no accounts): totals, returning/company/inactive filters, per-customer page (`[key]` = email hash), CSV export (`/api/admin/customers/export`). Rules in `lib/customers/aggregate.ts`; GDPR-erased orders are left out |
| Beállítások | Árazás és szállítás | `/admin/pricing` | árrés, VAT, product + shipping price endings, EUR rate, print fees — with live previews |
| | Értesítések | `/admin/settings` | Order notification email address |

**One popular list** (`PopularProduct`, `components/admin/ProductListEditor.tsx`) mixes
Malfini and local products. It drives the storefront's popular row and badges, the landing
pages' popular products, and the designer picker and the order form: there a Malfini
product is offered only if it is on the list; local products are always offered, popular
ones first (`orderByPopular` in `lib/shop/popular.ts`). An empty list leaves the designer
with local products only. Admin saves
revalidate the storefront, so ISR pages update at once.

**GDPR erasure** (`eraseOrderPii`): replaces the customer's name, email, phone and billing
name with a sentinel and clears the shipping/billing addresses, tax number and order-form
note; the order row is retained 8 years.

---

## Pricing

Every customer-facing product price resolves through `lib/pricing/`.

| File | Role |
|---|---|
| `lib/pricing/compute.ts` | Pure arithmetic: gross price, `roundToEndings()`, realised árrés, profit per piece. No DB/network — unit-tested. |
| `lib/pricing/settings.ts` | `PricingSetting` key/value table: árrés %, VAT %, product + shipping price endings, EUR rate, print fees. Missing rows fall back to `PRICING_DEFAULTS`, so an empty table prices correctly. |
| `lib/pricing/printFee.ts` | Pure: per-object print fee from the design geometry + the 10×10 / A4 / A3 tiers and the A3 cap. Shared by the designer and the checkout. |
| `lib/pricing/overrides.ts` | `PriceOverride` table: manual per-SKU prices, top of the resolution chain. Sparse — clearing one is a delete. |
| `lib/pricing/resolve.ts` | The entry point. `getMalfiniPriceMap(skus)` (storefront), `getMalfiniPriceDetails(skus)` (admin), `resolveLocalVariantSale(id)` + `resolvePrintFeeHuf(ref)` (checkout). |

**Terminology — "árrés" means markup on cost.** The difference between the net selling
price and the purchase price, as a percentage *of the purchase price*. 1200 Ft cost at 30%
árrés → 1560 Ft net → 1981.2 Ft gross → **1990 Ft** on the permitted endings. Do not silently
reinterpret it as a share of revenue.

**Resolution chain (Malfini):** a manual `PriceOverride` for the SKU wins; otherwise the
rule applies — `roundToEndings(netCost × (1 + árrés%) × (1 + VAT%), endings)`. Defaults:
árrés **30%**, VAT 27%, endings [90]. Cost is the **lowest** quantity tier, so the realised
árrés only ever beats the figure shown. `MalfiniPriceDetail.origin` says which branch
produced the price, and `computedHuf` always carries what the rule would have charged.
Costs come from `getMalfiniCostMap(skus)`, which reads `MalfiniSku.costPrice` (filled by the
sync) and converts it to HUF at read time.

**Why overrides exist:** Malfini's implied retail markup is *not* uniform. Measured per
product across the designer catalog, recommended ÷ cost runs 1.50× (min) – 1.56× (median)
– **3.08× (max)**. A flat árrés therefore prices well under the market on the high-ratio
products: moving off the recommended price cut 16 of 186 products by more than 10% (7 of
them by more than 25% — e.g. 269 Grand −46%, 167 Racer −30%), while 162 stayed within
±10%. Those outliers get a hand-set price on `/admin/products/malfini/[code]`; everything
else keeps following the árrés setting.

An override is a **gross price charged verbatim** — the árrés setting no longer applies to
that SKU, so a cost change will not move it. The admin table shows the rule price and the
live árrés beside the input so the consequence stays visible.

**Price endings:** `roundToEndings(value, endings, mode)` snaps a gross price onto the
permitted last-two-digit endings. `endings` lists what is allowed inside each 100 Ft block:
`[90]` permits 90, 190, 290 …; `[50, 90]` permits 50, 90, 150, 190 … Products round to the
**nearest** permitted price (an exact tie keeps the lower one); the shipping fee rounds **up**
— see § Shipping pricing. 1981.2 → 1990, 2045 → 2090 (nearer 2090 than 1990), 2040 → 1990.

Both lists are admin-editable, stored comma-separated (`price_endings` = "90",
`shipping_price_endings` = "50,90") and parsed by `parseEndings()`.

A coarser grid looks tidier but distorts the árrés, because its error is a fixed number of
forints against a variable price. Measured over all 11 141 sellable SKUs at 30%:

| Grid | Realised árrés | SKUs under 25% |
|---|---|---|
| 100 (…99) | 25.9 – 38.3%, median 29.9% | 0 |
| 500 (…499/…999) | 4.9 – 72.9%, median 30.3% | 1912 |

Hence 100. The admin screen warns above grid 400.

**Local products:** `Variant.price` is the admin-entered gross price and is used verbatim —
no árrés applied. Editable per variant on the product page.

### Print fee

Charged per design object, in three tiers: the smallest sheet the object fits on — 10 × 10
cm, A4 (21 × 29.7) or A3 (29.7 × 42) — **in either orientation** (a wide logo lying
across an A4 sheet is A4). Dimensions are compared, not areas: area would leave a long,
thin line of text in the cheap tier forever. All three fees are admin-editable
(`printFeeSmallHuf` / `printFeeA4Huf` / `printFeeA3Huf`, default 2000 / 3000 / 3500).

Photo products (canvas print, puzzle) have no print fee and no A3 cap: the printing is in
the variant price (see § Photo products).

**Nothing is printed larger than A3.** The designer caps every object at A3 (corner drag,
upload, typing) and also keeps typed text inside the print area; the checkout rejects a
design with an object over A3 (`PRINT_FEE_OVERSIZE`), allowing 0.5% for the rounding
Fabric applies when it serializes. Objects scale proportionally only: the side handles
are removed and `uniScaleKey: null` disables Shift-to-stretch.

`lib/pricing/printFee.ts` is pure and shared by both sides. The designer computes the fee
for immediate feedback; the checkout recomputes it via `resolvePrintFeeHuf()` from the
stored `Design.canvasJson` and charges **that**. The client's `printFee` field is
display-only and never read server-side.

Two details make the recomputation hard to game:

- **Geometry, not the stored cm fields.** Objects carry `_wCm`/`_hCm` written by the
  designer, but the fee is derived from `width × scaleX` instead. Understating `_wCm` would
  buy the cheap tier while leaving the print large; shrinking the real scale shrinks the
  delivered artwork too, so there is nothing to gain.
- **The print area comes from server config**, never the request. For Malfini the product is
  looked up from the SKU (`findMalfiniProductBySku()`, via `MalfiniSku`), because the
  `productCode` a client sends is a separate field — trusting it would let a request pair an
  expensive garment with a mug's much smaller print area.

If any object's geometry is unreadable, or the product has no designer template, the fee
resolves to `null` and the checkout is rejected — charging a default would reopen the hole.

Fabric rounds serialized numbers to 2 fraction digits, so the recomputed size lands within
~0.02% of what the designer measured. That only matters within ~0.005 cm of the threshold.

### Shipping pricing

Kvikk's tables are NET and its cost is fixed — we add no markup to shipping, only VAT. The
customer-facing figure is `getShippingQuote()` in `lib/kvikk/pricing.ts`:

```
roundToEndings(kvikkNetCost × (1 + VAT%), shippingPriceEndings, "up")
```

The VAT rate is the **same admin setting** the product prices use, so the two can never drift
apart.

**Rounded up, not to the nearest.** With no markup to absorb it, the nearest permitted ending
usually lands below cost: over the 80 weight bands we offer, rounding to the nearest …50/…90
put 52 of them under the Kvikk cost, worst case −23 Ft per parcel. Rounding up costs the
customer 2–46 Ft more and never ships at a loss. The admin preview shows what is left per
option, in red if it ever goes negative.

**Monthly Kvikk revisions need no work.** The tables come live from `GET /account-details`,
held 1 h in the Next data cache, so a new list takes effect within the hour with no deploy
and no manual entry. What *is* code-side is which options we offer
(`lib/kvikk/deliveryOptions.ts`).

### Known gaps

The denormalized `productName`/`colorName`/`sizeName` on a line are still taken from the
checkout request rather than derived from the variant/SKU, so they can disagree with what
was actually paid for. The purchase cost is not snapshotted on the order.

---

## Shipping — Kvikk

Full **Kvikk Shipping API** integration (multi-courier aggregator: MPL, GLS, Foxpost,
Packeta, DPD). API reference: `docs/kvikk-api.md`.

**Flow:**
1. **Checkout** (`CheckoutForm` + `KvikkMapWidget`): the customer chooses home delivery
   (MPL/GLS) or a pickup point (Kvikk Map widget). Prices come from `POST /api/shipping/quote`
   (server-side parcel weight × qty → `getShippingQuote`). The cost is re-validated in
   `stripe/checkout` against live Kvikk pricing (anti-tamper). Shipping is a separate Stripe
   line item.
2. **Payment → order** (`stripe/webhook`): stores the order + shipping choice + parcel weight.
   **No Kvikk call here** — the shipment is created manually when the product is ready.
3. **Admin** (`/admin/orders/[id]` + `/admin/shipping`): "Csomagfeladás" creates the Kvikk
   shipment + label (`POST /shipment`); the batch "Futárrendelés" screen creates a delivery
   note (`POST /delivery-note`) — the step that actually requests the courier. Both gated by
   `KVIKK_LIVE`. Labels are re-fetched on demand (`GET /shipment/:tn/label`), never stored.
4. **Status** (`app/api/kvikk/webhook`): HMAC-verified Kvikk push advances the order status
   (shipped → SHIPPED, delivered → COMPLETE, returned → RETURNED, monotonic). The customer
   gets one email per order: home delivery → `ShipmentNotification` with the tracking link
   once shipped; pickup point → `PickupReady` once the parcel arrives at the point
   (`ready_for_pickup`).

**Parcel weight:** Malfini gross weight per nomenclature, `Variant.weightGrams` for local
products, `DEFAULT_PARCEL_WEIGHT_GRAMS` as fallback (`lib/kvikk/weight.ts`,
`lib/services/shipping.ts`).

**Pricing** is dynamic from `GET /account-details`, keyed by a *price key* + country: the bare
courier slug for home delivery (e.g. `mpl`) or a `deliveryPointType` slug for a point
(e.g. `mpl_automata`). Never hardcoded.

**Keys / env:** `KVIKK_API_KEY` (secret, server-only), `NEXT_PUBLIC_KVIKK_MAP_API_KEY`
(Maps widget — domain-bound to the production origin), `KVIKK_WEBHOOK_SECRET`, `KVIKK_LIVE`
(gates real shipment/pickup creation; unset in dev).

**Delivery-point type codes:** the Map widget emits SHORT codes (`zbox`, `automata`); the
create-shipment endpoint wants LONG `{courier}_{type}` codes (`packeta_zbox`, `mpl_automata`).
`lib/kvikk/deliveryPointMap.ts` bridges the two (verified against `account-details`).

**Legacy:** pre-Kvikk orders keep `shippingMethod` (`ShippingMethod` enum) + `pickupPointId`;
`describeShipping()` (`lib/shipping/display.ts`) renders both old and new orders, and the
confirmation email and the admin/success displays go through it.

---

## Testing

Vitest (`npm test`), tests in `__tests__/`. Required for the Stripe webhook,
`lib/services/order.ts` and `lib/services/design.ts`; the pure modules (pricing, print fee,
templates, billing, cart metadata, invoice lines, order form validation, landing pages,
product list, phone, Kvikk webhook) are covered as well.

---

## Future v2

- SimplePay payment option (Hungarian local payment provider)
- User accounts with saved designs
- Automated Billingo invoicing
- Separate backend service extraction
