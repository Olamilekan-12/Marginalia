import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function ConversationNotFound() {
  return (
    <div className="py-16 text-center">
      <p className="font-serif text-3xl">That conversation is not here</p>
      <p className="mx-auto mt-3 max-w-sm text-[15px] text-ink-2">It may have been deleted, or the link may be mistyped.</p>
      <Link href="/desk" className={`${buttonClass("outline")} mt-6`}>
        Back to your conversations
      </Link>
    </div>
  );
}
