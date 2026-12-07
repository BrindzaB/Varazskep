import type { Metadata } from "next";
import OrderForm from "@/components/shop/OrderForm";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import { getOrderFormCatalog } from "@/lib/services/orderForm";

export const metadata: Metadata = {
  title: "Megrendelő lap – Varázskép",
  description:
    "Gyors megrendelés nagyobb, céges tételekhez: válaszd ki a termékeket, töltsd fel a mintát, és mi felvesszük veled a kapcsolatot.",
  // A form, not a landing page; links out of it are still followed.
  robots: { index: false, follow: true },
};

// Rendered per request so admin changes to the featured list show up immediately; the
// Malfini catalogue itself comes from the module/Redis cache.
export const dynamic = "force-dynamic";

export default async function OrderFormPage() {
  const products = await getOrderFormCatalog();

  return (
    <>
      <PageBand
        title="Megrendelő lap"
        subtitle="Nagyobb darabszámú, céges rendelésekhez - fizetni most nem kell."
      />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto max-w-layout">
          <OrderForm products={products} />
        </div>
      </div>
    </>
  );
}
