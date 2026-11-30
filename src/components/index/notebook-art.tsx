/** An open notebook with a pen laid across it. Drawn for the empty states, in the same ink-and-pen colours as the logo. */
export function NotebookArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" fill="none" aria-hidden="true" className={className}>
      <path d="M10 22c24-6 48-6 70 6 22-12 46-12 70-6v70c-24-6-48-6-70 6-22-12-46-12-70-6V22Z" className="fill-card stroke-rule-strong" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M80 28v70" className="stroke-rule-strong" strokeWidth="1.4" />
      <path d="M24 44c14-3 28-2 44 3M24 56c14-3 28-2 44 3M24 68c14-3 28-2 36 2" className="stroke-rule" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M96 47c14-5 30-6 44-3M96 59c14-5 30-6 44-3" className="stroke-rule" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M100 74c8-5 18-6 28-2" className="stroke-pen" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M122 96 146 38l5 2-24 58-5-2Z" className="fill-ink stroke-ink" strokeWidth="1" strokeLinejoin="round" />
      <path d="m120 96-1 7 6-4" className="fill-pen stroke-pen" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
