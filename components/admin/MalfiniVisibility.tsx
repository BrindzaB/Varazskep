"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Switches Malfini products on or off on the storefront (PUT /api/admin/malfini-visibility).
async function saveVisibility(codes: string[], shown: boolean): Promise<string | null> {
  try {
    const res = await fetch("/api/admin/malfini-visibility", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codes, shown }),
    });
    if (res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return data.error ?? `Hiba (${res.status}).`;
  } catch {
    return "Hálózati hiba. Kérjük, próbáld újra.";
  }
}

/** One product's on/off switch, for the catalogue table and the product page. */
export function MalfiniVisibilityToggle({
  code,
  name,
  shown: initialShown,
}: {
  code: string;
  name: string;
  shown: boolean;
}) {
  const router = useRouter();
  const [shown, setShown] = useState(initialShown);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !shown;
    setShown(next);
    setSaving(true);
    const error = await saveVisibility([code], next);
    setSaving(false);
    if (error) {
      setShown(!next);
      alert(error);
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      aria-label={`„${name}” megjelenítése a webshopon`}
      title={shown ? "Látszik a webshopon – kattints az elrejtéshez" : "Rejtett – kattints a megjelenítéshez"}
      onClick={toggle}
      disabled={saving}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
        shown ? "bg-green-600" : "bg-gray-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          shown ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

/** Switches every product of the current (filtered) list on or off at once. */
export function MalfiniVisibilityBulk({
  codes,
  shownCount,
}: {
  codes: string[];
  shownCount: number;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function apply(shown: boolean) {
    const verb = shown ? "megjeleníted" : "elrejted";
    if (!window.confirm(`Biztosan ${verb} a listában szereplő mind a ${codes.length} terméket?`)) {
      return;
    }
    setSaving(true);
    const error = await saveVisibility(codes, shown);
    setSaving(false);
    if (error) {
      alert(error);
      return;
    }
    router.refresh();
  }

  if (codes.length === 0) return null;
  const buttonClass =
    "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-gray-600">
        {shownCount} / {codes.length} látszik a webshopon
      </span>
      <button
        type="button"
        onClick={() => apply(true)}
        disabled={saving || shownCount === codes.length}
        className={buttonClass}
      >
        Mind megjelenítése
      </button>
      <button
        type="button"
        onClick={() => apply(false)}
        disabled={saving || shownCount === 0}
        className={buttonClass}
      >
        Mind elrejtése
      </button>
    </div>
  );
}
