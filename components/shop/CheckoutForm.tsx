"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCartStore, itemKey, isCustomItem } from "@/lib/cart/cartStore";
import { formatHuf } from "@/lib/utils/format";
import { cartItemToTracked } from "@/lib/analytics/items";
import { trackBeginCheckout } from "@/lib/analytics/track";
import CartItemImage from "@/components/shop/CartItemImage";
import ConsentCheckbox, { LegalLink } from "@/components/shop/ConsentCheckbox";
import WithdrawalNotice from "@/components/shop/WithdrawalNotice";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { isValidHungarianPhone } from "@/lib/utils/phone";
import { LEGAL_PAGES } from "@/lib/shop/legalPages";
import KvikkMapWidget, {
  type KvikkPointOption,
} from "@/components/shop/KvikkMapWidget";
import type { KvikkMapPoint } from "@/lib/kvikk/types";
import {
  validateBillingRequest,
  type BillingRequest,
  type BillingType,
} from "@/lib/checkout/billing";
import {
  STORE_ADDRESS,
  STORE_ADDRESS_NOTE,
  STORE_HOURS_LINES,
  STORE_ORDER_ADDRESS,
} from "@/lib/shop/storeInfo";

// home / point go through Kvikk (priced by the quote route); pickup is free at the shop.
type DeliveryMode = "home" | "point" | "pickup";

interface HomeQuote {
  courier: string;
  label: string;
  grossHuf: number;
}

interface PointQuote {
  courier: string;
  mapType: string;
  deliveryPointType: string;
  label: string;
  grossHuf: number;
}

interface QuoteResponse {
  totalWeightGrams: number;
  home: HomeQuote[];
  points: PointQuote[];
}

interface SelectedPoint {
  point: KvikkMapPoint;
  deliveryPointType: string;
  grossHuf: number;
}

interface FormFields {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  // Billing (invoice) data
  billingType: BillingType;
  companyName: string;
  taxNumber: string;
  billingSameAsShipping: boolean; // home delivery only
  billingAddress: string;
  billingCity: string;
  billingPostalCode: string;
  termsAccepted: boolean;
  gdprConsent: boolean;
}

const EMPTY_FORM: FormFields = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  billingType: "PRIVATE",
  companyName: "",
  taxNumber: "",
  billingSameAsShipping: true,
  billingAddress: "",
  billingCity: "",
  billingPostalCode: "",
  termsAccepted: false,
  gdprConsent: false,
};

interface FieldError {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  companyName?: string;
  taxNumber?: string;
  billingAddress?: string;
  billingCity?: string;
  billingPostalCode?: string;
  termsAccepted?: string;
  gdprConsent?: string;
  shipping?: string;
}

// The billing part of the form as the checkout route expects it.
function toBillingRequest(fields: FormFields, mode: DeliveryMode): BillingRequest {
  const sameAsShipping = mode === "home" && fields.billingSameAsShipping;
  return {
    type: fields.billingType,
    ...(fields.billingType === "COMPANY"
      ? {
          companyName: fields.companyName.trim(),
          taxNumber: fields.taxNumber.trim(),
        }
      : {}),
    address: sameAsShipping
      ? null
      : {
          address: fields.billingAddress.trim(),
          city: fields.billingCity.trim(),
          postalCode: fields.billingPostalCode.trim(),
        },
  };
}

function validate(
  fields: FormFields,
  mode: DeliveryMode,
  selectedHomeCourier: string | null,
  selectedPoint: SelectedPoint | null
): FieldError {
  const errors: FieldError = {};
  if (!fields.name.trim()) errors.name = "A név megadása kötelező.";
  if (!fields.email.trim()) {
    errors.email = "Az e-mail cím megadása kötelező.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.email = "Érvénytelen e-mail cím.";
  }

  // Phone is required AND must be a valid Hungarian number — Kvikk needs it to create the
  // shipment, and rejects a malformed number only at label time (after the order is paid).
  if (!fields.phone.trim()) {
    errors.phone = "A telefonszám megadása kötelező.";
  } else if (!isValidHungarianPhone(fields.phone)) {
    errors.phone =
      "Érvénytelen telefonszám. Adjon meg magyar számot, pl. +36 20 123 4567.";
  }

  if (mode === "home") {
    if (!selectedHomeCourier) errors.shipping = "Válasszon futárszolgálatot.";
    if (!fields.address.trim()) errors.address = "A cím megadása kötelező.";
    if (!fields.city.trim()) errors.city = "A város megadása kötelező.";
    if (!fields.postalCode.trim()) {
      errors.postalCode = "Az irányítószám megadása kötelező.";
    } else if (!/^\d{4}$/.test(fields.postalCode.trim())) {
      errors.postalCode = "Az irányítószám 4 számjegyből áll.";
    }
  } else if (mode === "point" && !selectedPoint) {
    errors.shipping = "Válasszon átvételi pontot.";
  }

  const billingErrors = validateBillingRequest(
    toBillingRequest(fields, mode),
    mode === "home"
  );
  if (billingErrors.companyName) errors.companyName = billingErrors.companyName;
  if (billingErrors.taxNumber) errors.taxNumber = billingErrors.taxNumber;
  if (billingErrors.address) errors.billingAddress = billingErrors.address;
  if (billingErrors.city) errors.billingCity = billingErrors.city;
  if (billingErrors.postalCode)
    errors.billingPostalCode = billingErrors.postalCode;

  if (!fields.termsAccepted) {
    errors.termsAccepted =
      "Az Általános Szerződési Feltételek elfogadása kötelező a rendelés leadásához.";
  }
  if (!fields.gdprConsent) {
    errors.gdprConsent =
      "Az adatkezelési hozzájárulás elfogadása kötelező a rendelés leadásához.";
  }
  return errors;
}

export default function CheckoutForm() {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  // Which withdrawal rules apply to this cart (custom lines: none; blank lines: 14 days).
  const hasCustomItems = useCartStore((state) => state.items.some(isCustomItem));
  const hasBlankItems = useCartStore((state) => state.items.some((i) => !isCustomItem(i)));
  const itemsTotal = useCartStore((state) =>
    state.items.reduce(
      (sum, i) => sum + (i.price + (i.printFee ?? 0)) * i.quantity,
      0
    )
  );

  const [fields, setFields] = useState<FormFields>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldError>({});
  const [submitting, setSubmitting] = useState(false);
  // begin_checkout is reported once per visit to the form, not again on a retry.
  const checkoutTracked = useRef(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [quotes, setQuotes] = useState<QuoteResponse | null>(null);
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [mode, setMode] = useState<DeliveryMode>("home");
  const [selectedHomeCourier, setSelectedHomeCourier] = useState<string | null>(
    null
  );
  const [selectedPoint, setSelectedPoint] = useState<SelectedPoint | null>(
    null
  );

  // Fetch shipping quotes for the current cart (weights + prices resolved server-side).
  useEffect(() => {
    if (items.length === 0) {
      setQuotesLoading(false);
      return;
    }
    let cancelled = false;
    setQuotesLoading(true);
    setQuoteError(null);
    fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("quote failed");
        return (await res.json()) as QuoteResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setQuotes(data);
        // Preselect the first home courier for convenience.
        setSelectedHomeCourier((prev) => prev ?? data.home[0]?.courier ?? null);
      })
      .catch(() => {
        if (!cancelled)
          setQuoteError("Nem sikerült lekérni a szállítási díjakat.");
      })
      .finally(() => {
        if (!cancelled) setQuotesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [items]);

  const shippingCost =
    mode === "home"
      ? (quotes?.home.find((h) => h.courier === selectedHomeCourier)
          ?.grossHuf ?? 0)
      : mode === "point"
        ? (selectedPoint?.grossHuf ?? 0)
        : 0; // personal pickup is free
  const grandTotal = itemsTotal + shippingCost;

  const pointOptions: KvikkPointOption[] = (quotes?.points ?? []).map((p) => ({
    courier: p.courier,
    mapType: p.mapType,
    priceHuf: p.grossHuf,
  }));

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = e.target;
    setFields((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function handleModeChange(next: DeliveryMode) {
    setMode(next);
    setErrors((prev) => ({
      ...prev,
      shipping: undefined,
      address: undefined,
      city: undefined,
      postalCode: undefined,
      billingAddress: undefined,
    }));
  }

  function handleBillingTypeChange(next: BillingType) {
    setFields((prev) => ({ ...prev, billingType: next }));
    setErrors((prev) => ({
      ...prev,
      companyName: undefined,
      taxNumber: undefined,
    }));
  }

  // Map widget selection → resolve its price + deliveryPointType from our quotes.
  function handlePointSelect(point: KvikkMapPoint) {
    const match = quotes?.points.find(
      (p) => p.courier === point.courier && p.mapType === point.type
    );
    if (!match) {
      setErrors((prev) => ({
        ...prev,
        shipping: "Ez az átvételi pont jelenleg nem választható.",
      }));
      return;
    }
    setSelectedPoint({
      point,
      deliveryPointType: match.deliveryPointType,
      grossHuf: match.grossHuf,
    });
    setErrors((prev) => ({ ...prev, shipping: undefined }));
  }

  function handlePointFallback() {
    setErrors((prev) => ({
      ...prev,
      shipping:
        "A térkép jelenleg nem elérhető. Kérjük, válasszon házhozszállítást.",
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationErrors = validate(
      fields,
      mode,
      selectedHomeCourier,
      selectedPoint
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    // Sent before the Stripe call, not after it: the redirect to Stripe follows the
    // response at once and could cut the request off.
    if (!checkoutTracked.current) {
      checkoutTracked.current = true;
      trackBeginCheckout(items.map(cartItemToTracked));
    }

    // For a pickup the server stores the shop's address regardless; sent for shape only.
    const shippingAddress =
      mode === "pickup"
        ? STORE_ORDER_ADDRESS
        : mode === "point" && selectedPoint
        ? {
            address: selectedPoint.point.addr,
            city: selectedPoint.point.city,
            postalCode: selectedPoint.point.zip,
            country: selectedPoint.point.country || "HU",
          }
        : {
            address: fields.address.trim(),
            city: fields.city.trim(),
            postalCode: fields.postalCode.trim(),
            country: "HU",
          };

    const shipping =
      mode === "pickup"
        ? { deliveryType: "PERSONAL_PICKUP" as const, cost: 0 }
        : mode === "point" && selectedPoint
        ? {
            deliveryType: "DELIVERY_POINT" as const,
            courier: selectedPoint.point.courier,
            cost: selectedPoint.grossHuf,
            deliveryPointType: selectedPoint.deliveryPointType,
            deliveryPointId: selectedPoint.point.id,
            pointName: selectedPoint.point.name,
            pointAddress: `${selectedPoint.point.zip} ${selectedPoint.point.city}, ${selectedPoint.point.addr}`,
          }
        : {
            deliveryType: "HOME_DELIVERY" as const,
            courier: selectedHomeCourier,
            cost: shippingCost,
          };

    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          customer: {
            name: fields.name.trim(),
            email: fields.email.trim(),
            phone: fields.phone.trim(),
            shippingAddress,
          },
          shipping,
          billing: toBillingRequest(fields, mode),
          termsAccepted: fields.termsAccepted,
          gdprConsent: fields.gdprConsent,
        }),
      });

      if (!res.ok) {
        setServerError(
          "Hiba történt a fizetés elindításakor. Kérjük, próbálja újra."
        );
        return;
      }

      const { url } = (await res.json()) as { url: string };
      router.push(url);
    } catch {
      setServerError(
        "Hiba történt a fizetés elindításakor. Kérjük, próbálja újra."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const selectedMethodLabel =
    mode === "pickup"
      ? "Személyes átvétel"
      : mode === "home"
      ? (quotes?.home.find((h) => h.courier === selectedHomeCourier)?.label ??
        "Házhozszállítás")
      : selectedPoint
        ? (quotes?.points.find(
            (p) =>
              p.courier === selectedPoint.point.courier &&
              p.mapType === selectedPoint.point.type
          )?.label ?? "Átvételi pont")
        : "Átvételi pont";

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: the form, one card per step */}
        <div className="grid min-w-0 gap-5">
          <Section step={1} title="Személyes adatok">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field
                  label="Teljes név"
                  name="name"
                  type="text"
                  value={fields.name}
                  error={errors.name}
                  autoComplete="name"
                  onChange={handleChange}
                />
              </div>
              <Field
                label="E-mail cím"
                name="email"
                type="email"
                value={fields.email}
                error={errors.email}
                autoComplete="email"
                onChange={handleChange}
              />
              <Field
                label="Telefonszám"
                name="phone"
                type="tel"
                value={fields.phone}
                error={errors.phone}
                autoComplete="tel"
                placeholder="+36 20 123 4567"
                onChange={handleChange}
              />
            </div>
          </Section>

          <Section step={2} title="Szállítási mód">
            <Segmented
              label="Szállítási mód"
              options={[
                // Soft hyphen: lets the long word break on narrow phones only.
                { value: "home", label: "Házhoz\u00ADszállítás" },
                { value: "point", label: "Átvételi pont" },
                { value: "pickup", label: "Személyes átvétel" },
              ]}
              value={mode}
              onChange={handleModeChange}
            />

            {/* Pickup: free, at the shop — needs no Kvikk quote, so it works even if
                pricing is down. */}
            {mode === "pickup" ? (
              <div className="mt-4 flex items-start justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 text-sm shadow-[inset_0_0_0_2px_#0fa0e4]">
                <div className="min-w-0">
                  <p className="font-semibold text-charcoal-dark">
                    Varázskép üzlet ({STORE_ADDRESS_NOTE})
                  </p>
                  <p className="mt-0.5 text-muted">{STORE_ADDRESS}</p>
                  {STORE_HOURS_LINES.map((line) => (
                    <p key={line} className="mt-0.5 text-muted">
                      {line}
                    </p>
                  ))}
                  <p className="mt-2 text-muted">
                    E-mailben értesítünk, amint a rendelésed átvehető.
                  </p>
                </div>
                <span className="whitespace-nowrap font-bold text-charcoal-dark">
                  Ingyenes
                </span>
              </div>
            ) : quotesLoading ? (
              <p className="mt-4 text-sm text-muted">Szállítási díjak betöltése…</p>
            ) : quoteError ? (
              <p className="mt-4 text-sm text-error">{quoteError}</p>
            ) : (
              <>

                {/* Home: courier choices */}
                {mode === "home" && (
                  <div className="mt-4 grid gap-2.5">
                    {quotes?.home.length === 0 && (
                      <p className="text-sm text-error">
                        Ehhez a csomaghoz nincs elérhető házhozszállítás.
                      </p>
                    )}
                    {quotes?.home.map((h) => {
                      const on = selectedHomeCourier === h.courier;
                      return (
                        <label
                          key={h.courier}
                          className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-[background-color,box-shadow] ${
                            on
                              ? "bg-white shadow-[inset_0_0_0_2px_#0fa0e4]"
                              : "bg-surface hover:bg-[#ececef]"
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="homeCourier"
                              value={h.courier}
                              checked={on}
                              onChange={() => setSelectedHomeCourier(h.courier)}
                              className="h-[18px] w-[18px] accent-brand-blue"
                            />
                            <span className="text-sm font-semibold text-charcoal-dark">{h.label}</span>
                          </span>
                          <span className="whitespace-nowrap text-sm font-bold text-charcoal-dark">
                            {formatHuf(h.grossHuf)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* Point: map widget */}
                {mode === "point" && (
                  <div className="mt-4">
                    {selectedPoint && (
                      <div className="mb-3 flex items-start justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 text-sm shadow-[inset_0_0_0_2px_#0fa0e4]">
                        <div className="min-w-0">
                          <p className="font-semibold text-charcoal-dark">{selectedPoint.point.name}</p>
                          <p className="mt-0.5 text-muted">
                            {selectedPoint.point.zip} {selectedPoint.point.city},{" "}
                            {selectedPoint.point.addr}
                          </p>
                        </div>
                        <span className="whitespace-nowrap font-bold text-charcoal-dark">
                          {formatHuf(selectedPoint.grossHuf)}
                        </span>
                      </div>
                    )}
                    <KvikkMapWidget
                      pointOptions={pointOptions}
                      onSelect={handlePointSelect}
                      onFallback={handlePointFallback}
                      hasSelection={selectedPoint !== null}
                    />
                  </div>
                )}

              </>
            )}

            {errors.shipping && (
              <p className="mt-3 text-sm text-error">{errors.shipping}</p>
            )}
          </Section>

          {/* Shipping address — only for home delivery */}
          {mode === "home" && (
            <Section step={3} title="Szállítási cím">
              <div className="grid gap-4">
                <Field
                  label="Utca, házszám"
                  name="address"
                  type="text"
                  value={fields.address}
                  error={errors.address}
                  autoComplete="street-address"
                  onChange={handleChange}
                />
                <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
                  <Field
                    label="Irányítószám"
                    name="postalCode"
                    type="text"
                    value={fields.postalCode}
                    error={errors.postalCode}
                    autoComplete="postal-code"
                    onChange={handleChange}
                  />
                  <Field
                    label="Város"
                    name="city"
                    type="text"
                    value={fields.city}
                    error={errors.city}
                    autoComplete="address-level2"
                    onChange={handleChange}
                  />
                </div>
                <p className="text-[13px] text-muted">Ország: Magyarország</p>
              </div>
            </Section>
          )}

          {/* Billing (invoice) data */}
          <Section step={mode === "home" ? 4 : 3} title="Számlázási adatok">
            <Segmented
              label="Számlázás"
              options={[
                { value: "PRIVATE", label: "Magánszemély" },
                { value: "COMPANY", label: "Cég" },
              ]}
              value={fields.billingType}
              onChange={handleBillingTypeChange}
            />

            <div className="mt-4 grid gap-4">
              {fields.billingType === "PRIVATE" ? (
                <p className="text-[13px] text-muted">A számla a fent megadott névre szól.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Cégnév"
                    name="companyName"
                    type="text"
                    value={fields.companyName}
                    error={errors.companyName}
                    autoComplete="organization"
                    onChange={handleChange}
                  />
                  <Field
                    label="Adószám"
                    name="taxNumber"
                    type="text"
                    value={fields.taxNumber}
                    error={errors.taxNumber}
                    placeholder="12345678-1-12"
                    onChange={handleChange}
                  />
                </div>
              )}

              {mode === "home" && (
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    name="billingSameAsShipping"
                    checked={fields.billingSameAsShipping}
                    onChange={handleChange}
                    className="h-[18px] w-[18px] flex-shrink-0 accent-brand-blue"
                  />
                  <span className="text-sm text-charcoal-dark">
                    A számlázási cím megegyezik a szállítási címmel
                  </span>
                </label>
              )}

              {(mode !== "home" || !fields.billingSameAsShipping) && (
                <>
                  <Field
                    label="Számlázási cím (utca, házszám)"
                    name="billingAddress"
                    type="text"
                    value={fields.billingAddress}
                    error={errors.billingAddress}
                    autoComplete="billing street-address"
                    onChange={handleChange}
                  />
                  <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
                    <Field
                      label="Irányítószám"
                      name="billingPostalCode"
                      type="text"
                      value={fields.billingPostalCode}
                      error={errors.billingPostalCode}
                      autoComplete="billing postal-code"
                      onChange={handleChange}
                    />
                    <Field
                      label="Város"
                      name="billingCity"
                      type="text"
                      value={fields.billingCity}
                      error={errors.billingCity}
                      autoComplete="billing address-level2"
                      onChange={handleChange}
                    />
                  </div>
                  <p className="text-[13px] text-muted">Ország: Magyarország</p>
                </>
              )}
            </div>
          </Section>
        </div>

        {/* Right: order summary, consent and the pay button */}
        <aside className={`rounded-3xl bg-white p-5 sm:p-6 lg:sticky lg:top-[97px] ${CARD_SHADOW}`}>
          <h2 className="text-lg font-extrabold text-charcoal-dark">Összesítő</h2>

          <ul className="mt-4 grid gap-3">
            {items.map((item) => (
              <li key={itemKey(item)} className="flex items-center gap-3">
                <span className="relative h-12 w-12 flex-none overflow-hidden rounded-xl bg-white">
                  <CartItemImage item={item} alt="" />
                  {item.quantity > 1 && (
                    <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-charcoal-dark px-1 text-[10px] font-bold text-white">
                      {item.quantity}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-charcoal-dark">
                    {item.productName}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {[item.colorName, item.sizeName].filter(Boolean).join(" · ")} × {item.quantity}
                  </span>
                </span>
                <span className="whitespace-nowrap text-sm font-semibold text-charcoal-dark">
                  {formatHuf((item.price + (item.printFee ?? 0)) * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 grid gap-2 border-t border-border-light pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted">Termékek</span>
              <span className="whitespace-nowrap text-charcoal-dark">{formatHuf(itemsTotal)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="min-w-0 text-muted">{selectedMethodLabel}</span>
              <span className="whitespace-nowrap text-charcoal-dark">
                {mode === "pickup"
                  ? "Ingyenes"
                  : shippingCost > 0
                    ? formatHuf(shippingCost)
                    : "-"}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-border-light pt-4">
            <span className="text-base font-bold text-charcoal-dark">Összesen</span>
            <span className="whitespace-nowrap text-2xl font-extrabold text-charcoal-dark">
              {formatHuf(grandTotal)}
            </span>
          </div>
          <p className="mt-1 text-right text-xs text-muted">Az ár tartalmazza az ÁFÁ-t</p>

          <WithdrawalNotice className="mt-5" custom={hasCustomItems} blank={hasBlankItems} />

          {/* Required acceptances — right above the button they unlock */}
          <div className="mt-4 space-y-3">
            <ConsentCheckbox
              name="termsAccepted"
              checked={fields.termsAccepted}
              onChange={handleChange}
              error={errors.termsAccepted}
            >
              Elolvastam és elfogadom az{" "}
              <LegalLink page={LEGAL_PAGES.terms}>Általános Szerződési Feltételeket</LegalLink>.
            </ConsentCheckbox>
            <ConsentCheckbox
              name="gdprConsent"
              checked={fields.gdprConsent}
              onChange={handleChange}
              error={errors.gdprConsent}
            >
              Elfogadom az{" "}
              <LegalLink page={LEGAL_PAGES.privacy}>adatkezelési tájékoztatót</LegalLink>, és
              hozzájárulok személyes adataim rendelés teljesítéséhez szükséges kezeléséhez.
            </ConsentCheckbox>
          </div>

          {serverError && <p className="mt-4 text-sm text-error">{serverError}</p>}

          <button
            type="submit"
            disabled={
              submitting ||
              items.length === 0 ||
              (quotesLoading && mode !== "pickup")
            }
            className="mt-5 flex h-[52px] w-full items-center justify-center rounded-full bg-brand-blue px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100"
          >
            {submitting ? "Átirányítás…" : "Megrendelés fizetési kötelezettséggel"}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
              <path
                d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Zm2 0h6V7a3 3 0 0 0-6 0Z"
                fill="currentColor"
                fillRule="evenodd"
              />
            </svg>
            Biztonságos fizetés a Stripe oldalán
          </p>
        </aside>
      </div>
    </form>
  );
}

// ── Building blocks ──────────────────────────────────────────────────────────────

// A white step card with a numbered heading. The legend floats so it lays out as an
// ordinary block inside the padded card instead of sitting on the fieldset's border.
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
    <fieldset className={`min-w-0 rounded-3xl bg-white p-5 sm:p-7 ${CARD_SHADOW}`}>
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

// Two- or three-way choice as a grey capsule with a white thumb, as in the designer.
function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid gap-1 rounded-full bg-surface p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={on}
            className={`min-h-10 rounded-full px-1.5 py-1.5 text-[13px] font-semibold leading-tight sm:px-3 sm:text-sm transition-colors ${
              on
                ? "bg-white text-charcoal-dark shadow-[0_1px_3px_rgb(16_24_40/0.12)]"
                : "text-muted hover:text-charcoal-dark"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type: string;
  value: string;
  error?: string;
  autoComplete?: string;
  placeholder?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

// A grey, borderless input that turns white with a soft blue ring on focus.
function Field({
  label,
  name,
  type,
  value,
  error,
  autoComplete,
  placeholder,
  onChange,
}: FieldProps) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[13px] font-semibold text-charcoal-dark">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={onChange}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-invalid={!!error}
        className={`h-12 w-full rounded-xl border px-4 text-base text-charcoal-dark transition-[background-color,border-color,box-shadow] placeholder:text-muted/70 focus:bg-white focus:outline-none focus:ring-4 ${
          error
            ? "border-error bg-white focus:ring-error/15"
            : "border-transparent bg-surface focus:border-brand-blue focus:ring-brand-blue/15"
        }`}
      />
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-[13px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}
