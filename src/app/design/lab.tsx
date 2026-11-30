"use client";

import { useState } from "react";
import { TextArea, TextField } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";

/** The interactive pieces, split out so the rest of the page can stay a server component. */
export function DesignLab() {
  const [tab, setTab] = useState<"answer" | "sources" | "notes">("answer");
  const [on, setOn] = useState(true);
  const [name, setName] = useState("");
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="grid content-start gap-8">
        <TextField label="Conversation title" placeholder="Dosing guidance, 2024 trial" value={name} onChange={(e) => setName(e.target.value)} hint="Shown in the index on the left." />
        <TextField label="Document name" defaultValue="Trial report.pdf" error="A document with this name already exists." />
        <TextArea label="Notes" rows={3} placeholder="Anything worth remembering about this source" />
      </div>
      <div className="grid content-start gap-8">
        <Tabs label="Answer sections" value={tab} onValueChange={setTab} items={[{ value: "answer", label: "Answer" }, { value: "sources", label: "Sources", count: 4 }, { value: "notes", label: "Notes" }]} />
        <p className="text-sm text-ink-2" role="status">
          Showing <span className="font-medium text-ink">{tab}</span>. Try the arrow keys, Home and End.
        </p>
        <Toggle checked={on} onCheckedChange={setOn} label="Show citations inline" hint="Turn off to read the answer without the markers." />
      </div>
    </div>
  );
}
