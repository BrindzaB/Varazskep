import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import LandingPageForm from "@/components/admin/LandingPageForm";
import { getLandingCategoryOptions } from "@/lib/services/landingPages";

export const dynamic = "force-dynamic";

export default async function NewLandingPagePage() {
  const options = await getLandingCategoryOptions();
  const first = options[0];

  return (
    <div>
      <AdminNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center gap-3">
          <Link
            href="/admin/landing-pages"
            className="text-sm text-gray-500 transition-colors hover:text-gray-900"
          >
            ← Céloldalak
          </Link>
          <span className="text-gray-300">/</span>
          <span className="text-sm text-gray-600">Új céloldal</span>
        </div>
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">Új céloldal</h1>
        <LandingPageForm
          categoryOptions={options}
          initial={{
            slug: "",
            active: false,
            position: 0,
            categoryKind: first?.kind ?? "malfini",
            category: first?.value ?? "",
            gender: null,
            heading: "",
            metaTitle: "",
            metaDescription: "",
            intro: "",
            heroImageUrl: null,
            faq: [],
            orderFormCta: false,
          }}
        />
      </main>
    </div>
  );
}
