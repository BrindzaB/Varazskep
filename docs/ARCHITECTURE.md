# ARCHITECTURE.md — Varázskép Technical Reference

Full technical reference. Read alongside `CLAUDE.md` (session rules) and `DESIGN.md` (visual system).

---

## Project Structure

```
varazskep/
├── app/
│   ├── (shop)/
│   │   ├── page.tsx                     # Homepage / product listing
│   │   ├── products/
│   │   │   ├── [slug]/                  # Local product detail (mugs, etc.)
│   │   │   └── malfini/[code]/          # Malfini product detail (clothing)
│   │   ├── designer/                    # Designer page (Fabric.js)
│   │   ├── cart/
│   │   ├── checkout/
│   │   ├── order/[id]/                  # Order confirmation
│   │   ├── contact/
│   │   └── privacy/                     # GDPR privacy policy
│   ├── admin/
│   │   ├── login/
│   │   ├── orders/                      # Order management + detail
│   │   └── products/                    # Local CRUD + read-only Malfini browser
│   ├── api/
│   │   ├── stripe/checkout/route.ts     # Create Stripe session
│   │   ├── stripe/webhook/route.ts      # Handle Stripe events → create order
│   │   ├── clipart/route.ts             # GET — active clipart items
│   │   ├── designs/route.ts             # POST — save canvas JSON before cart
│   │   ├── designs/upload/route.ts      # POST — customer image upload
│   │   ├── warmup/route.ts              # GET — Malfini catalog warmup (cron)
│   │   └── admin/                       # Admin-authenticated API routes
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── designer/
│   │   ├── DesignerCanvas.tsx           # Fabric.js canvas; ref API: addClipart, addImage, addText, getCanvasJson
│   │   ├── DesignerLayout.tsx           # Designer state, toolbar, panels (local + Malfini modes)
│   │   ├── ClipartPanel.tsx             # Clipart library modal
│   │   ├── ColorPicker.tsx              # Color swatches (hex or iconUrl image)
│   │   ├── TextOptionsBar.tsx           # Font + color bar shown when text selected
│   │   └── ProductPickerPanel.tsx       # Product picker overlay (no-param designer route)
│   ├── shop/
│   │   ├── ProductCard.tsx
│   │   ├── MalfiniProductDetails.tsx    # Client component for Malfini product detail
│   │   ├── ProductDetails.tsx           # Client component for local product detail
│   │   ├── CartItem.tsx
│   │   ├── CheckoutForm.tsx             # Delivery mode + courier/point selection + address fields
│   │   └── KvikkMapWidget.tsx           # Kvikk Map widget embed (pickup-point selection)
│   ├── admin/
│   │   ├── OrderStatusUpdater.tsx
│   │   ├── GdprEraseButton.tsx
│   │   └── ClipartUploadForm.tsx
│   └── ui/                              # Shared primitives (Button, Input, etc.)
├── lib/
│   ├── db.ts                            # Prisma singleton
│   ├── supabase.ts                      # Supabase admin client + bucket constants
│   ├── redis.ts                         # Upstash Redis singleton + REDIS_KEY_CATALOG, REDIS_CATALOG_TTL_SECONDS
│   ├── malfini/
│   │   ├── types.ts                     # MalfiniProduct, MalfiniVariant, MalfiniNomenclature interfaces
│   │   ├── auth.ts                      # Bearer token fetch + module-level cache; clearCachedToken()
│   │   ├── client.ts                    # getProducts(), getProduct(), getAvailabilities(), getRecommendedPrices(),
│   │   │                                # getMalfiniCostMap(), buildCostMap(), buildPriceMap(),
│   │   │                                # buildAvailabilityMap(), malfiniProductSkus(), warmup*()
│   │   ├── pricing.ts                   # eurToHuf(), makeEurToHufConverter()
│   │   └── categoryConfig.ts            # product → storefront category + print template
│   ├── pricing/                         # THE source of every product price — see § Pricing
│   │   ├── compute.ts                   # pure: computeGrossPrice(), roundToEndings(), realisedMarkupPct()
│   │   ├── printFee.ts                  # pure: computePrintFeeHuf(), printTierOf(), 10×10 / A4 / A3 tiers + A3 cap
│   │   ├── settings.ts                  # PricingSetting table: árrés %, VAT %, price endings, EUR rate, print fees
│   │   ├── overrides.ts                 # PriceOverride table: manual per-SKU prices
│   │   └── resolve.ts                   # getMalfiniPriceMap(), getMalfiniPriceDetails(),
│   │                                    # resolveLocalVariantPrice(), resolvePrintFeeHuf()
│   ├── kvikk/                           # Kvikk Shipping API: client, pricing, account, types, deliveryPointMap
│   ├── shipping/
│   │   ├── config.ts                    # SHIPPING_LABELS (legacy labels only)
│   │   └── display.ts                   # describeShipping() — order shipping label (Kvikk + legacy)
│   ├── services/
│   │   ├── order.ts                     # Order business logic
│   │   ├── product.ts                   # Local product queries
│   │   ├── design.ts                    # Design serialization + SVG export
│   │   ├── clipart.ts                   # getActiveClipart(), getClipartCategories(), createClipartRecord()
│   │   ├── shopSettings.ts              # ShopSetting table: order notification address
│   │   └── email.ts                     # Resend integration
│   ├── designer/
│   │   ├── templates.ts                 # PrintTemplate type, templateGeometry(), canvas size
│   │   ├── mockupConfig.ts              # print templates for local products (by mockupType)
│   │   └── colorUtils.ts               # buildColoredDataUrl(), darkenHex(), isNearWhite()
│   ├── auth/jwt.ts                      # JWT admin auth helpers
│   ├── cart/cartStore.ts               # Zustand cart state
│   └── utils/
│       ├── colors.ts                    # COLOR_MAP (color name → hex)
│       └── format.ts                    # formatHuf()
├── prisma/schema.prisma
├── emails/                              # React Email templates (Hungarian)
├── __tests__/                           # webhook.test.ts, order.test.ts
└── public/
    ├── mug-flat-template.svg · pillow-mockup.png   # local product mockups
    └── swagger.json                     # Malfini REST API v4 OpenAPI spec
```

---

## Database Schema

```prisma
model Product {
  id          String    @id @default(cuid())
  name        String
  slug        String    @unique
  description String?
  imageUrl    String?
  active      Boolean   @default(true)
  mockupType  String?   // "tshirt" | "mug" | null (null = no designer)
  variants    Variant[]
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model Variant {
  id        String   @id @default(cuid())
  productId String
  product   Product  @relation(fields: [productId], references: [id])
  color     String
  size      String
  price     Int      // HUF integer
  stock     Int      @default(0)
  orders    Order[]
}

model Clipart {
  id        String   @id @default(cuid())
  name      String
  category  String
  svgUrl    String   // Supabase `clipart` bucket — permanent
  active    Boolean  @default(true)
  createdAt DateTime @default(now())
}

model Design {
  id         String   @id @default(cuid())
  canvasJson Json     // { front: FabricJSON[], back: FabricJSON[], printAreaPx: {...} }
  svgUrl     String?  // Supabase `designs` bucket — nulled after 45 days
  createdAt  DateTime @default(now())
  expiresAt  DateTime // 45 days from createdAt
  order      Order?
}

model Order {
  id                 String         @id @default(cuid())
  stripeSessionId    String         @unique
  status             OrderStatus    @default(PENDING)
  items              OrderItem[]    // one row per cart line
  // LEGACY single-item fields (variantId, productSizeCode, productCode, productName,
  // colorName, sizeName, designId) — read-only, set only on pre-OrderItem orders
  customerName       String
  customerEmail      String
  shippingAddress    Json           // { address, city, postalCode, country }
  totalAmount        Int            // HUF integer (includes shipping)
  gdprConsent        Boolean
  shippingMethod     ShippingMethod @default(MPL_HOME_DELIVERY)
  shippingCost       Int            @default(0)  // HUF integer
  pickupPointId      String?        // Foxpost operator_id (e.g. "hu1175")
  pickupPointName    String?        // Foxpost locker display name
  pickupPointAddress String?        // Foxpost locker formatted address
  createdAt          DateTime       @default(now())
  updatedAt          DateTime       @updatedAt
}

model OrderItem {
  id              String   @id @default(cuid())
  orderId         String   // onDelete: Cascade
  position        Int      // 0-based cart line order
  variantId       String?  // local lines only
  productSizeCode String?  // Malfini lines only — 7-char SKU
  productCode     String?  // Malfini lines only — 3-char
  productName     String   // denormalized (8-year retention)
  colorName       String
  sizeName        String
  quantity        Int
  unitPriceHuf    Int      // gross, as charged
  printFeeHuf     Int      @default(0)  // gross per piece, as charged
  designId        String?  @unique
}

enum OrderChannel   { WEBSHOP ORDER_FORM }
enum OrderStatus    { REQUESTED PENDING PAID IN_PRODUCTION SHIPPED COMPLETE RETURNED CANCELLED }
                    // REQUESTED = ORDER_FORM order received, not yet processed
enum ShippingMethod { FOXPOST_LOCKER MPL_HOME_DELIVERY }  // LEGACY — pre-Kvikk orders only
enum DeliveryType   { HOME_DELIVERY DELIVERY_POINT }       // Kvikk orders
```

The `Order` model also carries Kvikk shipping fields: `shippingCourier`, `deliveryType`,
`deliveryPointType`, `deliveryPointId`, `parcelWeightGrams`, `customerPhone`,
`kvikkTrackingNumber`, `courierTrackingNumber`, `kvikkShipmentId`, `deliveryNoteId`
(see `prisma/schema.prisma` — source of truth). Legacy `shippingMethod`/`pickupPointId`
are retained for historical orders.

```prisma
model PricingSetting {
  key       String   @id  // malfini_markup_pct | vat_pct | round_grid_huf | eur_huf_rate
                          // | print_fee_10x10_huf | print_fee_a4_huf | print_fee_a3_huf
  value     String        // numeric, stored as text; validated on read
  updatedAt DateTime @updatedAt
}

// Non-pricing shop settings, same key/value pattern. notification_email = where the shop
// is notified about every new order (webshop + order form); edited at /admin/settings.
// Missing row → info.varazskep@gmail.com.
model ShopSetting {
  key       String   @id
  value     String
  updatedAt DateTime @updatedAt
}

// Manual selling price for one Malfini SKU — top of the pricing chain. Sparse:
// no row means the árrés rule applies, so clearing an override is a delete.
model PriceOverride {
  productSizeCode String   @id  // 7-char Malfini SKU
  productCode     String        // for per-product listing + bulk edits
  priceHuf        Int           // gross HUF, charged verbatim
  updatedAt       DateTime @updatedAt
  @@index([productCode])
}

// Malfini products offered without browsing: designer picker + order form. Admin-editable.
model FeaturedMalfiniProduct {
  productCode String @id
  position    Int
}

// "Népszerű termékek" box on the Termékek page (≤ 10). key = "malfini:<code>" | "local:<id>"
// (lib/shop/popular.ts); a key whose product is no longer listed is skipped.
model PopularProduct {
  key      String @id
  position Int
}

// Pictogram above a local category tile on the Termékek page (lib/shop/categoryIcons.ts).
// Malfini categories have fixed icons in code; no row → default "tag" icon.
model CategoryIcon {
  category String @id  // = Product.category
  icon     String
}

// File uploaded with an ORDER_FORM order — private `order-files` bucket.
model OrderAttachment {
  id          String   @id @default(cuid())
  orderId     String   // onDelete: Cascade
  storagePath String   @unique
  fileName    String
  contentType String?
  sizeBytes   Int
}
```

`ORDER_FORM` orders leave `stripeSessionId`, `shippingAddress`, `totalAmount` and the line
prices (`OrderItem.unitPriceHuf`/`printFeeHuf`) null, and carry `customerNote` + attachments.

**Key rules:** Prices in HUF integers. Design JSON stored as JSONB — never stringify manually. Webshop orders only created in `stripe/webhook` (order form orders: § Order form). Product prices resolve only through `lib/pricing/` — see § Pricing.

---

## Supabase Storage Layout

| Bucket | Path | Written by | Expiry |
|--------|------|-----------|--------|
| `clipart` | `{uuid}.svg` | Admin upload form | Permanent |
| `designs` | `{designId}.svg` | Stripe webhook (SVG export) | 45 days |
| `designs` | `uploads/{uuid}.{ext}` | `POST /api/designs/upload` | 45 days |
| `order-files` (private) | `{yyyy-mm}/{uuid}.{ext}` | Browser, via signed upload URL from `POST /api/order-form/upload-url` | None set |

Deleting an `Order` row does **not** cascade to `Design` or Storage — the FK is on `Order`.

---

## Malfini catalogue copy

The webshop never calls the Malfini catalogue or price endpoints on a customer request.
A sync copies them into our own Postgres tables, and every page reads from there:

```
Malfini API ──(daily cron + admin button)──▶ MalfiniProduct / MalfiniSku ──▶ pages (ISR)
```

- `lib/malfini/sync.ts` `syncMalfiniCatalog()`: discovers the product codes from the stock
  and price lists, fetches the products 20 codes per call (4 in parallel), stores every
  product (`data` = full record, `card` = the slice a product card needs) and every SKU
  (lowest-tier net cost, summed stock). Products Malfini drops are deleted only after a
  complete run. Measured 2026-12-08: ~30 s for 391 products; the unfiltered
  `/api/v4/product` call took 72 s and returns 504 under load, hence the batches.
- Runs: Vercel cron `/api/cron/malfini-sync` daily at 03:00 UTC (Hobby: once a day, ±59 min),
  and Admin → Termékek → Malfini katalógus → "Szinkronizálás most" (`/api/admin/malfini-sync`).
  Each run is logged in `MalfiniSyncRun`.
- `lib/malfini/catalog.ts`: the reads. Listings read only the `card` column (~330 KB for all
  sold products vs ~6.7 MB of full records): this keeps Supabase egress low.
- Stock is the exception: product pages and the designer ask Malfini live for one product
  (cached 5 min) and fall back to the synced `stockQty` if Malfini does not answer.
- Storefront pages are ISR, rebuilt on demand: the sync and the admin's product/price
  changes call `revalidateStorefront()` (`lib/revalidateStorefront.ts`).
- Functions run in `fra1` (vercel.json `regions`), next to the Supabase database (eu-central-1).
- Visibility: the admin switches each sold product on or off (Admin → Malfini katalógus,
  `ShownMalfiniProduct`; no row = hidden, so new Malfini products start hidden). A hidden
  product is not listed, its page is a 404, the designer redirects away, checkout rejects
  it, and hiding also removes it from the featured list and the popular row. Customer
  pages use `getShownProduct` / `getStorefrontCards`; `getProduct` (any product) is for
  the admin, pricing and shipping.

---

## Architectural Decisions

**Orders only via Stripe webhook:** Checkout can be abandoned or fraudulent. The webhook fires only after successful payment — single source of truth. This holds for every *paid* order; the order form below is a separate, unpaid channel.

**Order form (megrendelő lap):** `/megrendelo-lap` — a quick request for larger, typically
corporate orders, replacing the old site's `/rendeles` form (permanently redirected). Linked
only from the Termékek page header, so the designer stays the primary path. No prices, no
payment, no shipping choice: the shop agrees the price, delivery and payment with the
customer afterwards.

- **Catalogue:** the featured Malfini products (`FeaturedMalfiniProduct`, edited at
  `/admin/products/malfini`, shared with the designer picker) + every active local product
  (`getOrderFormCatalog()` in `lib/services/orderForm.ts`).
- **Submission** (`POST /api/order-form`): validated by `lib/orderForm/validate.ts` against
  that catalogue — names/colours/sizes are taken from it, never from the request. Creates an
  `ORDER_FORM` order in `REQUESTED` status (→ `IN_PRODUCTION` once agreed), emails the
  customer a confirmation and the shop a notification (Reply-To: customer).
  Honeypot field + Redis rate limit (5 / 10 min / IP) against bots.
- **Uploads:** PNG/JPG/WebP/PDF/SVG/AI/EPS, ≤ 20 MB, ≤ 10 files. The browser uploads
  straight to the private `order-files` bucket with a signed upload URL — a Vercel function
  cannot accept a body over ~4.5 MB. The bucket's own `fileSizeLimit` enforces the cap (the
  client-declared size is not trusted). The submission only accepts paths in the shape the
  upload route issues and checks each object exists. The admin downloads through
  `/api/admin/orders/[id]/attachments/[attachmentId]` → 60 s signed URL.

**Guest checkout:** Small local business; registration kills conversion. Email order tracking is sufficient.

**Single Next.js app:** No separate backend needed at this scale. Extract to a separate service if traffic warrants (v2 concern).

**Design record before payment:** Canvas JSON exceeds Stripe metadata limits (500 chars/value). A `Design` row is created when the customer clicks "Kosárba" — only the `Design`, never the `Order`. The `designId` travels through Stripe metadata and is linked to its `OrderItem` by the webhook.

**Clipart catalog via database:** Admin manages clipart through the admin panel. SVG files live in Supabase `clipart` bucket (permanent). The `Clipart` table stores metadata + public URL.

---

## Designer System

### Print templates

Every designable product resolves to one `PrintTemplate` (`lib/designer/templates.ts`):
- the mockup's natural pixel size;
- its real-world scale (`mockupPxPerCm`, mockup px per real cm);
- the print area's real size in cm (`printAreaCm`) and centre on the mockup (`printCenterPx`);
- `hasSides`.

Templates never hold canvas pixels. `templateGeometry()` derives the canvas print area from the template, the canvas size (500×600, mugs 310 high) and `mockupPlacement()`, which is the same 95%-fit-and-centre the canvas uses to lay out the mockup. The designer (`DesignerLayout` → `DesignerCanvas`) and the checkout (`lib/pricing/resolve.ts` → `computePrintFeeHuf`) both call `templateGeometry()`, so the cm sizes, fee tiers and the A3 cap agree.

**One scale per template.** With a single `mockupPxPerCm`, a design keeps its proportions in cm, and the A3 cap matches what the customer sees on the mockup. Garment scales come from the Malfini size chart (size M, length "A") against the reference photo. Width is not used because the photos are 3D: the cloth wraps the body, so it looks narrower than its flat width. The mug wrap is the one template not measured yet, so it still has separate x/y scales. `__tests__/designerTemplates.test.ts` enforces this and checks that every print area lies on its mockup.

**Changing a template.** The server re-prices saved designs (in carts) with the *current* geometry. Never make a template map the same canvas pixels to more centimetres, or a saved design may jump a fee tier or fail the A3 check at checkout. The test pins the geometry each template had before the move to mockup coordinates and fails on any such growth.

**Local products** (mugs, pillow): `Product.mockupType` → `lib/designer/mockupConfig.ts`, which adds the label (admin dropdown) and the mockup file (`svgPaths`). `colorReplaceable` SVG mockups are recoloured via `buildColoredDataUrl()`; the current templates are static.

**Malfini products** (clothing, bags): `lib/malfini/categoryConfig.ts`, one template per storefront category, on the per-colour Malfini photo (400×453). `viewCode "a"` = front, `"b"` = back (falls back to the front photo). A category template is exact for its reference product. Other products in the category photograph slightly differently; hoodies, for example, look smaller because of the hood.

`DesignerCanvas` receives a single `imageUrl: string` prop — the parent (`DesignerLayout`) computes the correct URL regardless of source.

### URL params

| Mode | URL format |
|------|-----------|
| Malfini | `/designer?code=M150&colorCode=01&sizeCode=M` |
| Local | `/designer?slug=egyedi-bogre&color=Fehér&size=330ml` |
| No params | Product picker panel (blurred background + `ProductPickerPanel` overlay) |

"Termékek" toolbar button navigates to `/designer` (no params) to reopen the picker.

### Front/back design
`DesignerLayout` holds `side: "front" | "back"` state. Off-screen side objects stored in a ref — switching is instant. Canvas JSON saved as `{ front: [...], back: [...], printAreaPx: {...} }`.

### Canvas ref API (`DesignerCanvasRef`)
`addClipart(svgUrl)` · `addImage(url)` · `addText()` · `setTextFont(font)` · `setTextColor(color)` · `getCanvasJson()`

### "Open designer" button visibility
- Local: shown when `product.mockupType !== null`
- Malfini: shown when `getProductDesignConfig(product) !== null` — the same check gates the storefront, the designer route, the admin pickers, pricing and the sitemap

---

## Customer Image Upload

Customers upload PNG/JPG/WebP (≤10MB) via the "Kép" toolbar button in the designer.

**Flow:** File selected → `POST /api/designs/upload` (no auth) → validated (MIME + size) → stored in `designs` Supabase bucket at `uploads/{uuid}.{ext}` → public URL returned → `canvasRef.current.addImage(url)` → URL embedded in Fabric canvas JSON.

**Admin order detail:** Parses `order.design.canvasJson` for image objects whose `src` contains `/uploads/`. Shows thumbnails + download links in "Feltöltött képek" section. Detection: `(o.type ?? "").toLowerCase() === "image"` — required because Fabric v7 serializes as `"Image"` (capital I).

---

## Malfini API

- **Base URL:** `https://api.malfini.com`
- **Auth:** `POST /api/v4/api-auth/login` → `{ access_token, expires_in }` — cached until `expires_in - 1min`, auto-refreshed on 401

### Endpoints

| Endpoint | Cache | Notes |
|---|---|---|
| `GET /api/v4/product?language=hu` | Redis 25h / module 1h | Full catalog ~10MB. No per-product endpoint — filter client-side. |
| `GET /api/v4/product/recommended-prices?productCodes=...` | ISR 5min | Use for pricing. `productCodes` = 3-char code (e.g. `"M150"`), NOT 7-char SKU. |
| `GET /api/v4/product/availabilities?productCodes=...&includeFuture=true` | ISR 5min | Stock per SKU. Same `productCodes` rule. |

### Pricing
This account returns prices in **HUF** (`currency: "HUF"`), and is invoiced under EU
reverse charge — **every Malfini figure is NET** (verified on invoice `26F1HU0100027073`:
`vatRate: 0`, `vatCode: "PEZ00"`). Hungarian VAT is our own liability on the sale.

| Endpoint | What it is | Used for |
|---|---|---|
| `/product/prices` | **Our net purchase cost**, with quantity tiers (`limit` 1/10/100/1000) | Drives every selling price |
| `/product/recommended-prices` | Malfini's suggested retail figure | Admin reference only |

Selling prices are **not** taken from `recommended-prices` any more: measured across all
11 143 sellable SKUs it yields a ~17.5% median margin, i.e. it is a net figure. Prices now
come from `lib/pricing/` — net cost × markup × VAT, rounded — with the parameters editable
at `/admin/pricing`. See "Pricing" below.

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

### Confirmed field values (from live API — 382 products)

**genderCode → UI filter:**
`GENTS` → Férfi · `LADIES` → Női · `KIDS` → Gyerek · `UNISEX` → Férfi + Női · `GENTS/KIDS` → Férfi + Gyerek · `UNISEX/KIDS` → Férfi + Női + Gyerek

**All categoryCode values:** `accessories`, `additional-assortment`, `bags`, `caps`, `fleece`, `jackets-vests`, `outlet`, `polo-shirts`, `promotional-materials`, `safety-footwear`, `shirts`, `sweatshirts`, `t-shirts`, `terry`, `trousers-shorts`

**Designer-enabled (sold) categories:** `t-shirts`, `sweatshirts`, `polo-shirts`, plus two bags. Malfini puts every bag (900 Handy, 901 Carry, 912 Energy, 921 Shopper, 922 Easygo) into the single `bags` category. So bags are picked by product code, and each gets its own storefront category:
- `912` → `gym-bags` ("Tornazsákok"), front only;
- `921` → `tote-bags` ("Vászontáskák"), front + back, and the back reuses the front photo because Malfini has no back photo.

Every other bag stays unsold. Bags are one-size (`sizeName` "uni", shown as "Egy méret" via `malfiniSizeLabel`).

### Size ordering
Sort nomenclatures using `SIZE_ORDER`: `3XS → XXS → XS → S → M → L → XL → XXL → 3XL → 4XL → 5XL → 6XL → 86–170`. Unknown codes fall to end.

---

## Admin Panel

- Single admin user — credentials in env vars; no self-registration
- Auth: JWT in HTTP-only cookie (24h expiry) — all `/admin/*` routes protected by middleware
- **Orders:** list + detail with status updater, design SVG preview, coordinate table, customer upload download links, GDPR erasure button
- **Products:** local product CRUD + Malfini catalog browser with an editable per-SKU price (cost / rule price / árrés / Malfini reference shown alongside). `/admin/products` also edits the Termékek page's popular products and the local categories' icons; `/admin/products/malfini` edits the featured list (designer picker + order form). Both lists use `components/admin/ProductListEditor.tsx`.
- **Termékek page** (`components/shop/ProductsPageClient.tsx`): categories as magenta underlined tabs with icons on desktop, pill-shaped wrapping tiles (small icon) on mobile, name search (accent- and case-insensitive, also matches the category), default A–Z order (Hungarian collation) or by price, and the blue-framed popular box — shown only on the unfiltered first page. List logic is pure in `lib/shop/productList.ts`. Admin saves call `revalidatePath("/products")`, so the ISR page updates at once.
- **Pricing:** `/admin/pricing` — árrés, VAT, product + shipping price endings, EUR rate and the three print fees, with live previews on real products and real courier prices
- **Clipart:** upload SVG to `clipart` bucket, save metadata to `Clipart` table, toggle active/inactive
- **GDPR erasure:** nulls `customerName`, `customerEmail`, `shippingAddress` — order row retained 8 years

---

## Pricing

Every customer-facing product price resolves through `lib/pricing/` — previously five
call sites each ran `buildPriceMap()` on Malfini's recommended prices, so pricing policy
could not change without a deploy.

| File | Role |
|---|---|
| `lib/pricing/compute.ts` | Pure arithmetic: gross price, `roundToEndings()`, realised árrés, profit per piece. No DB/network — unit-tested. |
| `lib/pricing/settings.ts` | `PricingSetting` key/value table: árrés %, VAT %, product + shipping price endings, EUR rate, print fees. Missing rows fall back to `PRICING_DEFAULTS`, so an empty table prices correctly. |
| `lib/pricing/printFee.ts` | Pure: per-object print fee from the design geometry + the 10×10 / A4 / A3 tiers and the A3 cap. Shared by the designer and the checkout. |
| `lib/pricing/overrides.ts` | `PriceOverride` table: manual per-SKU prices, top of the resolution chain. Sparse — clearing one is a delete. |
| `lib/pricing/resolve.ts` | The entry point. `getMalfiniPriceMap(skus)` (storefront), `getMalfiniPriceDetails(skus)` (admin), `resolveLocalVariantPrice(id)` + `resolvePrintFeeHuf(ref)` (checkout). |

**Terminology — "árrés" means markup on cost.** The difference between the net selling
price and the purchase price, as a percentage *of the purchase price*. 1200 Ft cost at 30%
árrés → 1560 Ft net → 1981.2 Ft gross → **1990 Ft** on the permitted endings. Do not silently
reinterpret it as a share of revenue.

**Resolution chain (Malfini):** a manual `PriceOverride` for the SKU wins; otherwise the
rule applies — `roundToEndings(netCost × (1 + árrés%) × (1 + VAT%), endings)`. Defaults:
árrés **30%**, VAT 27%, endings [90]. Cost is the **lowest** quantity tier, so the realised
árrés only ever beats the figure shown. `MalfiniPriceDetail.origin` says which branch
produced the price, and `computedHuf` always carries what the rule would have charged.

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
no árrés applied. Editable per variant on the product page, as before.

**Source:** costs come from `getMalfiniCostMap(skus)`, which reads `MalfiniSku.costPrice` for
just the SKUs asked for. The daily Malfini sync fills it (see "Malfini catalogue copy").

### Print fee

Charged per design object, in three tiers: the smallest sheet the object fits on — 10 × 10
cm, A4 (21 × 29.7) or A3 (29.7 × 42) — **in either orientation** (a wide logo lying
across an A4 sheet is A4). Dimensions are compared, not areas: area would leave a long,
thin line of text in the cheap tier forever. All three fees are admin-editable
(`printFeeSmallHuf` / `printFeeA4Huf` / `printFeeA3Huf`, default 2000 / 3000 / 3500).

**Nothing is printed larger than A3.** The designer caps every object at A3 (corner drag,
upload, typing) and also keeps typed text inside the print area; the checkout rejects a
design with an object over A3 (`PRINT_FEE_OVERSIZE`), allowing 0.5% for the rounding
Fabric applies when it serializes. Objects scale proportionally only: the side handles
are removed and `uniScaleKey: null` disables Shift-to-stretch.

`lib/pricing/printFee.ts` is pure and shared by both sides. The designer computes the fee
for immediate feedback; the checkout recomputes it via `resolvePrintFeeHuf()` from the
stored `Design.canvasJson` and charges **that**. The client's `printFee` field is now
display-only and never read server-side — previously it was trusted subject to a format
check, so omitting the field bought free printing.

Two details make the recomputation hard to game:

- **Geometry, not the stored cm fields.** Objects carry `_wCm`/`_hCm` written by the
  designer, but the fee is derived from `width × scaleX` instead. Understating `_wCm` would
  buy the cheap tier while leaving the print large; shrinking the real scale shrinks the
  delivered artwork too, so there is nothing to gain.
- **The print area comes from server config**, never the request. For Malfini the product is
  found by scanning the cached catalog for the SKU (`findMalfiniProductBySku()`), because the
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
apart (it used to be a hardcoded `VAT_RATE = 0.27` here).

**Rounded up, not to the nearest.** With no markup to absorb it, the nearest permitted ending
usually lands below cost: over the 80 weight bands we offer, rounding to the nearest …50/…90
put 52 of them under the Kvikk cost, worst case −23 Ft per parcel. Rounding up costs the
customer 2–46 Ft more and never ships at a loss. The admin preview shows what is left per
option, in red if it ever goes negative.

**Monthly Kvikk revisions need no work.** The tables come live from `GET /account-details`,
cached 1h (module + Redis), so a new list takes effect within the hour with no deploy and no
manual entry. `docs/kvikk-arlista-*.pdf` is a reference document only — no code reads it.
What *is* code-side is which options we offer (`lib/kvikk/deliveryOptions.ts`).

**Order lines:** each cart line is an `OrderItem` with its quantity and the unit price +
per-piece print fee actually charged. The lines travel through Stripe metadata as one
`item_<n>` key each plus `itemCount` (`lib/checkout/cartMetadata.ts`) — a single JSON value
for the whole cart overflowed Stripe's 500-character limit after two or three lines. Orders
created before this kept only the first cart line on the `Order` row and no quantity;
`lib/orders/lines.ts` shows them as one line with an unknown quantity.

**Not yet unified:** the denormalized `productName`/`colorName`/`sizeName` on a line are
still taken from the request rather than derived from the variant/SKU, so they can disagree
with what was actually paid for. The purchase cost is not snapshotted.

---

## Shipping — Kvikk

Full **Kvikk Shipping API** integration (multi-courier aggregator: MPL, GLS, Foxpost,
Packeta, DPD). API reference: `docs/kvikk-api.md`; migration history: `docs/kvikk-migration-plan.md`.

**Flow:**
1. **Checkout** (`CheckoutForm` + `KvikkMapWidget`): the customer chooses home delivery
   (MPL/GLS) or a pickup point (Kvikk Map widget). Prices come from `POST /api/shipping/quote`
   (server-side parcel weight × qty → `getShippingQuote`; net cost + 27% VAT). The cost is
   re-validated in `stripe/checkout` against live Kvikk pricing (anti-tamper). Shipping is a
   separate Stripe line item.
2. **Payment → order** (`stripe/webhook`): stores the order + shipping choice + parcel weight,
   then emails the customer a confirmation and the shop a notification (independently —
   one failing never blocks the other or fails the webhook).
   **No Kvikk call here** — the shipment is created manually when the product is ready.
3. **Admin** (`/admin/orders/[id]` + `/admin/shipping`): "Csomagfeladás" creates the Kvikk
   shipment + label (`POST /shipment`); the batch "Futárrendelés" screen creates a delivery
   note (`POST /delivery-note`) — the step that actually requests the courier. Both gated by
   `KVIKK_LIVE`. Labels are re-fetched on demand (`GET /shipment/:tn/label`), never stored.
4. **Status** (`app/api/kvikk/webhook`): HMAC-verified Kvikk push advances the order status
   (shipped → SHIPPED, delivered → COMPLETE, returned → RETURNED, monotonic) and sends the
   "on its way" email (`emails/ShipmentNotification.tsx`) with the tracking link.

**Pricing** is dynamic from `GET /account-details` (cached 1h), keyed by a *price key* + country:
the bare courier slug for home delivery (e.g. `mpl`) or a `deliveryPointType` slug for a point
(e.g. `mpl_automata`). Never hardcoded.

**Keys / env:** `KVIKK_API_KEY` (secret, server-only), `NEXT_PUBLIC_KVIKK_MAP_API_KEY`
(Maps widget — domain-bound to the production origin), `KVIKK_WEBHOOK_SECRET`, `KVIKK_LIVE`
(gates real shipment/pickup creation; unset in dev).

**Delivery-point type codes:** the Map widget emits SHORT codes (`zbox`, `automata`); the
create-shipment endpoint wants LONG `{courier}_{type}` codes (`packeta_zbox`, `mpl_automata`).
`lib/kvikk/deliveryPointMap.ts` bridges the two (verified against `account-details`).

**Legacy:** pre-Kvikk orders keep `shippingMethod` (`ShippingMethod` enum) + `pickupPointId`;
`describeShipping()` (`lib/shipping/display.ts`) renders both old and new orders, and both the
confirmation email and the admin/success displays go through it.

---

## Future v2

- SimplePay payment option (Hungarian local payment provider)
- User accounts with saved designs
- Separate backend service extraction
- Frontend UI Redesign (Phase 7 — on hold, awaiting client brand assets)
