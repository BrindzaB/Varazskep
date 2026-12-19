import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import { formatHuf } from "@/lib/utils/format";
import { getCustomerAggregation } from "@/lib/services/customer";
import {
  INACTIVE_AFTER_DAYS,
  customerTotals,
  filterCustomers,
  sortCustomers,
  type CustomerFilter,
  type CustomerSort,
} from "@/lib/customers/aggregate";

export const dynamic = "force-dynamic";

const FILTERS: { label: string; value: CustomerFilter }[] = [
  { label: "Összes", value: "all" },
  { label: "Visszatérő", value: "returning" },
  { label: "Cég", value: "company" },
  { label: `${INACTIVE_AFTER_DAYS}+ napja nem vásárolt`, value: "inactive" },
];

const SORTS: { label: string; value: CustomerSort }[] = [
  { label: "Költés", value: "spent" },
  { label: "Vásárlások", value: "orders" },
  { label: "Legutóbbi", value: "recent" },
];

function parseFilter(raw: string | undefined): CustomerFilter {
  return FILTERS.some((f) => f.value === raw) ? (raw as CustomerFilter) : "all";
}

function parseSort(raw: string | undefined): CustomerSort {
  return SORTS.some((s) => s.value === raw) ? (raw as CustomerSort) : "spent";
}

function listHref(filter: CustomerFilter, sort: CustomerSort): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (sort !== "spent") params.set("sort", sort);
  const query = params.toString();
  return query ? `/admin/customers?${query}` : "/admin/customers";
}

function formatDate(date: Date | null): string {
  return date ? date.toLocaleDateString("hu-HU", { timeZone: "Europe/Budapest" }) : "–";
}

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: { filter?: string; sort?: string };
}) {
  const filter = parseFilter(searchParams.filter);
  const sort = parseSort(searchParams.sort);
  const { customers, ordersWithoutEmail, erasedOrders } = await getCustomerAggregation();
  const totals = customerTotals(customers);
  const shown = sortCustomers(filterCustomers(customers, filter, new Date()), sort);

  const cards = [
    { label: "Vásárlók", value: String(totals.buyerCount) },
    {
      label: "Visszatérők aránya",
      value: totals.returningRate !== null ? `${Math.round(totals.returningRate * 100)}%` : "–",
    },
    {
      label: "Átlagos kosárérték",
      value: totals.averageOrderHuf !== null ? formatHuf(totals.averageOrderHuf) : "–",
    },
    { label: "Bevétel (szállítással)", value: formatHuf(totals.revenueHuf) },
  ];

  return (
    <div>
      <AdminNav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-900">Vásárlók</h1>
          {customers.length > 0 && (
            // Plain link: the browser downloads the file (Content-Disposition: attachment).
            <a
              href="/api/admin/customers/export"
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              CSV letöltése
            </a>
          )}
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">{card.label}</p>
              <p className="mt-1 text-xl font-semibold text-gray-900">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={listHref(f.value, sort)}
                className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  filter === f.value
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {f.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>Rendezés:</span>
            {SORTS.map((s) => (
              <Link
                key={s.value}
                href={listHref(filter, s.value)}
                className={`rounded px-2 py-0.5 transition-colors ${
                  sort === s.value
                    ? "font-medium text-gray-900 underline underline-offset-4"
                    : "hover:text-gray-900"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="text-gray-500">
            {customers.length === 0 ? "Még nincs vásárló." : "Nincs a szűrésnek megfelelő vásárló."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full whitespace-nowrap text-sm">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Vásárló</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-600">Vásárlások</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-600">Összes költés</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-600">Átlag</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Utolsó vásárlás</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-600">Megrendelő lap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {shown.map((c) => (
                  <tr key={c.key} className="transition-colors hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/customers/${c.key}`} className="group block">
                        <span className="font-medium text-gray-900 group-hover:text-blue-600 group-hover:underline">
                          {c.name}
                        </span>
                        {c.isCompany && (
                          <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Cég
                          </span>
                        )}
                        <span className="block text-xs text-gray-500">{c.email}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-900">{c.purchaseCount}</td>
                    <td className="px-4 py-3 text-right text-gray-900">{formatHuf(c.totalSpentHuf)}</td>
                    <td className="px-4 py-3 text-right text-gray-700">
                      {c.averageOrderHuf !== null ? formatHuf(c.averageOrderHuf) : "–"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{formatDate(c.lastPurchaseAt)}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{c.requestCount || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs text-gray-500">
          Vásárlásnak a fizetett, gyártásban lévő, kiszállított és teljesített webshopos rendelések
          számítanak; a törölt és visszaküldött rendelések nem. A „Megrendelő lap” oszlop a
          megrendelő lapon küldött (nem törölt) rendelések száma — ezeknek nincs ára a rendszerben,
          ezért a költésbe nem számítanak bele. A vásárlót az email címe azonosítja.
          {erasedOrders > 0 && ` ${erasedOrders} rendelés személyes adatai törölve (GDPR), ezek kimaradnak.`}
          {ordersWithoutEmail > 0 && ` ${ordersWithoutEmail} rendelésnél nincs email cím, ezek kimaradnak.`}
        </p>
      </main>
    </div>
  );
}
