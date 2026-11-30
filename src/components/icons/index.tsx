import type { SVGProps } from "react";
import { cx } from "@/lib/cx";

/* Custom icon set. Shared grammar: 20px grid, 1.6 stroke, round joins, and one soft corner radius.
   Icons for sourced or annotated things carry a small accent mark, echoing the logo. */
export type IconProps = SVGProps<SVGSVGElement>;

function Base({ className, children, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cx("size-[18px] shrink-0", className)} {...props}>
      {children}
    </svg>
  );
}

export const ChatIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v6.5a1.5 1.5 0 0 1-1.5 1.5H9.5L6 17.5V14H4A1.5 1.5 0 0 1 2.5 12.5V6A1.5 1.5 0 0 1 4 4.5Z" />
    <path d="M6.5 8h7M6.5 10.8h4" />
  </Base>
);
export const DocIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 2.5h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z" />
    <path d="M11.5 2.5v4h4M7.5 10.5h5M7.5 13.5h3.5" />
  </Base>
);
export const CompareIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="3.5" width="6" height="13" rx="1.5" />
    <rect x="11.5" y="3.5" width="6" height="13" rx="1.5" />
    <path d="M4.5 7h2M4.5 10h2M13.5 7h2M13.5 10h2" />
  </Base>
);
export const ReportIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="2.5" width="13" height="15" rx="1.5" />
    <path d="M6.5 6.5h7M6.5 14v-3M10 14V9M13.5 14v-4.5" />
  </Base>
);
export const PinIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m12.8 2.8 4.4 4.4-2.2.7-2.6 2.6.3 3.1-1.2 1.2-3-3-4.5 4.5M7.5 7.8l1.2-1.2 3.1.3" />
  </Base>
);
export const UploadIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 13.5v-9M6.5 8 10 4.5 13.5 8M3.5 13v2a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </Base>
);
export const StopIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="5" y="5" width="10" height="10" rx="2.2" fill="currentColor" />
  </Base>
);
export const SendIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 16V4.5M5 9.5l5-5 5 5" />
  </Base>
);
export const SearchIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="9" r="5.5" />
    <path d="m13.2 13.2 3.8 3.8" />
  </Base>
);
export const PlusIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 4v12M4 10h12" />
  </Base>
);
export const TrashIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 5.5h13M8 5.5v-2h4v2M5.5 5.5l.7 10a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-10M8.5 9v4.5M11.5 9v4.5" />
  </Base>
);
export const EditIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m12.5 4 3.5 3.5L7.5 16H4v-3.5L12.5 4Z" />
    <path d="m11 5.5 3.5 3.5" />
  </Base>
);
export const ChevronIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
  </Base>
);
export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Base>
);
export const CopyIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="7" y="7" width="9.5" height="9.5" rx="2.5" />
    <path d="M13 7V5.5A2 2 0 0 0 11 3.5H5.5a2 2 0 0 0-2 2V11a2 2 0 0 0 2 2H7" />
  </Base>
);
export const CloseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Base>
);
export const MenuIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 6h14M3 10h9M3 14h14" />
  </Base>
);
export const SunIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="3.2" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </Base>
);
export const MoonIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M16.5 11.5A6.5 6.5 0 0 1 8.5 3.5a6.5 6.5 0 1 0 8 8Z" />
  </Base>
);
export const QuoteIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4.5 12.5c0-3 1.5-5 4-6M11.5 12.5c0-3 1.5-5 4-6" />
    <path d="M4.5 12.5h3v3h-3zM11.5 12.5h3v3h-3z" />
  </Base>
);
export const AlertIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 3.5 17.5 16h-15L10 3.5Z" />
    <path d="M10 8.5v3.5M10 14.2v.1" />
  </Base>
);
export const RetryIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3h-3" />
  </Base>
);
export const UnfoldIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m6.5 8 3.5-3.5L13.5 8M6.5 12l3.5 3.5 3.5-3.5" />
  </Base>
);
export const ArrowRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" />
  </Base>
);
export const SidebarIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
    <path d="M7.5 3.5v13" />
  </Base>
);
export const EyeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z" />
    <circle cx="10" cy="10" r="2.25" />
  </Base>
);
export const EyeOffIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7.2 5.2A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.2 2.9M12.2 15a8 8 0 0 1-2.2.5C5 15.5 2 10 2 10a14 14 0 0 1 3.3-3.9M8.4 8.4a2.25 2.25 0 0 0 3.2 3.2M3 3l14 14" />
  </Base>
);
export const SpinnerIcon = ({ className, ...p }: IconProps) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={cx("size-4 animate-spin", className)} {...p}>
    <circle cx="10" cy="10" r="7" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
    <path d="M17 10a7 7 0 0 0-7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
