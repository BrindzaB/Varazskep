import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/services/product";

// Checks that the product exists before loading.tsx's Suspense boundary starts the
// response: notFound() thrown from the page itself (inside that boundary) would go out
// with a 200 status, which search engines treat as a soft 404. The layout sits outside
// the boundary, so here it yields a real 404. The page repeats the lookup; the route is
// ISR-cached, so both run only when the page is (re)generated.
export default async function ProductLayout({
  params,
  children,
}: {
  params: { slug: string };
  children: React.ReactNode;
}) {
  const product = await getProductBySlug(params.slug);
  if (!product) notFound();
  return children;
}
