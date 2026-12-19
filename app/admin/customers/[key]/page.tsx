import Link from "next/link";
import { notFound } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { formatHuf } from "@/lib/utils/format";
import { getCustomerByKey } from "@/lib/services/customer";
import { getOrderLines, summarizeOrderLines } from "@/lib/orders/lines";
import { CHANNEL_LABELS, STATUS_COLORS, STATUS_LABELS } from "@/lib/orders/status";

export const dynamic = "force-dynamic";

function formatDate(date: Date | null): string {
  return date ? date.toLocaleDateString("hu-HU", { timeZone: "Europe/Budapest" }) : "–";
}

export default async function AdminCustomerPage({ params }: { params: { key: string } }) {
  // Keys are 16 hex chars (lib/customers/aggregate.ts customerKey) — anything else is a 404.
  if (!/^[0-9a-f]{16}$/.test(params.key)) notFound();
  const result = await getCustomerByKey(params.key);
  if (!result) notFound();
  const { customer, orders } = result;

  const facts: { label: string; value: string }[] = [
    { label: "Vásárlások", value: String(customer.purchaseCount) },
    { label: "Összes költés", value: formatHuf(customer.totalSpentHuf) },
    {
      label: "Átlagos kosárérték",
      value: customer.averageOrderHuf !== null ? formatHuf(customer.averageOrderHuf) : "–",
    },
    { label: "Első vásárlás", value: formatDate(customer.firstPurchaseAt) },
    { label: "Utolsó vásárlás", value: formatDate(customer.lastPurchaseAt) },
    { label: "Megrendelő lapos rendelések", value: String(customer.requestCount) },
  ];

  return (
    <div>
      <AdminNav />
      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex items-center gap-3">
          <Link
            href="/admin/customers"
            className="text-sm text-gray-500 transition-colors hover:text-gray-900"
          >
            ← Vásárlók
          </Link>
          <span className="text-gray-300">/</span>
          <span className="text-sm text-gray-600">{customer.name}</span>
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">
            {customer.name}
            {customer.isCompany && (
              <span className="ml-3 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-medium text-amber-800">
                Cég
              </span>
            )}
          </h1>
          <p className="mt-1 break-all text-sm text-gray-500">{customer.email}</p>
          {customer.companyName && customer.companyName !== customer.name && (
            <p className="mt-1 text-sm text-gray-500">Számlázási név: {customer.companyName}</p>
          )}
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label} className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">{fact.label}</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">{fact.value}</p>
            </div>
          ))}
        </div>

        {customer.topProducts.length > 0 && (
          <div className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-gray-700">Legtöbbet vásárolt termékek</h2>
            <ul className="space-y-1 text-sm">
              {customer.topProducts.map((p) => (
                <li key={p.productName} className="flex justify-between gap-4">
                  <span className="text-gray-900">{p.productName}</span>
                  <span className="text-gray-500">{p.quantity} db</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <h2 className="mb-3 text-sm font-semibold text-gray-700">Rendelések</h2>
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-600">Dátum</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">Termék</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600">Összeg</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">Állapot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${order.id}`} className="text-blue-600 hover:underline">
                      {formatDate(order.createdAt)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {order.channel === "ORDER_FORM" && (
                      <span className="mr-2 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                        {CHANNEL_LABELS.ORDER_FORM}
                      </span>
                    )}
                    {summarizeOrderLines(getOrderLines(order)) || "Lásd a megrendelés szövegét"}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-900">
                    {order.totalAmount !== null ? formatHuf(order.totalAmount) : "Egyeztetendő"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[order.status]}`}
                    >
                      {STATUS_LABELS[order.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
