import { prisma } from "@/lib/db";
import { photoVariantSizeProblem } from "@/lib/designer/photoTemplates";

// Re-export formatting utils so callers that only need server-side data
// can import everything from one place.
export { formatHuf, getMinPrice } from "@/lib/utils/format";

export type ProductWithVariants = Awaited<
  ReturnType<typeof getActiveProducts>
>[number];

/**
 * The local products the webshop sells: active and not order-form-only. Feeds the product
 * list, product pages, landing pages, the designer picker and the sitemap.
 */
export async function getActiveProducts() {
  return findActiveProducts({ orderFormOnly: false });
}

/** Every active local product, the order-form-only ones included (the order form). */
export async function getOrderFormProducts() {
  return findActiveProducts({});
}

function findActiveProducts(where: { orderFormOnly?: boolean }) {
  return prisma.product.findMany({
    where: { active: true, ...where },
    include: {
      variants: {
        orderBy: { price: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Active order-form-only products with a picture, oldest first: the "Egyedi rendelés"
 * cards of the home page's "Mit nyomtatunk még?" row.
 */
export async function getOrderFormOnlyCards() {
  return prisma.product.findMany({
    where: { active: true, orderFormOnly: true, imageUrl: { not: null }, NOT: { imageUrl: "" } },
    select: { id: true, name: true, imageUrl: true },
    orderBy: { createdAt: "asc" },
  });
}

// Order-form-only products have no product page (and so no designer or /mintak link).
export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug, active: true, orderFormOnly: false },
    include: {
      variants: {
        orderBy: [{ color: "asc" }, { price: "asc" }],
      },
    },
  });
}

export async function getAllProductsAdmin() {
  return prisma.product.findMany({
    include: {
      variants: { orderBy: { price: "asc" } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function getProductByIdAdmin(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { variants: { orderBy: { price: "asc" } } },
  });
}

export interface ProductInput {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  category: string | null;
  mockupType: string | null;
  active: boolean;
  orderFormOnly: boolean;
}

// Distinct, non-empty storefront categories — used for the admin datalist.
export async function getProductCategories(): Promise<string[]> {
  const rows = await prisma.product.findMany({
    where: { category: { not: null } },
    select: { category: true },
    distinct: ["category"],
    orderBy: { category: "asc" },
  });
  return rows.map((r) => r.category).filter((c): c is string => Boolean(c));
}

export async function createProduct(input: ProductInput) {
  return prisma.product.create({ data: input, select: { id: true } });
}

export async function updateProduct(id: string, input: ProductInput) {
  return prisma.product.update({ where: { id }, data: input });
}

export async function toggleProductActive(id: string, active: boolean) {
  return prisma.product.update({ where: { id }, data: { active } });
}

/**
 * Permanently deletes a product and its variants.
 *
 * Existing orders that reference the product's variants are detached
 * (`variantId` → null) rather than deleted, so order history is preserved.
 * This is safe because orders keep denormalized product/color/size fields for
 * the mandatory 8-year retention (see the Order model in schema.prisma).
 * Runs in a transaction so a partial delete can never leave orphaned variants.
 */
export async function deleteProduct(id: string) {
  return prisma.$transaction(async (tx) => {
    const variants = await tx.variant.findMany({
      where: { productId: id },
      select: { id: true },
    });
    const variantIds = variants.map((v) => v.id);

    if (variantIds.length > 0) {
      await tx.order.updateMany({
        where: { variantId: { in: variantIds } },
        data: { variantId: null },
      });
      await tx.variant.deleteMany({ where: { productId: id } });
    }

    await tx.product.delete({ where: { id } });
  });
}

// ── Gallery ──────────────────────────────────────────────────────────────────

// Most extra photos a product page shows after the main one.
export const GALLERY_MAX_IMAGES = 12;

/**
 * Validates a gallery from the admin: an array of image URLs, each an https URL or a
 * site path (/images/...), at most GALLERY_MAX_IMAGES, no duplicates. Hungarian error.
 */
export function validateGalleryInput(
  raw: unknown,
): { ok: true; value: string[] } | { ok: false; error: string } {
  const images = (raw as { images?: unknown } | null)?.images;
  if (!Array.isArray(images)) return { ok: false, error: "Érvénytelen képlista." };
  const urls: string[] = [];
  for (const item of images) {
    const url = typeof item === "string" ? item.trim() : "";
    if (!/^https:\/\/\S+$/.test(url) && !/^\/images\/\S+$/.test(url)) {
      return { ok: false, error: "Érvénytelen kép URL." };
    }
    if (!urls.includes(url)) urls.push(url);
  }
  if (urls.length > GALLERY_MAX_IMAGES) {
    return { ok: false, error: `Legfeljebb ${GALLERY_MAX_IMAGES} galériakép lehet.` };
  }
  return { ok: true, value: urls };
}

export async function setProductGallery(id: string, images: string[]) {
  return prisma.product.update({
    where: { id },
    data: { galleryImages: images },
    select: { galleryImages: true },
  });
}

// ── Variants ─────────────────────────────────────────────────────────────────

export interface VariantInput {
  color: string;
  size: string;
  price: number; // HUF, integer; 0 = "árajánlat alapján" (order-form-only products only)
  stock: number; // integer >= 0
  weightGrams: number | null; // gross package weight; null → 500 g shipping fallback
}

// Thrown by createVariant/updateVariant when another variant of the same product
// already uses the given color+size combination. Callers map this to HTTP 409.
export const VARIANT_CONFLICT = "VARIANT_CONFLICT";

/**
 * Validates a raw request body into a VariantInput. Returns a user-facing
 * (Hungarian) error message on failure. Shared by the create + update routes.
 */
export function validateVariantInput(
  raw: unknown,
): { ok: true; value: VariantInput } | { ok: false; error: string } {
  const b = (raw ?? {}) as Record<string, unknown>;

  const color = typeof b.color === "string" ? b.color.trim() : "";
  const size = typeof b.size === "string" ? b.size.trim() : "";
  if (!color) return { ok: false, error: "A szín megadása kötelező." };
  if (!size) return { ok: false, error: "A méret megadása kötelező." };

  // 0 is allowed here and refused by variantProblem() unless the product is
  // order-form-only, where it means "árajánlat alapján".
  const price = Number(b.price);
  if (!Number.isInteger(price) || price < 0) {
    return { ok: false, error: "Az ár nem negatív egész szám legyen (Ft)." };
  }

  const stockRaw = b.stock;
  const stock =
    stockRaw === undefined || stockRaw === null || stockRaw === ""
      ? 0
      : Number(stockRaw);
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: "A készlet nem lehet negatív, egész szám legyen." };
  }

  let weightGrams: number | null = null;
  if (b.weightGrams !== undefined && b.weightGrams !== null && b.weightGrams !== "") {
    const w = Number(b.weightGrams);
    if (!Number.isInteger(w) || w <= 0) {
      return { ok: false, error: "A súly pozitív egész szám legyen (gramm)." };
    }
    weightGrams = w;
  }

  return { ok: true, value: { color, size, price, stock, weightGrams } };
}

/**
 * Checks a validated variant against its product. Hungarian error, or null when fine:
 * - a photo product's variant sizes must be template sizes (A4, A3…): the designer, the
 *   checkout and the production file look the size up there;
 * - a 0 Ft price ("árajánlat alapján") is only for order-form-only products, which are
 *   never sold online. A webshop product at 0 Ft would be given away at the checkout.
 */
export async function variantProblem(
  productId: string,
  input: Pick<VariantInput, "size" | "price">,
): Promise<string | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { mockupType: true, orderFormOnly: true },
  });
  if (input.price === 0 && !product?.orderFormOnly) {
    return "Az ár pozitív egész szám legyen (Ft). 0 Ft csak megrendelő lapos terméknél adható meg.";
  }
  return photoVariantSizeProblem(product?.mockupType, input.size);
}

/** True if the product has a 0 Ft ("árajánlat alapján") variant. */
export async function hasQuotePricedVariant(productId: string): Promise<boolean> {
  const count = await prisma.variant.count({ where: { productId, price: 0 } });
  return count > 0;
}

export async function getVariantById(variantId: string) {
  return prisma.variant.findUnique({ where: { id: variantId } });
}

// True if another variant of the product already uses this color+size.
async function variantComboExists(
  productId: string,
  color: string,
  size: string,
  excludeVariantId?: string,
) {
  const existing = await prisma.variant.findFirst({
    where: {
      productId,
      color,
      size,
      ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}),
    },
    select: { id: true },
  });
  return existing !== null;
}

export async function createVariant(productId: string, input: VariantInput) {
  if (await variantComboExists(productId, input.color, input.size)) {
    throw new Error(VARIANT_CONFLICT);
  }
  return prisma.variant.create({ data: { productId, ...input } });
}

export async function updateVariant(
  variantId: string,
  productId: string,
  input: VariantInput,
) {
  if (await variantComboExists(productId, input.color, input.size, variantId)) {
    throw new Error(VARIANT_CONFLICT);
  }
  return prisma.variant.update({ where: { id: variantId }, data: input });
}

/**
 * Sets (or clears) the storefront image for every variant of a given colour.
 * Colour images are managed per colour: all size variants of the same colour
 * share one image. Pass null to clear.
 */
export async function setColorImage(
  productId: string,
  color: string,
  imageUrl: string | null,
) {
  return prisma.variant.updateMany({
    where: { productId, color },
    data: { imageUrl },
  });
}

/**
 * Deletes a single variant. Orders referencing it are detached
 * (`variantId` → null) rather than deleted, preserving order history
 * (orders keep denormalized product fields — see deleteProduct / the Order model).
 */
export async function deleteVariant(variantId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.order.updateMany({
      where: { variantId },
      data: { variantId: null },
    });
    await tx.variant.delete({ where: { id: variantId } });
  });
}

export async function getAllProductSlugs() {
  const products = await prisma.product.findMany({
    where: { active: true, orderFormOnly: false },
    select: { slug: true },
  });
  return products.map((p) => ({ slug: p.slug }));
}
