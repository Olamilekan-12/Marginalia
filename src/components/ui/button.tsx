import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "@/lib/cx";

type Tone = "ink" | "outline" | "plain" | "pen" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const tones: Record<Tone, string> = {
  // A typewriter key: solid ink with a hard bottom edge that flattens when pressed.
  ink: "bg-ink text-paper shadow-[0_2px_0_0_var(--rule-strong)] hover:-translate-y-px hover:shadow-[0_3px_0_0_var(--rule-strong)] active:translate-y-0.5 active:shadow-none",
  outline: "border border-ink/70 text-ink hover:bg-ink hover:text-paper",
  plain: "px-1 text-ink underline decoration-rule-strong decoration-1 underline-offset-[5px] hover:decoration-pen hover:decoration-2",
  pen: "bg-pen text-pen-ink shadow-[0_2px_0_0_oklch(0.35_0.15_30)] hover:-translate-y-px active:translate-y-0.5 active:shadow-none",
  danger: "border border-alert/70 text-alert hover:bg-alert hover:text-paper",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-[15px]",
  icon: "size-10",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: Size; ref?: Ref<HTMLButtonElement> };

/** `plain` is a text link in a button's clothes: it keeps its own padding and ignores size. */
export const buttonClass = (tone: Tone = "outline", size: Size = "md") =>
  cx(
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[3px] font-medium tracking-[0.01em] transition-[background,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-45",
    tones[tone],
    tone !== "plain" && sizes[size],
  );

export function Button({ tone, size, type = "button", className, ...props }: ButtonProps) {
  return <button type={type} className={cx(buttonClass(tone, size), className)} {...props} />;
}
