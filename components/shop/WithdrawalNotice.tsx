import Link from "next/link";
import { CUSTOM_PRODUCT_NOTICE, LEGAL_PAGES } from "@/lib/shop/legalPages";

// The "custom product, no no-reason withdrawal" notice the law wants before ordering.
// Shown on the product pages and at checkout; the link leads to the ÁSZF's details.
export default function WithdrawalNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-xs leading-relaxed text-muted ${className}`}>
      <svg viewBox="0 0 24 24" className="mt-px h-3.5 w-3.5 flex-none text-brand-blue" aria-hidden="true">
        <path
          d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1 8v7h2v-7Zm0-3v2h2V7Z"
          fill="currentColor"
          fillRule="evenodd"
        />
      </svg>
      <span>
        {CUSTOM_PRODUCT_NOTICE}{" "}
        <Link
          href={LEGAL_PAGES.terms.href}
          target="_blank"
          className="font-semibold text-brand-blue underline-offset-2 hover:underline"
        >
          Részletek az ÁSZF-ben
        </Link>
      </span>
    </p>
  );
}
