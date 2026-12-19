import Link from "next/link";
import { notFound } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { plainHeading } from "@/lib/landingPages";
import LandingPageForm from "@/components/admin/LandingPageForm";
import {
  getLandingCategoryOptions,
  getLandingPageById,
} from "@/lib/services/landingPages";

export const dynamic = "force-dynamic";

export default async function EditLandingPagePage({ params }: { params: { id: string } }) {
  const [page, options] = await Promise.all([
    getLandingPageById(params.id),
    getLandingCategoryOptions(),
  ]);
  if (!page) notFound();

  const { id, updatedAt, ...initial } = page;
  void updatedAt; // not a form field

  return (
    <div>
      <AdminNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center gap-3">
          <Link
            href="/admin/landing-pages"
            className="text-sm text-gray-500 transition-colors hover:text-gray-900"
          >
            ← Termékoldalak
          </Link>
          <span className="text-gray-300">/</span>
          <span className="text-sm text-gray-600">{plainHeading(page.heading)}</span>
        </div>
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">{plainHeading(page.heading)}</h1>
        <LandingPageForm
          id={id}
          initial={initial}
          categoryOptions={options}
        />
      </main>
    </div>
  );
}
