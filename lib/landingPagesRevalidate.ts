import { revalidatePath } from "next/cache";

// After a landing page changes: its own URL (and the old one when the slug changed), the
// sitemap, and the product pages, whose category breadcrumb may now point elsewhere.
export function revalidateLandingPages(...slugs: (string | undefined)[]): void {
  Array.from(new Set(slugs.filter(Boolean))).forEach((slug) => revalidatePath(`/${slug}`));
  revalidatePath("/sitemap.xml");
  revalidatePath("/products", "layout");
}
