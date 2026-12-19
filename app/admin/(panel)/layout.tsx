import type { ReactNode } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";

// Shared frame for every authenticated admin page. "(panel)" is a route group:
// it does not appear in the URL, it only lets these pages share this layout
// while /admin/login stays outside it (no sidebar before signing in).
export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="md:flex">
      <AdminSidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
