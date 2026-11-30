import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { Button, buttonClass } from "./button";
import { TextField } from "./field";
import { Tabs } from "./tabs";
import { Tag } from "./tag";
import { Toggle } from "./toggle";

describe("cx", () => {
  it("lets the last Tailwind utility win and drops falsy values", () => {
    expect(cx("px-2 py-1", "px-4")).toBe("py-1 px-4");
    expect(cx("a", false && "b", undefined, "c")).toBe("a c");
  });
});

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("type", "button");
  });
  it("keeps its padding for the plain tone and ignores size there", () => {
    expect(buttonClass("plain", "lg")).not.toMatch(/\bh-12\b/);
    expect(buttonClass("ink", "lg")).toMatch(/\bh-12\b/);
  });
});

describe("Tag", () => {
  it("renders its children", () => {
    render(<Tag tone="marker">cited</Tag>);
    expect(screen.getByText("cited")).toBeInTheDocument();
  });
});

describe("TextField", () => {
  it("ties the label to the input", () => {
    render(<TextField label="Title" />);
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });
  it("announces an error and marks the field invalid, replacing the hint", () => {
    render(<TextField label="Title" hint="Helpful" error="Already taken" />);
    const input = screen.getByLabelText("Title");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Already taken");
    expect(screen.getByRole("alert")).toHaveTextContent("Already taken");
    expect(screen.queryByText("Helpful")).not.toBeInTheDocument();
  });
  it("uses the hint as the description when there is no error", () => {
    render(<TextField label="Title" hint="Helpful" />);
    expect(screen.getByLabelText("Title")).toHaveAccessibleDescription("Helpful");
  });
});

describe("Toggle", () => {
  it("is a switch that reflects and flips its state, and is operable from the label", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [on, setOn] = useState(false);
      return <Toggle checked={on} onCheckedChange={setOn} label="Show citations" hint="Inline markers" />;
    }
    render(<Harness />);
    const sw = screen.getByRole("switch", { name: /Show citations/ });
    expect(sw).toHaveAttribute("aria-checked", "false");
    await user.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByText("Show citations"));
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(sw).toHaveAccessibleDescription("Inline markers");
  });
});

describe("Tabs", () => {
  const items = [
    { value: "a", label: "Answer" },
    { value: "b", label: "Sources", count: 4 },
    { value: "c", label: "Notes" },
  ] as const;
  function Harness() {
    const [v, setV] = useState<"a" | "b" | "c">("a");
    return <Tabs label="Sections" value={v} onValueChange={setV} items={items} />;
  }

  it("exposes the ARIA tab pattern with a single tab stop", () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "Sections" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });
  it("moves with arrow keys, wraps at both ends, and supports Home and End", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const sel = () => screen.getByRole("tab", { selected: true }).textContent;
    screen.getAllByRole("tab")[0].focus();
    await user.keyboard("{ArrowRight}");
    expect(sel()).toContain("Sources");
    await user.keyboard("{End}");
    expect(sel()).toContain("Notes");
    await user.keyboard("{ArrowRight}");
    expect(sel()).toContain("Answer");
    await user.keyboard("{ArrowLeft}");
    expect(sel()).toContain("Notes");
    await user.keyboard("{Home}");
    expect(sel()).toContain("Answer");
  });
  it("moves real focus along with selection", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getAllByRole("tab")[0].focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Sources/ })).toHaveFocus();
  });
  it("shows a count when one is given", () => {
    render(<Harness />);
    expect(screen.getByRole("tab", { name: /Sources/ })).toHaveTextContent("4");
  });
});
