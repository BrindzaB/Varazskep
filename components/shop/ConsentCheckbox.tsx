import type { ReactNode } from "react";
import type { LegalPageInfo } from "@/lib/shop/legalPages";

interface ConsentCheckboxProps {
  name: string;
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  children: ReactNode;
}

// One required tick-box above a form's submit button (ÁSZF acceptance, privacy notice). It
// starts unchecked: the law wants an active acceptance, never a pre-ticked box.
export default function ConsentCheckbox({ name, checked, onChange, error, children }: ConsentCheckboxProps) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface px-4 py-3.5">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-brand-blue"
        />
        <span className="text-[13px] leading-relaxed text-charcoal-dark">{children}</span>
      </label>
      {error && <p className="mt-1.5 text-[13px] text-error">{error}</p>}
    </div>
  );
}

// A link to a legal page inside a consent label; opens in a new tab so the form keeps its data.
export function LegalLink({ page, children }: { page: LegalPageInfo; children: ReactNode }) {
  return (
    <a
      href={page.href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-brand-blue underline-offset-2 hover:underline"
    >
      {children}
    </a>
  );
}
