import { notFound } from "next/navigation";
import { getProduct } from "@/lib/malfini/client";

// Checks that the product exists before loading.tsx's Suspense boundary starts the
// response: notFound() thrown from the page itself (inside that boundary) would go out
// with a 200 status, which search engines treat as a soft 404. The layout sits outside
// the boundary, so here it yields a real 404. getProduct reads the cached catalogue.
export default async function MalfiniProductLayout({
  params,
  children,
}: {
  params: { code: string };
  children: React.ReactNode;
}) {
  const product = await getProduct(params.code, "hu");
  if (!product) notFound();
  return children;
}
