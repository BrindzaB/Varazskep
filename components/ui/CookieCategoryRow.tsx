"use client";

interface CategoryRowProps {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}

// One category in the cookie settings panel.
export default function CookieCategoryRow({
  title,
  description,
  checked,
  disabled = false,
  onChange,
}: CategoryRowProps) {
  return (
    <label className="flex items-start gap-3 border-t border-border-light py-4 first:border-t-0">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-brand-blue disabled:opacity-60"
      />
      <span>
        <span className="block text-sm font-semibold text-charcoal">
          {title}
          {disabled && (
            <span className="ml-2 text-xs font-normal text-muted">
              (mindig aktív)
            </span>
          )}
        </span>
        <span className="mt-1 block text-sm text-muted">{description}</span>
      </span>
    </label>
  );
}
