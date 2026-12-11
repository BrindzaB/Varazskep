// A designer link with a motif to place on the canvas when it opens (/designer?clipart=<id>).
// Client-safe: used by the product chooser on /designer and on /mintak.
export function withClipart(href: string, clipartId: string | null | undefined): string {
  if (!clipartId) return href;
  return `${href}${href.includes("?") ? "&" : "?"}clipart=${encodeURIComponent(clipartId)}`;
}
