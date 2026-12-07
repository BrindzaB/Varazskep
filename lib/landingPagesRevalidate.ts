import { revalidatePath } from "next/cache";

// After a landing page changes: its own URL (and the old one when the slug changed), the
// sitemap, and the home page, whose category tiles link to the active landing pages.
export function revalidateLandingPages(...slugs: (string | undefined)[]): void {
  Array.from(new Set(slugs.filter(Boolean))).forEach((slug) => revalidatePath(`/${slug}`));
  revalidatePath("/sitemap.xml");
  revalidatePath("/");
}
