import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type Shared = { label: string; hint?: string; error?: string; trailing?: ReactNode };

/**
 * A ruled-line field: a small-caps label above, then text sitting on a single underline that thickens
 * and turns pen-red on focus. Label, hint and error are wired together so a screen reader hears all three.
 */
function Frame({ id, label, hint, error, trailing, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-ink-2">
        {label}
      </label>
      <div className={cx("group flex items-center gap-2 border-b transition-colors focus-within:border-pen", error ? "border-alert" : "border-rule-strong")}>
        {children}
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[13px] text-alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-3">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const control = "min-w-0 flex-1 bg-transparent py-2 text-[16px] text-ink outline-none placeholder:text-ink-3 focus-visible:outline-none";

export function TextField({ label, hint, error, trailing, id, className, ...props }: Shared & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Frame id={fid} label={label} hint={hint} error={error} trailing={trailing}>
      <input id={fid} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} className={cx(control, className)} {...props} />
    </Frame>
  );
}

export function TextArea({ label, hint, error, id, className, ...props }: Shared & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Frame id={fid} label={label} hint={hint} error={error}>
      <textarea id={fid} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} className={cx(control, "resize-y", className)} {...props} />
    </Frame>
  );
}
