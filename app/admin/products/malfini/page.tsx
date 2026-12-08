import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import { getRecentSyncRuns, getShownCodes, getSoldCards } from "@/lib/malfini/catalog";
import {
  MalfiniVisibilityBulk,
  MalfiniVisibilityToggle,
} from "@/components/admin/MalfiniVisibility";
import MalfiniSyncPanel from "@/components/admin/MalfiniSyncPanel";
import {
  MALFINI_CATEGORY_LABELS,
  MALFINI_CATEGORY_ORDER,
  malfiniCategoryKey,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
import type { MalfiniProductCard } from "@/lib/malfini/card";
import { getFeaturedMalfiniCodes } from "@/lib/services/featured";
import { GENDER_LABELS, malfiniProductLabel } from "@/lib/malfini/genderLabels";
import ProductListEditor from "@/components/admin/ProductListEditor";

// force-dynamic because content varies by searchParams. Reads only the product cards.
export const dynamic = "force-dynamic";


export default async function AdminMalfiniCatalogPage({
  searchParams,
}: {
  searchParams: { category?: string; gender?: string; show?: string };
}) {
  // Only the products we sell: the ones with a designer config (lib/malfini/categoryConfig.ts)
  const [configuredProducts, featuredCodes, [lastRun], shownCodes] = await Promise.all([
    getSoldCards(),
    getFeaturedMalfiniCodes(),
    getRecentSyncRuns(1),
    getShownCodes(),
  ]);

  // Category list in storefront tab order: [["t-shirts", "Pólók"], ...]
  const presentCategories = new Set(configuredProducts.map(malfiniCategoryKey));
  const categories = MALFINI_CATEGORY_ORDER.filter((key) =>
    presentCategories.has(key)
  ).map((key) => [key, MALFINI_CATEGORY_LABELS[key] ?? key] as const);

  // Apply category filter first
  const categoryFilter = searchParams.category ?? null;
  const afterCategoryFilter = categoryFilter
    ? configuredProducts.filter((p) => malfiniCategoryKey(p) === categoryFilter)
    : configuredProducts;

  // Build gender list from category-filtered products (so options reflect current category)
  const genderFilter = searchParams.gender ?? null;
  const availableGenderCodes = Array.from(
    new Set(afterCategoryFilter.map((p) => p.genderCode ?? "").filter(Boolean))
  ).sort();

  // Apply gender filter
  const afterGenderFilter = genderFilter
    ? afterCategoryFilter.filter((p) => p.genderCode === genderFilter)
    : afterCategoryFilter;

  // Apply visibility filter: "1" = shown on the shop, "0" = hidden
  const showFilter = searchParams.show === "1" || searchParams.show === "0" ? searchParams.show : null;
  const visibleProducts = showFilter
    ? afterGenderFilter.filter((p) => shownCodes.has(p.code) === (showFilter === "1"))
    : afterGenderFilter;
  const visibleShownCount = visibleProducts.filter((p) => shownCodes.has(p.code)).length;

  // Build filter URLs: changing the category resets the gender filter.
  function filterUrl(next: { category?: string | null; gender?: string | null; show?: string | null }): string {
    const params = new URLSearchParams();
    const category = next.category !== undefined ? next.category : categoryFilter;
    const gender = next.category !== undefined ? null : next.gender !== undefined ? next.gender : genderFilter;
    const show = next.show !== undefined ? next.show : showFilter;
    if (category) params.set("category", category);
    if (gender) params.set("gender", gender);
    if (show) params.set("show", show);
    const query = params.toString();
    return `/admin/products/malfini${query ? `?${query}` : ""}`;
  }
  const categoryUrl = (code: string | null) => filterUrl({ category: code });
  const genderUrl = (code: string | null) => filterUrl({ gender: code });

  return (
    <div>
      <AdminNav />
      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center gap-2 mb-6 text-sm text-gray-500">
          <Link href="/admin/products" className="hover:text-gray-900 transition-colors">
            ← Termékek
          </Link>
          <span className="text-gray-300">/</span>
          <span className="text-gray-700">Malfini katalógus</span>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900">Malfini katalógus</h1>
          <p className="text-sm text-gray-500 mt-1">
            {configuredProducts.length} termék, ebből {shownCodes.size === 0 ? 0 : configuredProducts.filter((p) => shownCodes.has(p.code)).length} látszik a webshopon.
            Új Malfini-termék alapból rejtett.
          </p>
        </div>

        <MalfiniSyncPanel
          lastRun={
            lastRun
              ? {
                  startedAt: lastRun.startedAt.toISOString(),
                  finishedAt: lastRun.finishedAt?.toISOString() ?? null,
                  ok: lastRun.ok,
                  trigger: lastRun.trigger,
                  message: lastRun.message,
                }
              : null
          }
        />

        <ProductListEditor
          title="Kiemelt termékek"
          description="Ezek jelennek meg a Tervező termékválasztójában és a megrendelő lapon, ebben a sorrendben."
          endpoint="/api/admin/featured-products"
          payloadKey="codes"
          initialValues={featuredCodes}
          emptyText="Nincs kiemelt termék."
          options={configuredProducts.filter((p) => shownCodes.has(p.code)).map((p) => ({
            value: p.code,
            tag: p.code,
            label: malfiniProductLabel(p),
          }))}
        />

        {/* Filters */}
        <div className="flex flex-col gap-3 mb-6">
          {/* Category filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Kategória:</span>
            <Link
              href={categoryUrl(null)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                !categoryFilter
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Összes
            </Link>
            {categories.map(([code, name]) => (
              <Link
                key={code}
                href={categoryUrl(code)}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  categoryFilter === code
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {name}
              </Link>
            ))}
          </div>

          {/* Gender filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Nem:</span>
            <Link
              href={genderUrl(null)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                !genderFilter
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Összes
            </Link>
            {availableGenderCodes.map((code) => (
              <Link
                key={code}
                href={genderUrl(code)}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  genderFilter === code
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {GENDER_LABELS[code] ?? code}
              </Link>
            ))}
          </div>

          {/* Visibility filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Webshopon:</span>
            {([
              [null, "Összes"],
              ["1", "Látszik"],
              ["0", "Rejtett"],
            ] as const).map(([value, label]) => (
              <Link
                key={label}
                href={filterUrl({ show: value })}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  showFilter === value
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mb-3">
          <MalfiniVisibilityBulk
            codes={visibleProducts.map((p) => p.code)}
            shownCount={visibleShownCount}
          />
        </div>

        {/* Product table */}
        {visibleProducts.length === 0 ? (
          <p className="text-gray-500">Nincs termék a szűrési feltételeknek megfelelően.</p>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 w-24">Webshopon</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-20">Kód</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Név</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 w-36">Kategória</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 w-28">Változatok</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 w-28">Nem</th>
                  <th className="px-4 py-3 w-32"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleProducts.map((product: MalfiniProductCard) => (
                  <tr key={product.code} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <MalfiniVisibilityToggle
                        code={product.code}
                        name={product.name}
                        shown={shownCodes.has(product.code)}
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">{product.code}</td>
                    <td className="px-4 py-3 text-gray-900">{product.name}</td>
                    <td className="px-4 py-3 text-gray-600">{malfiniCategoryLabel(product)}</td>
                    <td className="px-4 py-3 text-gray-600">{product.variants.length} szín</td>
                    <td className="px-4 py-3 text-gray-600">
                      {GENDER_LABELS[product.genderCode ?? ""] ?? product.genderCode ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/products/malfini/${product.code}`}
                        className="text-sm text-blue-600 hover:underline"
                      >
                        Megnyitás →
                      </Link>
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
