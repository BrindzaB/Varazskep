"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LANDING_GENDERS,
  LANDING_LIMITS,
  type LandingCategoryKind,
  type LandingFaqItem,
  type LandingGender,
  type LandingHeroImage,
  type LandingPageInput,
} from "@/lib/landingPages";

export interface CategoryOption {
  kind: LandingCategoryKind;
  value: string;
  label: string;
}

interface Props {
  // Omitted when creating a new page.
  id?: string;
  initial: LandingPageInput;
  categoryOptions: CategoryOption[];
}

const INPUT =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900";
const LABEL = "mb-1 block text-sm font-medium text-gray-700";
const HINT = "mt-1 text-xs text-gray-500";

function Counter({ value, hint }: { value: string; hint: number }) {
  const over = value.length > hint;
  return (
    <span className={`text-xs ${over ? "text-amber-700" : "text-gray-400"}`}>
      {value.length} / {hint}
      {over ? " - a Google ennél többet levághat" : ""}
    </span>
  );
}

export default function LandingPageForm({ id, initial, categoryOptions }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<LandingPageInput>(initial);
  const [faq, setFaq] = useState<LandingFaqItem[]>(
    initial.faq.length > 0 ? initial.faq : [{ question: "", answer: "" }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  function set<K extends keyof LandingPageInput>(key: K, value: LandingPageInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setDone(false);
    setError(null);
  }

  const categoryKey = `${form.categoryKind}:${form.category}`;

  function setCategory(key: string) {
    const option = categoryOptions.find((o) => `${o.kind}:${o.value}` === key);
    if (!option) return;
    setForm((f) => ({
      ...f,
      categoryKind: option.kind,
      category: option.value,
      // Gender only narrows clothing.
      gender: option.kind === "malfini" ? f.gender : null,
    }));
    setDone(false);
  }

  function setFaqItem(i: number, field: keyof LandingFaqItem, value: string) {
    setFaq((items) => items.map((item, j) => (j === i ? { ...item, [field]: value } : item)));
    setDone(false);
  }

  function moveFaq(i: number, dir: -1 | 1) {
    setFaq((items) => {
      const j = i + dir;
      if (j < 0 || j >= items.length) return items;
      const next = [...items];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDone(false);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setImageError(null);
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/products/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setImageError(d.error ?? "A feltöltés nem sikerült.");
        return;
      }
      const { url } = (await res.json()) as { url: string };
      setForm((f) => ({ ...f, heroImages: [...f.heroImages, { url, caption: null }] }));
      setDone(false);
    } catch {
      setImageError("Hálózati hiba. Kérjük próbálja újra.");
    } finally {
      setUploadingImage(false);
    }
  }

  function setImages(update: (images: LandingHeroImage[]) => LandingHeroImage[]) {
    setForm((f) => ({ ...f, heroImages: update(f.heroImages) }));
    setDone(false);
  }

  function moveImage(i: number, dir: -1 | 1) {
    setImages((images) => {
      const j = i + dir;
      if (j < 0 || j >= images.length) return images;
      const next = [...images];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(id ? `/api/admin/landing-pages/${id}` : "/api/admin/landing-pages", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, faq }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Nem sikerült menteni.");
        return;
      }
      if (!id) {
        router.push(`/admin/landing-pages/${body.id}`);
        return;
      }
      setForm((f) => ({ ...f, slug: body.slug }));
      setDone(true);
      router.refresh();
    } catch {
      setError("Hálózati hiba - a mentés nem sikerült.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!id) return;
    if (!window.confirm(`Biztosan törlöd a(z) /${initial.slug} termékoldalt? Ez nem vonható vissza.`))
      return;
    const res = await fetch(`/api/admin/landing-pages/${id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/admin/landing-pages");
      router.refresh();
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Nem sikerült törölni.");
    }
  }

  const malfiniSelected = form.categoryKind === "malfini";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-gray-900">Oldal</h2>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => set("active", e.target.checked)}
            className="h-4 w-4"
          />
          <span>
            <span className="font-medium">Aktív</span> - megjelenik a webshopban és a
            sitemapban, és a főoldal kategória-csempéje ide mutat
          </span>
        </label>

        <div>
          <label className={LABEL} htmlFor="lp-slug">
            URL <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-1">
            <span className="text-sm text-gray-500">/</span>
            <input
              id="lp-slug"
              value={form.slug}
              onChange={(e) => set("slug", e.target.value)}
              placeholder="egyedi-polo"
              className={`${INPUT} font-mono`}
            />
          </div>
          <p className={HINT}>
            Kisbetű, szám, kötőjel, ékezet nélkül. Élesítés után ne változtasd: a régi
            címre mutató linkek és a Google-találat elvesznek.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={LABEL} htmlFor="lp-category">
              Termékek <span className="text-red-500">*</span>
            </label>
            <select
              id="lp-category"
              value={categoryKey}
              onChange={(e) => setCategory(e.target.value)}
              className={INPUT}
            >
              {categoryOptions.map((o) => (
                <option key={`${o.kind}:${o.value}`} value={`${o.kind}:${o.value}`}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="lp-gender">
              Kinek?
            </label>
            <select
              id="lp-gender"
              value={form.gender ?? ""}
              disabled={!malfiniSelected}
              onChange={(e) =>
                set("gender", e.target.value ? (e.target.value as LandingGender) : null)
              }
              className={`${INPUT} disabled:bg-gray-50 disabled:text-gray-400`}
            >
              <option value="">Mindenkinek</option>
              {LANDING_GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <p className={HINT}>Csak ruházatnál szűr.</p>
          </div>
        </div>

        <div>
          <label className={LABEL} htmlFor="lp-position">
            Sorrend
          </label>
          <input
            id="lp-position"
            type="number"
            value={form.position}
            onChange={(e) => set("position", Number.parseInt(e.target.value || "0", 10))}
            className={`${INPUT} max-w-[8rem]`}
          />
          <p className={HINT}>
            Ha egy kategóriának több termékoldala is van, a főoldali csempe a kisebb sorszámúra
            mutat.
          </p>
        </div>
      </section>

      <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-gray-900">Google-találat</h2>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label className={LABEL} htmlFor="lp-title">
              Cím a keresőben <span className="text-red-500">*</span>
            </label>
            <Counter value={form.metaTitle} hint={LANDING_LIMITS.titleHint} />
          </div>
          <input
            id="lp-title"
            value={form.metaTitle}
            onChange={(e) => set("metaTitle", e.target.value)}
            maxLength={LANDING_LIMITS.metaTitle}
            className={INPUT}
          />
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label className={LABEL} htmlFor="lp-desc">
              Leírás a keresőben <span className="text-red-500">*</span>
            </label>
            <Counter value={form.metaDescription} hint={LANDING_LIMITS.descriptionHint} />
          </div>
          <textarea
            id="lp-desc"
            rows={3}
            value={form.metaDescription}
            onChange={(e) => set("metaDescription", e.target.value)}
            maxLength={LANDING_LIMITS.metaDescription}
            className={INPUT}
          />
        </div>
      </section>

      <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-gray-900">Tartalom</h2>
        <div>
          <label className={LABEL} htmlFor="lp-heading">
            Főcím (H1) <span className="text-red-500">*</span>
          </label>
          <input
            id="lp-heading"
            value={form.heading}
            onChange={(e) => set("heading", e.target.value)}
            maxLength={LANDING_LIMITS.heading}
            className={INPUT}
          />
          <p className={HINT}>
            Egy szó vagy kifejezés kék kiemelést kap, ha két csillag közé írod, pl.
            „Egyedi *póló* saját mintával”.
          </p>
        </div>
        <div className="space-y-3">
          <div>
            <span className={LABEL}>Mockup képek</span>
            <p className={HINT}>
              A cím alatt lebegnek, négyzetesre vágva: az első nagyban középen, a többi
              kisebben oldalt. Az első kép látszik a megosztott linkeknél is. Legfeljebb {LANDING_LIMITS.heroImages} kép. PNG, JPG,
              WEBP vagy SVG, max. 5 MB, ajánlott legalább 1000×1000 px. A felirat a képen
              megjelenő fehér címke (nem kötelező).
            </p>
          </div>
          {form.heroImages.map((image, i) => (
            <div key={`${image.url}-${i}`} className="flex items-center gap-3 rounded-lg border border-gray-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt=""
                className="h-20 w-20 shrink-0 rounded-md bg-gray-50 object-cover"
              />
              <input
                value={image.caption ?? ""}
                onChange={(e) =>
                  setImages((images) =>
                    images.map((img, j) => (j === i ? { ...img, caption: e.target.value } : img)),
                  )
                }
                placeholder="Felirat, pl. Csapatnak, névvel, számmal"
                maxLength={LANDING_LIMITS.caption}
                aria-label={`${i + 1}. kép felirata`}
                className={INPUT}
              />
              <div className="flex shrink-0 items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => moveImage(i, -1)}
                  disabled={i === 0}
                  className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  aria-label="Előrébb"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => moveImage(i, 1)}
                  disabled={i === form.heroImages.length - 1}
                  className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  aria-label="Hátrébb"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => setImages((images) => images.filter((_, j) => j !== i))}
                  className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
                >
                  Törlés
                </button>
              </div>
            </div>
          ))}
          {form.heroImages.length < LANDING_LIMITS.heroImages && (
            <div className="flex items-center gap-2">
              <label
                className={`cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 ${
                  uploadingImage ? "pointer-events-none opacity-50" : ""
                }`}
              >
                + Kép feltöltése
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
              {uploadingImage && <span className="text-xs text-gray-400">Feltöltés…</span>}
            </div>
          )}
          {imageError && <p className="text-sm text-red-600">{imageError}</p>}
        </div>
        <div>
          <label className={LABEL} htmlFor="lp-intro">
            Bevezető szöveg <span className="text-red-500">*</span>
          </label>
          <textarea
            id="lp-intro"
            rows={14}
            value={form.intro}
            onChange={(e) => set("intro", e.target.value)}
            maxLength={LANDING_LIMITS.intro}
            className={`${INPUT} leading-relaxed`}
          />
          <div className="mt-1 space-y-1 text-xs text-gray-500">
            <p>
              Az <strong>első bekezdés</strong> a cím alá kerül. Ami utána jön, az a sötét
              dobozba, alcímenként egy oszlopba:
            </p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>„## Milyen pólókra nyomtatunk?” - alcím, új oszlopot kezd</li>
              <li>„- Malfini pólók: férfi, női és gyerek fazonban” - pipás pont</li>
              <li>„1. Válaszd ki: a pólót, a színt és a méretet” - számozott lépés</li>
              <li>A kettőspont előtti rész félkövér lesz. Bekezdéseket üres sor választ el.</li>
            </ul>
            <p>
              Rövid pontok olvashatóbbak, mint hosszú bekezdések (most:{" "}
              {form.intro.trim() ? form.intro.trim().split(/\s+/).length : 0} szó).
            </p>
          </div>
        </div>
        <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
          A sötét doboz alatt egy „Népszerű” termék-sor jelenik meg: azok a termékek, amelyeket a{" "}
          <Link href="/admin/products" className="underline hover:text-gray-900">
            Termékek
          </Link>{" "}
          oldalon népszerűnek jelöltél, és ebbe a kategóriába tartoznak. Ha egy sincs, a
          sor nem jelenik meg. Az oldal alján minden termékoldalon ott van a „Céges vagy
          csapatrendelés?” csempe a megrendelő laphoz.
        </p>
      </section>

      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">GYIK</h2>
          <p className={HINT}>Az oldal alján jelenik meg. Az üresen hagyott sorok nem mentődnek.</p>
        </div>
        {faq.map((item, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-gray-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-500">{i + 1}. kérdés</span>
              <div className="flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => moveFaq(i, -1)}
                  disabled={i === 0}
                  className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  aria-label="Feljebb"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveFaq(i, 1)}
                  disabled={i === faq.length - 1}
                  className="rounded px-2 py-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  aria-label="Lejjebb"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFaq((items) => items.filter((_, j) => j !== i));
                    setDone(false);
                  }}
                  className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
                >
                  Törlés
                </button>
              </div>
            </div>
            <input
              value={item.question}
              onChange={(e) => setFaqItem(i, "question", e.target.value)}
              placeholder="Kérdés"
              maxLength={LANDING_LIMITS.question}
              className={INPUT}
            />
            <textarea
              rows={3}
              value={item.answer}
              onChange={(e) => setFaqItem(i, "answer", e.target.value)}
              placeholder="Válasz"
              maxLength={LANDING_LIMITS.answer}
              className={INPUT}
            />
          </div>
        ))}
        {faq.length < LANDING_LIMITS.faqItems && (
          <button
            type="button"
            onClick={() => setFaq((items) => [...items, { question: "", answer: "" }])}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            + Kérdés hozzáadása
          </button>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Mentés…" : id ? "Mentés" : "Létrehozás"}
        </button>
        {id && form.active && (
          <Link
            href={`/${initial.slug}`}
            target="_blank"
            className="text-sm text-gray-600 underline hover:text-gray-900"
          >
            Megnyitás a webshopban ↗
          </Link>
        )}
        {done && <span className="text-sm text-green-700">Mentve.</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
        {id && (
          <button
            type="button"
            onClick={handleDelete}
            className="ml-auto rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            Termékoldal törlése
          </button>
        )}
      </div>
    </form>
  );
}
