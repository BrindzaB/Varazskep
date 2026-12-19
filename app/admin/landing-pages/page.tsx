import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import { plainHeading } from "@/lib/landingPages";
import { PencilIcon } from "@/components/admin/icons";
import {
  getAllLandingPagesAdmin,
  getLandingCategoryOptions,
} from "@/lib/services/landingPages";

export const dynamic = "force-dynamic";

// SEO landing pages (/egyedi-polo, ...): list with status, links to the editor.
export default async function AdminLandingPagesPage() {
  const [pages, options] = await Promise.all([
    getAllLandingPagesAdmin(),
    getLandingCategoryOptions(),
  ]);
  const categoryLabel = (kind: string, value: string) =>
    options.find((o) => o.kind === kind && o.value === value)?.label ?? value;

  return (
    <div>
      <AdminNav />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-900">Termékoldalak</h1>
          <Link
            href="/admin/landing-pages/new"
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700"
          >
            + Új termékoldal
          </Link>
        </div>
        <p className="mb-6 max-w-3xl text-sm text-gray-500">
          Kategóriánkénti oldalak a Google-keresésekhez (pl. „egyedi póló”). Mindegyik a
          kategória termékeit listázza saját címmel, szöveggel és GYIK-kal. Csak az aktív
          oldalak jelennek meg a webshopban.
        </p>

        {pages.length === 0 ? (
          <p className="rounded-xl border border-gray-200 bg-white px-6 py-12 text-center text-sm text-gray-500">
            Még nincs termékoldal.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Főcím</th>
                  <th className="px-4 py-3 font-medium">URL</th>
                  <th className="px-4 py-3 font-medium">Termékek</th>
                  <th className="px-4 py-3 font-medium">Állapot</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pages.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{plainHeading(p.heading)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">/{p.slug}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {categoryLabel(p.categoryKind, p.category)}
                      {p.gender ? ` · ${p.gender}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          p.active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {p.active ? "Aktív" : "Vázlat"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/landing-pages/${p.id}`}
                        className="inline-flex rounded p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                        aria-label={`${plainHeading(p.heading)} szerkesztése`}
                      >
                        <PencilIcon className="h-4 w-4" />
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
