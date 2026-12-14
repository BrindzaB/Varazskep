"use client";

import { useState } from "react";

interface Props {
  orderId: string;
  canNotify: boolean; // order is paid and not yet collected or cancelled
}

// Personal-pickup counterpart of ShipmentActions: instead of creating a Kvikk shipment,
// the admin emails the customer that the order is ready to collect at the shop.
export default function PickupReadyAction({ orderId, canNotify }: Props) {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleNotify() {
    if (
      !window.confirm(
        "Biztosan elküldöd a vásárlónak, hogy a rendelése átvehető az üzletben?"
      )
    ) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/pickup-ready`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Nem sikerült elküldeni az értesítést.");
        return;
      }
      setSent(true);
    } catch {
      setError("Hálózati hiba. Kérjük, próbálja újra.");
    } finally {
      setLoading(false);
    }
  }

  if (!canNotify) {
    return (
      <p className="text-sm text-gray-500">
        Személyes átvétel – csomagfeladás nem szükséges.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-gray-500">
        Személyes átvétel – csomagfeladás nem szükséges. Ha a termék elkészült,
        értesítsd a vásárlót.
      </p>
      <button
        onClick={handleNotify}
        disabled={loading}
        className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Küldés..." : "Átvehető – értesítés küldése"}
      </button>
      {sent && (
        <p className="text-sm text-green-700">Az értesítés elküldve.</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
