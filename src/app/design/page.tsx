import type { Metadata } from "next";
import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand/logo";
import * as Icons from "@/components/icons";
import { ModeSwitch } from "@/components/mode-switch";
import { Button } from "@/components/ui/button";
import { Cite } from "@/components/ui/cite";
import { Keycap } from "@/components/ui/keycap";
import { Tag } from "@/components/ui/tag";
import { DesignLab } from "./lab";

export const metadata: Metadata = { title: "Design system" };

const swatches = [
  ["paper", "Page"], ["paper-2", "Recessed"], ["card", "Sheet"], ["rule-strong", "Rules"], ["ink-3", "Faint ink"], ["ink", "Ink"],
  ["pen", "Red pen"], ["marker", "Highlighter"], ["good", "Good"], ["caution", "Caution"], ["alert", "Alert"], ["cool", "Note"],
] as const;

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-rule py-10 md:grid-cols-[13rem_1fr] md:gap-10">
      <div>
        <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">{title}</h2>
        {note && <p className="mt-2 max-w-[13rem] text-[13px] leading-snug text-ink-3">{note}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function DesignPage() {
  const icons = Object.entries(Icons).filter(([k]) => k.endsWith("Icon"));
  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" aria-label="Marginalia home">
          <Logo />
        </Link>
        <ModeSwitch />
      </header>
      <div aria-hidden className="h-[3px] border-y border-ink/80" />

      <div className="py-12">
        <h1 className="font-serif text-5xl tracking-[-0.02em]">Design system</h1>
        <p className="mt-3 max-w-lg font-serif text-lg text-ink-2">Paper, ink and a red pen. Everything here exists to make reading and checking easier.</p>
      </div>

      <Section title="Mark" note="A page, a margin rule, and a pen loop round one line.">
        <div className="flex items-end gap-8">
          <LogoMark className="size-20" />
          <LogoMark className="size-10" />
          <LogoMark className="size-6" />
        </div>
      </Section>

      <Section title="Colour" note="Switch Paper and Ink above. The highlighter is reserved for citations.">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-rule bg-rule sm:grid-cols-4">
          {swatches.map(([token, role]) => (
            <div key={token} className="bg-card">
              <div className="h-14 border-b border-rule" style={{ background: `var(--${token})` }} />
              <div className="px-2.5 py-2">
                <p className="font-mono text-[11px]">{token}</p>
                <p className="text-[12px] text-ink-3">{role}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type" note="A serif for reading and headings, a grotesque for the interface, mono for data.">
        <div className="grid gap-6">
          <p className="font-serif text-[2.6rem] leading-none tracking-[-0.02em]">Ask your documents</p>
          <p className="max-w-xl font-serif text-[18px] leading-[1.7] text-ink">
            Answers are set in a reading serif at a comfortable measure, because the product is mostly people reading <Cite n={1}>carefully sourced claims</Cite> and deciding whether to trust them.
          </p>
          <p className="text-[15px] text-ink-2">Interface text is a clean sans, a little tighter, so controls stay out of the way.</p>
          <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-ink-2">Labels and data are monospaced small caps</p>
        </div>
      </Section>

      <Section title="Buttons" note="Primary actions are typewriter keys: solid, with a hard bottom edge that flattens when pressed.">
        <div className="flex flex-wrap items-center gap-4">
          <Button tone="ink">Ask a question</Button>
          <Button tone="outline">Upload</Button>
          <Button tone="pen">Stop</Button>
          <Button tone="danger">Delete</Button>
          <Button tone="plain">Cancel</Button>
          <Button tone="ink" size="sm">Small</Button>
          <Button tone="outline" size="icon" aria-label="Search"><Icons.SearchIcon /></Button>
          <Button tone="ink" disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Tags" note="Label-maker tags: square corners, small caps. Never pills.">
        <div className="flex flex-wrap gap-2">
          <Tag>draft</Tag>
          <Tag tone="marker">cited</Tag>
          <Tag tone="pen">streaming</Tag>
          <Tag tone="good">indexed</Tag>
          <Tag tone="caution">processing</Tag>
          <Tag tone="alert">failed</Tag>
          <Tag tone="cool">pdf</Tag>
        </div>
      </Section>

      <Section title="Forms" note="Ruled-line fields. The line thickens and turns red on focus.">
        <DesignLab />
      </Section>

      <Section title="Keys" note="Shortcuts are shown as keycaps.">
        <p className="flex items-center gap-2 text-sm text-ink-2">
          Send with <Keycap>⌘</Keycap>
          <Keycap>Enter</Keycap>, stop with <Keycap>Esc</Keycap>
        </p>
      </Section>

      <Section title="Citations" note="The marker colour means one thing: this is sourced.">
        <p className="max-w-xl font-serif text-[18px] leading-[1.7]">
          The trial <Cite n={1}>found no benefit above 40 mg</Cite>, and the authors <Cite n={2}>recommend keeping the current ceiling</Cite>.
        </p>
      </Section>

      <Section title="Icons" note="Drawn for this project on a shared 20px grid.">
        <div className="grid grid-cols-4 gap-px overflow-hidden rounded-[4px] border border-rule bg-rule sm:grid-cols-7">
          {icons.map(([name, Icon]) => {
            const C = Icon as React.ComponentType;
            return (
              <div key={name} className="flex flex-col items-center gap-2 bg-card px-1 py-4 text-ink-2">
                <C />
                <span className="font-mono text-[10px]">{name.replace("Icon", "")}</span>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
