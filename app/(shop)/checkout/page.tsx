import type { Metadata } from "next";
import CheckoutForm from "@/components/shop/CheckoutForm";
import PageBand, { BAND_OVERLAP, ORDER_STEPS } from "@/components/shop/PageBand";

export const metadata: Metadata = {
  title: "Pénztár – Varázskép",
};

export default function CheckoutPage() {
  return (
    <>
      <PageBand
        title="Pénztár"
        subtitle="Szállítási és számlázási adatok"
        steps={ORDER_STEPS}
        current={1}
      />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto max-w-layout">
          <CheckoutForm />
        </div>
      </div>
    </>
  );
}
