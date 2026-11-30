import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ConversationRow } from "@/lib/desk/conversations";
import { ConversationEntry } from "./conversation-row";

const row: ConversationRow = { id: "c1", title: "Dosing guidance", pinned: false, created_at: "2026-11-01T00:00:00Z", last_message_at: new Date().toISOString() };

function setup(over: Partial<React.ComponentProps<typeof ConversationEntry>> = {}) {
  const handlers = { onRename: vi.fn(), onPin: vi.fn(), onRemove: vi.fn() };
  render(
    <ul>
      <ConversationEntry row={row} active={false} {...handlers} {...over} />
    </ul>,
  );
  return handlers;
}

describe("ConversationEntry", () => {
  it("links to the conversation and marks the open one as the current page", () => {
    setup({ active: true });
    const link = screen.getByRole("link", { name: /Dosing guidance/ });
    expect(link).toHaveAttribute("href", "/desk/c1");
    expect(link).toHaveAttribute("aria-current", "page");
  });

  it("does not mark an inactive conversation as current", () => {
    setup();
    expect(screen.getByRole("link")).not.toHaveAttribute("aria-current");
  });

  it("pin and delete call their handlers, and pin reports its state", async () => {
    const user = userEvent.setup();
    const h = setup({ row: { ...row, pinned: true } });
    const pin = screen.getByRole("button", { name: 'Unpin "Dosing guidance"' });
    expect(pin).toHaveAttribute("aria-pressed", "true");
    await user.click(pin);
    await user.click(screen.getByRole("button", { name: 'Delete "Dosing guidance"' }));
    expect(h.onPin).toHaveBeenCalledTimes(1);
    expect(h.onRemove).toHaveBeenCalledTimes(1);
  });

  describe("renaming in place", () => {
    const start = async () => {
      const user = userEvent.setup();
      const h = setup();
      await user.click(screen.getByRole("button", { name: 'Rename "Dosing guidance"' }));
      return { user, h, field: screen.getByRole("textbox", { name: /Rename/ }) as HTMLInputElement };
    };

    it("opens a focused field holding the current title", async () => {
      const { field } = await start();
      expect(field).toHaveFocus();
      expect(field.value).toBe("Dosing guidance");
    });

    it("saves a trimmed new title on Enter", async () => {
      const { user, h, field } = await start();
      await user.clear(field);
      await user.type(field, "  A better title  {Enter}");
      expect(h.onRename).toHaveBeenCalledExactlyOnceWith("A better title");
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });

    it("cancels on Escape without saving, even though the field then loses focus", async () => {
      const { user, h, field } = await start();
      await user.clear(field);
      await user.type(field, "Discarded{Escape}");
      expect(h.onRename).not.toHaveBeenCalled();
      expect(screen.getByRole("link", { name: /Dosing guidance/ })).toBeInTheDocument();
    });

    it("quietly ignores an unchanged title when focus leaves", async () => {
      const { user, h } = await start();
      await user.tab();
      expect(h.onRename).not.toHaveBeenCalled();
    });

    it("never saves an empty title, so a stray click cannot erase a name", async () => {
      const { user, h, field } = await start();
      await user.clear(field);
      await user.keyboard("{Enter}");
      expect(h.onRename).not.toHaveBeenCalled();
      expect(screen.getByRole("link", { name: /Dosing guidance/ })).toBeInTheDocument();
    });

    it("saves once, not twice, when Enter and the resulting blur arrive in the same tick", async () => {
      // Some browsers fire blur as the focused field is removed. Delivering both inside one act() keeps
      // the field mounted for the second event, which is the only way to reproduce that here.
      const { user, h, field } = await start();
      await user.clear(field);
      await user.type(field, "Once only");
      act(() => {
        fireEvent.keyDown(field, { key: "Enter" });
        fireEvent.blur(field);
      });
      expect(h.onRename).toHaveBeenCalledTimes(1);
    });

    it("saves on blur when the title really changed", async () => {
      const { user, h, field } = await start();
      await user.clear(field);
      await user.type(field, "Changed by blur");
      await user.tab();
      expect(h.onRename).toHaveBeenCalledExactlyOnceWith("Changed by blur");
    });
  });
});
