import { revalidatePath } from "next/cache";

// The storefront pages (Termékek, product pages, landing pages, home) are cached and
// rebuilt on demand rather than every few minutes. Call this after any change they show:
// the Malfini sync, prices (settings and overrides), and local products.
// "/" with "layout" covers every page under the root layout; the sitemap is a route of
// its own and lists the Malfini and local products.
export function revalidateStorefront(): void {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}
