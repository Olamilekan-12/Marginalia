/** An in-tray with a sheet sliding in and a red pen tick on it. Drawn for the drop zone, same ink and pen colours as the logo. */
export function TrayArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 84" fill="none" aria-hidden="true" className={className}>
      <path d="M34 8h46l12 12v38H34V8Z" className="fill-card stroke-rule-strong" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M80 8v12h12" className="stroke-rule-strong" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M43 29h34M43 38h34M43 47h20" className="stroke-rule" strokeWidth="1.6" strokeLinecap="round" />
      <path d="m66 49 5 5 10-12" className="stroke-pen" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 52h26l4 8h32l4-8h26v18a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V52Z" className="fill-paper-2 stroke-ink" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
