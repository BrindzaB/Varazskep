import type { Metadata } from "next";
import LegalPage from "@/components/shop/LegalPage";
import { LEGAL_PAGES } from "@/lib/shop/legalPages";

const page = LEGAL_PAGES.privacy;

export const metadata: Metadata = {
  title: `${page.title} – Varázskép`,
  description: page.description,
};

// The final text goes inside <LegalPage> once the document is approved.
export default function PrivacyPage() {
  return <LegalPage title={page.title} />;
}
