"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface MalfiniSyncRunView {
  startedAt: string; // ISO
  finishedAt: string | null;
  ok: boolean | null;
  trigger: string;
  message: string | null;
}

interface Props {
  lastRun: MalfiniSyncRunView | null;
}

const TIME_FORMAT = new Intl.DateTimeFormat("hu-HU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Budapest",
});

function statusLine(run: MalfiniSyncRunView | null): { text: string; tone: string } {
  if (!run) return { text: "Még nem futott szinkronizálás.", tone: "text-amber-700" };
  const when = TIME_FORMAT.format(new Date(run.startedAt));
  const who = run.trigger === "cron" ? "automatikus" : "kézi";
  if (!run.finishedAt) return { text: `Fut (${who}, indítva: ${when})…`, tone: "text-gray-600" };
  if (run.ok) return { text: `Utoljára: ${when} (${who}) – ${run.message ?? "sikeres"}`, tone: "text-gray-600" };
  return { text: `Hiba ${when} (${who}): ${run.message ?? "ismeretlen hiba"}`, tone: "text-red-700" };
}

// Status of the Malfini catalogue copy, and a button that runs the sync now (lib/malfini/sync.ts).
export default function MalfiniSyncPanel({ lastRun }: Props) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleSync() {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/malfini-sync", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      setResult(data.message ?? data.error ?? `Hiba (${res.status}).`);
      router.refresh();
    } catch {
      setResult("Hálózati hiba. Kérjük, próbáld újra.");
    } finally {
      setRunning(false);
    }
  }

  const status = statusLine(lastRun);

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div className="min-w-0 text-sm">
        <p className="font-medium text-gray-900">Malfini adatok szinkronizálása</p>
        <p className={`mt-0.5 ${status.tone}`}>{status.text}</p>
        {result && <p className="mt-0.5 text-gray-900">{result}</p>}
        <p className="mt-0.5 text-xs text-gray-500">
          Naponta egyszer automatikusan fut (termékek, beszerzési árak, készlet).
        </p>
      </div>
      <button
        type="button"
        onClick={handleSync}
        disabled={running}
        className="shrink-0 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {running ? "Szinkronizálás… (kb. 1 perc)" : "Szinkronizálás most"}
      </button>
    </div>
  );
}
