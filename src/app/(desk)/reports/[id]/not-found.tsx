import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function ReportNotFound() {
  return (
    <div className="py-16 text-center">
      <p className="font-serif text-3xl">That report is not here</p>
      <p className="mx-auto mt-3 max-w-sm text-[15px] text-ink-2">It may have been deleted, or the link may be mistyped.</p>
      <Link href="/reports" className={`${buttonClass("outline")} mt-6`}>
        Back to your reports
      </Link>
    </div>
  );
}
