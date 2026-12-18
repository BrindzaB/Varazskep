import AnalyticsScripts from "@/components/analytics/AnalyticsScripts";
import CookieConsent from "@/components/ui/CookieConsent";
import Footer from "@/components/ui/Footer";
import Header from "@/components/ui/Header";
import HideOnDesigner from "@/components/ui/HideOnDesigner";

export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Light grey ground for the whole webshop (main and footer), so white cards and
    // product photos stand out. The header stays white.
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />
      <main className="flex-1">{children}</main>
      <HideOnDesigner>
        <Footer />
      </HideOnDesigner>
      <CookieConsent />
      <AnalyticsScripts />
    </div>
  );
}
