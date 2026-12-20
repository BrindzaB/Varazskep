import type { Metadata } from "next";
import OrderForm from "@/components/shop/OrderForm";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import { getOrderFormCatalog } from "@/lib/services/orderForm";
import { ORDER_FORM_PRODUCT_PARAM } from "@/lib/orderForm/links";

export const metadata: Metadata = {
  title: "Megrendelő lap – Varázskép",
  description:
    "Gyors megrendelés céges és nagyobb tételekhez, valamint egyedi nyomdai termékekhez (matrica, molinó, névjegykártya…): válaszd ki a termékeket, töltsd fel a mintát, és mi felvesszük veled a kapcsolatot.",
  // A form, not a landing page; links out of it are still followed.
  robots: { index: false, follow: true },
};

// Rendered per request so admin changes to the popular list show up immediately; the
// Malfini catalogue itself comes from the module/Redis cache.
export const dynamic = "force-dynamic";

export default async function OrderFormPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const products = await getOrderFormCatalog();
  // ?product=local:<id> chooses the product in the first line; an unknown key is ignored
  // by the form (it only preselects products of this catalogue).
  const param = searchParams[ORDER_FORM_PRODUCT_PARAM];
  const initialProductKey = typeof param === "string" ? param : undefined;

  return (
    <>
      <PageBand
        title="Megrendelő lap"
        subtitle="Céges és nagyobb tételekhez, egyedi nyomdai termékekhez - fizetni most nem kell."
      />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto max-w-layout">
          <OrderForm products={products} initialProductKey={initialProductKey} />
        </div>
      </div>
    </>
  );
}
