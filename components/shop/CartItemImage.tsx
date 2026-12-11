"use client";

import { type ReactNode, useState } from "react";
import type { CartItem } from "@/lib/cart/cartStore";

// The picture of a cart line: the designed product as the customer saw it in the designer
// (previewUrl), else the product photo. A preview that no longer loads — the designs bucket
// expires files after 45 days — falls back to the photo instead of a broken image.
export default function CartItemImage({
  item,
  alt,
  fallback = null,
}: {
  item: Pick<CartItem, "previewUrl" | "imageUrl">;
  alt: string;
  // Shown when there is no picture at all.
  fallback?: ReactNode;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const src = (!previewFailed && item.previewUrl) || item.imageUrl;

  if (!src) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={src === item.previewUrl ? () => setPreviewFailed(true) : undefined}
      className="h-full w-full object-contain"
    />
  );
}
