"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { isValidHungarianPhone } from "@/lib/utils/phone";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import ConsentCheckbox, { LegalLink } from "@/components/shop/ConsentCheckbox";
import { LEGAL_PAGES } from "@/lib/shop/legalPages";
import {
  fileExtension,
  ORDER_FORM_FILE_TYPES,
  ORDER_FORM_LIMITS,
  type OrderFormProduct,
  type OrderFormSubmission,
} from "@/lib/orderForm/types";

interface Props {
  products: OrderFormProduct[];
  /** Chosen in the first line on arrival (a home page "Egyedi rendelés" card). */
  initialProductKey?: string;
}

interface LineState {
  id: number;
  productKey: string;
  colorName: string;
  ref: string; // selected size
  quantity: string;
}

interface FileState {
  id: number;
  fileName: string;
  status: "uploading" | "done" | "error";
  path?: string;
  error?: string;
}

const ACCEPT = Object.keys(ORDER_FORM_FILE_TYPES)
  .map((ext) => `.${ext}`)
  .join(",");

let nextId = 1;
const emptyLine = (): LineState => ({
  id: nextId++,
  productKey: "",
  colorName: "",
  ref: "",
  quantity: "",
});

// The line fields for a chosen product, preselecting colour and size where there is
// only one choice.
function productChoice(product: OrderFormProduct | undefined) {
  const onlyColor = product?.colors.length === 1 ? product.colors[0] : undefined;
  return {
    productKey: product?.key ?? "",
    colorName: onlyColor?.name ?? "",
    ref: onlyColor?.sizes.length === 1 ? onlyColor.sizes[0].ref : "",
  };
}

// Order form (megrendelő lap): a quick request for larger, typically corporate orders,
// and the only way to order the order-form-only print products. No prices and no payment — the shop contacts the customer to agree the details.
export default function OrderForm({ products, initialProductKey }: Props) {
  const [fields, setFields] = useState({
    name: "",
    email: "",
    phone: "",
    note: "",
    termsAccepted: false,
    gdprConsent: false,
    website: "", // honeypot
  });
  const [lines, setLines] = useState<LineState[]>(() => {
    const initial = products.find((p) => p.key === initialProductKey);
    return [initial ? { ...emptyLine(), ...productChoice(initial) } : emptyLine()];
  });
  const [files, setFiles] = useState<FileState[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const groups = Array.from(new Set(products.map((p) => p.group)));
  const productOf = (key: string) => products.find((p) => p.key === key);

  // An edited field's error is cleared at once instead of lingering until the next submit.
  function clearError(key: string) {
    setErrors((e) => {
      if (!(key in e)) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }

  function setField<K extends keyof typeof fields>(
    key: K,
    value: (typeof fields)[K]
  ) {
    setFields((f) => ({ ...f, [key]: value }));
    clearError(key);
  }

  function updateLine(id: number, patch: Partial<LineState>) {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    clearError(`line-${id}`);
  }

  async function uploadFile(file: File, id: number) {
    const fail = (error: string) =>
      setFiles((fs) =>
        fs.map((f) => (f.id === id ? { ...f, status: "error", error } : f))
      );
    try {
      const res = await fetch("/api/order-form/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, size: file.size }),
      });
      const data = (await res.json()) as {
        path?: string;
        signedUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.path || !data.signedUrl) {
        fail(data.error ?? "A feltöltés nem sikerült.");
        return;
      }
      // Straight to storage — the file never passes through our server.
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", file);
      const put = await fetch(data.signedUrl, {
        method: "PUT",
        headers: { "x-upsert": "false" },
        body,
      });
      if (!put.ok) {
        fail("A feltöltés nem sikerült.");
        return;
      }
      setFiles((fs) =>
        fs.map((f) =>
          f.id === id ? { ...f, status: "done", path: data.path } : f
        )
      );
    } catch {
      fail("Hálózati hiba a feltöltés közben.");
    }
  }

  function handleFiles(selected: FileList | null) {
    if (!selected) return;
    const room = ORDER_FORM_LIMITS.maxAttachments - files.length;
    const accepted = Array.from(selected).slice(0, Math.max(0, room));
    const added: FileState[] = [];
    for (const file of accepted) {
      const id = nextId++;
      let error: string | undefined;
      if (!(fileExtension(file.name) in ORDER_FORM_FILE_TYPES)) {
        error = "Nem támogatott fájltípus.";
      } else if (file.size > ORDER_FORM_LIMITS.maxFileBytes) {
        error = "A fájl nagyobb 20 MB-nál.";
      }
      added.push({
        id,
        fileName: file.name,
        status: error ? "error" : "uploading",
        error,
      });
      if (!error) void uploadFile(file, id);
    }
    setFiles((fs) => [...fs, ...added]);
    clearError("files");
    if (fileInput.current) fileInput.current.value = "";
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!fields.name.trim()) e.name = "Add meg a neved.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))
      e.email = "Adj meg egy érvényes e-mail címet.";
    if (!isValidHungarianPhone(fields.phone))
      e.phone = "Adj meg egy érvényes magyar telefonszámot.";
    if (!fields.note.trim()) e.note = "Írd le a megrendelés részleteit.";
    if (!fields.termsAccepted)
      e.termsAccepted = "Az Általános Szerződési Feltételek elfogadása kötelező.";
    if (!fields.gdprConsent)
      e.gdprConsent = "Az adatkezelési hozzájárulás elfogadása kötelező.";
    for (const line of lines) {
      if (isBlank(line)) continue;
      const qty = Number(line.quantity);
      if (
        !line.ref ||
        !Number.isInteger(qty) ||
        qty < 1 ||
        qty > ORDER_FORM_LIMITS.maxQuantity
      ) {
        e[`line-${line.id}`] =
          "Válassz terméket, változatot, méretet, és adj meg darabszámot.";
      }
    }
    if (files.some((f) => f.status === "uploading"))
      e.files = "Várd meg, amíg a fájlok feltöltése befejeződik.";
    return e;
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setSubmitError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const payload: OrderFormSubmission = {
      name: fields.name,
      email: fields.email,
      phone: fields.phone,
      note: fields.note,
      termsAccepted: fields.termsAccepted,
      gdprConsent: fields.gdprConsent,
      website: fields.website,
      lines: lines
        .filter((l) => !isBlank(l))
        .map((l) => ({
          productKey: l.productKey,
          ref: l.ref,
          quantity: Number(l.quantity),
        })),
      attachments: files
        .filter((f) => f.status === "done" && f.path)
        .map((f) => ({ path: f.path!, fileName: f.fileName })),
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/order-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setSubmitError(data.error ?? "A beküldés nem sikerült.");
        return;
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Hálózati hiba. Kérjük, próbáld újra.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div
        className={`mx-auto flex max-w-2xl flex-col items-center rounded-3xl bg-white px-6 py-12 text-center sm:px-10 ${CARD_SHADOW}`}
      >
        <span className="grid h-16 w-16 place-items-center rounded-full bg-[#e7f6ee] text-[#1a8a4a]">
          <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h2 className="mt-5 text-2xl font-extrabold text-charcoal-dark">
          Köszönjük a megrendelésed!
        </h2>
        <p className="mt-2 text-muted">
          A visszaigazolást elküldtük a megadott e-mail címre. Hamarosan
          felvesszük veled a kapcsolatot a részletek, a végösszeg és az átvétel
          egyeztetése miatt.
        </p>
        <Link
          href="/products"
          className="mt-7 inline-flex h-12 items-center rounded-full bg-brand-blue px-7 text-[15px] font-bold text-white transition-[filter] hover:brightness-95"
        >
          Vissza a termékekhez
        </Link>
      </div>
    );
  }

  const uploading = files.some((f) => f.status === "uploading");

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 gap-5">
          {/* Contact */}
          <Section step={1} title="Kapcsolattartó">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  ["name", "Név", "text", "name", ""],
                  ["email", "E-mail cím", "email", "email", ""],
                  ["phone", "Telefonszám", "tel", "tel", "+36 20 123 4567"],
                ] as const
              ).map(([key, label, type, autoComplete, placeholder]) => (
                <div key={key} className={key === "name" ? "sm:col-span-2" : undefined}>
                  <FieldLabel htmlFor={key}>{label}</FieldLabel>
                  <input
                    id={key}
                    type={type}
                    autoComplete={autoComplete}
                    placeholder={placeholder || undefined}
                    value={fields[key]}
                    onChange={(e) => setField(key, e.target.value)}
                    aria-invalid={!!errors[key]}
                    className={controlClass(errors[key])}
                  />
                  {errors[key] && <FieldError>{errors[key]}</FieldError>}
                </div>
              ))}
            </div>
            {/* Honeypot — hidden from people, filled by bots */}
            <div className="absolute -left-[10000px]" aria-hidden="true">
              <label htmlFor="website">Weboldal</label>
              <input
                id="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={fields.website}
                onChange={(e) => setField("website", e.target.value)}
              />
            </div>
          </Section>

          {/* Products */}
          <Section step={2} title="Termékek">
            <p className="-mt-2 mb-4 text-[13px] text-muted">
              Válaszd ki a termékeket színnel vagy típussal, mérettel és darabszámmal.
              Több méret vagy szín esetén adj hozzá új sort. „Egyedi méret” esetén a
              pontos méretet a megrendelés szövegében add meg. Ha a kívánt termék nem
              szerepel a listában, írd le ugyanott.
            </p>

            <div className="grid gap-3">
              {lines.map((line, index) => {
                const product = productOf(line.productKey);
                const color = product?.colors.find((c) => c.name === line.colorName);
                const error = errors[`line-${line.id}`];
                return (
                  <div key={line.id} className="rounded-2xl bg-surface p-3 sm:p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-[13px] font-bold text-charcoal-dark">
                        {index + 1}. tétel
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((ls) =>
                            ls.length === 1
                              ? [emptyLine()]
                              : ls.filter((l) => l.id !== line.id)
                          )
                        }
                        className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-[#fde8e8] hover:text-error"
                        aria-label={`${index + 1}. tétel törlése`}
                        title="Sor törlése"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                          <path d="M9 3h6l1 2h4v2H4V5h4Zm-3 6h12l-1 12H7Z" fill="currentColor" />
                        </svg>
                      </button>
                    </div>
                    <div
                      className={`grid grid-cols-2 gap-3 ${
                        product?.optionHidden
                          ? "sm:grid-cols-[minmax(0,3.3fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
                          : "sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <FieldLabel small>Termék</FieldLabel>
                        <Select
                          value={line.productKey}
                          error={error}
                          onChange={(value) =>
                            updateLine(line.id, {
                              ...productChoice(productOf(value)),
                              productKey: value,
                            })
                          }
                        >
                          <option value="">Válassz…</option>
                          {groups.map((group) => (
                            <optgroup key={group} label={group}>
                              {products
                                .filter((p) => p.group === group)
                                .map((p) => (
                                  <option key={p.key} value={p.key}>
                                    {p.name}
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                        </Select>
                      </div>
                      {/* A single type ("Alap") is preselected and not shown. */}
                      {!product?.optionHidden && (
                        <div className="col-span-2 sm:col-span-1">
                          <FieldLabel small>{product?.optionLabel ?? "Szín"}</FieldLabel>
                          <Select
                            value={line.colorName}
                            disabled={!product}
                            error={error}
                            onChange={(value) => {
                              const next = product?.colors.find((c) => c.name === value);
                              updateLine(line.id, {
                                colorName: value,
                                ref: next?.sizes.length === 1 ? next.sizes[0].ref : "",
                              });
                            }}
                          >
                            <option value="">Válassz…</option>
                            {product?.colors.map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                      <div>
                        <FieldLabel small>Méret</FieldLabel>
                        <Select
                          value={line.ref}
                          disabled={!color}
                          error={error}
                          onChange={(value) => updateLine(line.id, { ref: value })}
                        >
                          <option value="">Válassz…</option>
                          {color?.sizes.map((s) => (
                            <option key={s.ref} value={s.ref}>
                              {s.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <FieldLabel small>Darab</FieldLabel>
                        <input
                          type="number"
                          min={1}
                          max={ORDER_FORM_LIMITS.maxQuantity}
                          inputMode="numeric"
                          value={line.quantity}
                          onChange={(e) => updateLine(line.id, { quantity: e.target.value })}
                          aria-label={`${index + 1}. tétel darabszáma`}
                          className={controlClass(error, true)}
                        />
                      </div>
                    </div>
                    {error && <FieldError>{error}</FieldError>}
                  </div>
                );
              })}
            </div>

            {lines.length < ORDER_FORM_LIMITS.maxLines && (
              <button
                type="button"
                onClick={() => setLines((ls) => [...ls, emptyLine()])}
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-[#ececef]"
              >
                <span aria-hidden="true" className="text-lg leading-none">+</span>
                Új sor
              </button>
            )}
          </Section>

          {/* Note + files */}
          <Section step={3} title="Megrendelés részletei">
            <FieldLabel htmlFor="note">Megrendelés szövege</FieldLabel>
            <textarea
              id="note"
              rows={6}
              maxLength={ORDER_FORM_LIMITS.maxNoteLength}
              value={fields.note}
              onChange={(e) => setField("note", e.target.value)}
              placeholder="Pl. a minta helye és mérete (elöl / hátul), a felirat szövege, határidő, átvétel módja…"
              aria-invalid={!!errors.note}
              className={`${controlClass(errors.note)} h-auto py-3 leading-relaxed`}
            />
            {errors.note && <FieldError>{errors.note}</FieldError>}

            <p className="mb-1.5 mt-6 text-[13px] font-semibold text-charcoal-dark">
              Minta, logó feltöltése
            </p>

            {files.length > 0 && (
              <ul className="mb-3 grid gap-2">
                {files.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface py-2 pl-4 pr-2 text-sm"
                  >
                    <span className="min-w-0 truncate font-medium text-charcoal-dark">{f.fileName}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {f.status === "uploading" && (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-muted">
                          Feltöltés…
                        </span>
                      )}
                      {f.status === "done" && (
                        <span className="rounded-full bg-[#e7f6ee] px-2.5 py-0.5 text-xs font-semibold text-[#1a8a4a]">
                          Feltöltve
                        </span>
                      )}
                      {f.status === "error" && (
                        <span className="rounded-full bg-[#fde8e8] px-2.5 py-0.5 text-xs font-semibold text-error">
                          {f.error}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setFiles((fs) => fs.filter((x) => x.id !== f.id))}
                        className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-white hover:text-charcoal-dark"
                        aria-label={`${f.fileName} eltávolítása`}
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {files.length < ORDER_FORM_LIMITS.maxAttachments && (
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFiles(e.dataTransfer.files);
                }}
                className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                  dragOver
                    ? "border-brand-blue bg-brand-blue/5"
                    : "border-border-light hover:border-brand-blue/60"
                }`}
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-surface text-brand-blue">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                    <path d="M12 3l5 5h-3v6h-4V8H7Zm-7 14h14v4H5Z" fill="currentColor" />
                  </svg>
                </span>
                <span className="mt-3 text-sm font-bold text-charcoal-dark">
                  Húzd ide a fájlokat, vagy{" "}
                  <span className="text-brand-blue">válassz a gépedről</span>
                </span>
                <span className="mt-1 text-xs text-muted">
                  PNG, JPG, WebP, PDF, SVG, AI vagy EPS · fájlonként max. 20 MB ·
                  legfeljebb {ORDER_FORM_LIMITS.maxAttachments} fájl
                </span>
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  accept={ACCEPT}
                  onChange={(e) => handleFiles(e.target.files)}
                  className="sr-only"
                />
              </label>
            )}
            {errors.files && <FieldError>{errors.files}</FieldError>}
          </Section>
        </div>

        {/* Right: how it works, consent and the send button */}
        <aside className={`rounded-3xl bg-white p-5 sm:p-6 lg:sticky lg:top-[97px] ${CARD_SHADOW}`}>
          <h2 className="text-lg font-extrabold text-charcoal-dark">Hogyan működik?</h2>
          <ol className="mt-4 grid gap-3.5">
            {[
              ["Elküldöd a megrendelést", "A termékekkel, darabszámokkal és a mintával."],
              ["Felvesszük veled a kapcsolatot", "Egyeztetjük az árat, a határidőt és az átvételt."],
              ["Gyártjuk és átadjuk", "Fizetni csak az egyeztetés után kell, most nem."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-surface text-[13px] font-bold text-brand-blue">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-charcoal-dark">{title}</span>
                  <span className="block text-[13px] text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-6 space-y-3">
            <ConsentCheckbox
              name="termsAccepted"
              checked={fields.termsAccepted}
              onChange={(e) => setField("termsAccepted", e.target.checked)}
              error={errors.termsAccepted}
            >
              Elolvastam és elfogadom az{" "}
              <LegalLink page={LEGAL_PAGES.terms}>Általános Szerződési Feltételeket</LegalLink>.
            </ConsentCheckbox>
            <ConsentCheckbox
              name="gdprConsent"
              checked={fields.gdprConsent}
              onChange={(e) => setField("gdprConsent", e.target.checked)}
              error={errors.gdprConsent}
            >
              Elfogadom az{" "}
              <LegalLink page={LEGAL_PAGES.privacy}>adatkezelési tájékoztatót</LegalLink>, és
              hozzájárulok személyes adataim megrendelés teljesítéséhez szükséges kezeléséhez.
            </ConsentCheckbox>
          </div>

          {submitError && (
            <p className="mt-4 rounded-2xl bg-[#fde8e8] px-4 py-3 text-sm text-error">{submitError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 flex h-[52px] w-full items-center justify-center rounded-full bg-brand-blue px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100"
          >
            {submitting ? "Küldés…" : uploading ? "Feltöltés folyamatban…" : "Megrendelés elküldése"}
          </button>
        </aside>
      </div>
    </form>
  );
}

function isBlank(line: LineState): boolean {
  return !line.productKey && !line.quantity;
}

// ── Building blocks (the checkout's look) ────────────────────────────────────────

// Grey, borderless control that turns white with a soft blue ring on focus. `onGrey`
// is for controls inside a grey line box: they start white instead.
function controlClass(error?: string, onGrey = false): string {
  const idle = onGrey ? "border-transparent bg-white" : "border-transparent bg-surface";
  return `h-12 w-full rounded-xl border px-4 text-base text-charcoal-dark transition-[background-color,border-color,box-shadow] placeholder:text-muted/70 focus:bg-white focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
    error
      ? "border-error bg-white focus:ring-error/15"
      : `${idle} focus:border-brand-blue focus:ring-brand-blue/15`
  }`;
}

function Section({
  step,
  title,
  children,
}: {
  step: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={`relative min-w-0 rounded-3xl bg-white p-5 sm:p-7 ${CARD_SHADOW}`}>
      <legend className="float-left mb-5 flex w-full items-center gap-3">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-brand-blue text-[13px] font-bold text-white">
          {step}
        </span>
        <span className="text-lg font-extrabold text-charcoal-dark">{title}</span>
      </legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function FieldLabel({
  htmlFor,
  small = false,
  children,
}: {
  htmlFor?: string;
  small?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-1.5 block font-semibold ${small ? "text-xs text-muted" : "text-[13px] text-charcoal-dark"}`}
    >
      {children}
    </label>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="mt-1.5 text-[13px] text-error">{children}</p>;
}

// A native select dressed as the white line-box control, with its own chevron.
function Select({
  value,
  disabled,
  error,
  onChange,
  children,
}: {
  value: string;
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        className={`${controlClass(error, true)} appearance-none pr-10`}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
