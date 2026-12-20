"use client";

import { useState } from "react";
import { TrashIcon } from "@/components/admin/icons";

interface Props {
  productId: string;
  initialImages: string[];
  // Most photos allowed (GALLERY_MAX_IMAGES in lib/services/product.ts).
  maxImages: number;
}

// Extra product-page photos for a local product, shown as thumbnails after the main
// photo (like the front / back / side views of the Malfini garments). Every change is
// saved at once: upload, remove and reorder.
export default function GalleryManager({ productId, initialImages, maxImages }: Props) {
  const [images, setImages] = useState<string[]>(initialImages);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: string[]): Promise<boolean> {
    const res = await fetch(`/api/admin/products/${productId}/gallery`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: next }),
    });
    if (!res.ok) {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setError(d.error ?? "A galéria mentése nem sikerült.");
      return false;
    }
    setImages(next);
    return true;
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch {
      setError("Hálózati hiba. Kérjük próbálja újra.");
    } finally {
      setBusy(false);
    }
  }

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = maxImages - images.length;
    if (files.length > room) {
      setError(`Legfeljebb ${maxImages} galériakép lehet (még ${Math.max(room, 0)} fér).`);
      return;
    }
    void run(async () => {
      const uploaded: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const up = await fetch("/api/admin/products/upload", { method: "POST", body: fd });
        if (!up.ok) {
          const d = (await up.json().catch(() => ({}))) as { error?: string };
          setError(`${file.name}: ${d.error ?? "a feltöltés nem sikerült."}`);
          break;
        }
        uploaded.push(((await up.json()) as { url: string }).url);
      }
      // Keep the ones that did upload, even if a later file failed.
      if (uploaded.length > 0) await save([...images, ...uploaded]);
    });
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    void run(async () => {
      await save(next);
    });
  }

  function remove(index: number) {
    if (!window.confirm("Eltávolítod ezt a képet a galériából?")) return;
    void run(async () => {
      await save(images.filter((_, i) => i !== index));
    });
  }

  const arrowCls =
    "rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      {images.length === 0 ? (
        <p className="mb-3 text-sm text-gray-400">Még nincs galériakép.</p>
      ) : (
        <ol className="mb-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((url, i) => (
            <li key={url} className="rounded-lg border border-gray-200 bg-white p-1.5">
              <div className="aspect-square overflow-hidden rounded-md bg-gray-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Galériakép ${i + 1}`} className="h-full w-full object-cover" />
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="pl-1 text-xs text-gray-500">{i + 2}.</span>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={busy || i === 0}
                    aria-label="Előrébb"
                    title="Előrébb"
                    className={arrowCls}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={busy || i === images.length - 1}
                    aria-label="Hátrébb"
                    title="Hátrébb"
                    className={arrowCls}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={busy}
                    aria-label="Kép eltávolítása"
                    title="Eltávolítás"
                    className="rounded p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <label
        className={`inline-flex cursor-pointer items-center rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 ${
          busy || images.length >= maxImages ? "pointer-events-none opacity-50" : ""
        }`}
      >
        {busy ? "Mentés…" : "+ Képek feltöltése"}
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleUpload}
        />
      </label>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
