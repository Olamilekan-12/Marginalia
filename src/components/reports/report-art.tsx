/** A stack of sheets with a red ribbon marking the top one. Drawn for the empty reports list, in the logo's ink and pen colours. */
export function ReportArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" aria-hidden="true" className={className}>
      <path d="M30 24h70a4 4 0 0 1 4 4v68a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4Z" className="fill-paper-2 stroke-rule-strong" strokeWidth="1.6" />
      <path d="M24 17h70a4 4 0 0 1 4 4v68a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4Z" className="fill-card stroke-ink" strokeWidth="1.8" />
      <path d="M32 33h40M32 44h52M32 54h46M32 64h52M32 74h30" className="stroke-rule" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M74 17v26l7-5 7 5V17" className="fill-pen stroke-pen" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
