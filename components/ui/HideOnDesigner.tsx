"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

// From lg up the designer fills the window under the header, so the shop chrome under it
// (the footer) is hidden there. Phones and tablets scroll the designer as a page and keep it.
export default function HideOnDesigner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const designer = pathname === "/designer" || pathname.startsWith("/designer/");
  return <div className={designer ? "lg:hidden" : "contents"}>{children}</div>;
}
