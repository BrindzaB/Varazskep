import Link from "next/link";
import ProductDeleteButton from "@/components/admin/ProductDeleteButton";
import { PencilIcon } from "@/components/admin/icons";
import ProductListEditor from "@/components/admin/ProductListEditor";
import CategoryIconsEditor from "@/components/admin/CategoryIconsEditor";
import { getAllProductsAdmin } from "@/lib/services/product";
import { getMockupLabel } from "@/lib/designer/mockupConfig";
import { getStorefrontCards } from "@/lib/malfini/catalog";
import { malfiniProductLabel } from "@/lib/malfini/genderLabels";
import { getPopularProductKeys } from "@/lib/services/popular";
import { popularKey } from "@/lib/shop/popular";
import { getCategoryIcons } from "@/lib/services/categoryIcons";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, malfiniProducts, popularKeys, categoryIcons] =
    await Promise.all([
      getAllProductsAdmin(),
      // Only feeds the popular picker — the local product list must load without it.
      getStorefrontCards().catch((err) => {
        console.error("[admin/products] Malfini catalog unavailable:", err);
        return [];
      }),
      getPopularProductKeys(),
      getCategoryIcons(),
    ]);

  // Every shown Malfini product and every webshop local product can be made popular
  // (an order-form-only product has no storefront card to put in the popular row).
  const popularOptions = [
    ...malfiniProducts.map((p) => ({
      value: popularKey({ source: "malfini", code: p.code }),
      tag: p.code,
      label: malfiniProductLabel(p),
    })),
    ...products
      .filter((p) => p.active && !p.orderFormOnly)
      .map((p) => ({
        value: popularKey({ source: "local", productId: p.id }),
        tag: "saját",
        label: p.category ? `${p.name} · ${p.category}` : p.name,
      })),
  ];

  const categories = Array.from(
    new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c)))
  ).sort((a, b) => a.localeCompare(b, "hu"));

  return (
    <div>
      <main className="max-w-5xl mx-auto px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">Termékek</h1>

        <ProductListEditor
          title="Népszerű termékek"
          description="Malfini és saját termék is lehet. A webshop Termékek oldalán a „Népszerű most” sorban, a termékoldalakon a saját kategóriájuknál és Népszerű címkével jelennek meg, a Tervező termékválasztójában és a megrendelő lapon pedig elöl, ebben a sorrendben. Malfini-termék csak akkor választható a Tervezőben és a megrendelő lapon, ha szerepel ezen a listán; a saját termékek mindig elérhetők."
          endpoint="/api/admin/popular-products"
          payloadKey="keys"
          initialValues={popularKeys}
          options={popularOptions}
          allowEmpty
          emptyText="Nincs népszerű termék - a webshopban nem jelenik meg a népszerű sor, a Tervezőben és a megrendelő lapon pedig csak saját termékek választhatók."
        />

        <CategoryIconsEditor
          categories={categories}
          initialIcons={categoryIcons}
        />

        <div className="mb-4 mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">Saját termékek</h2>
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-gray-700 sm:px-4 sm:py-2 sm:text-sm"
          >
            + Új termék
          </Link>
        </div>

        {products.length === 0 ? (
          <p className="text-gray-500">Még nincs termék.</p>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Név</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Slug</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Kategória</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tervező</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Variánsok</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Állapot</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {product.name}
                      {product.orderFormOnly && (
                        <span className="ml-2 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">
                          Csak megrendelő lap
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">{product.slug}</td>
                    <td className="px-4 py-3 text-gray-600">{product.category ?? "-"}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {getMockupLabel(product.mockupType) ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{product.variants.length} db</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          product.active
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {product.active ? "Aktív" : "Inaktív"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <Link
                          href={`/admin/products/${product.id}`}
                          title="Szerkesztés"
                          aria-label={`„${product.name}” szerkesztése`}
                          className="rounded p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                        >
                          <PencilIcon className="h-4 w-4" />
                        </Link>
                        <ProductDeleteButton
                          productId={product.id}
                          productName={product.name}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
