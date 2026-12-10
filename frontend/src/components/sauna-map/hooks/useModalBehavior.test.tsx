import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { useModalBehavior } from "./useModalBehavior";

describe("useModalBehavior", () => {
  beforeEach(() => {
    document.body.style.overflow = "";
  });

  it("should set body overflow to hidden when isOpen is true and restore on unmount", () => {
    const onClose = vi.fn();
    const { unmount } = renderHook(({ isOpen }) => useModalBehavior(isOpen, onClose), {
      initialProps: { isOpen: true },
    });

    expect(document.body.style.overflow).toBe("hidden");

    unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("should call onClose when Escape key is pressed", () => {
    const onClose = vi.fn();
    renderHook(() => useModalBehavior(true, onClose));

    const event = new KeyboardEvent("keydown", { key: "Escape" });
    document.dispatchEvent(event);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

function TestModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const containerRef = useModalBehavior(isOpen, onClose);
  if (!isOpen) return null;
  return (
    <div ref={containerRef} tabIndex={-1}>
      <input type="hidden" name="token" />
      <button type="button">最初</button>
      <input aria-label="入力" />
      <button type="button">最後</button>
      <textarea aria-label="無効な欄" disabled />
      <select aria-label="無効な選択" disabled />
    </div>
  );
}

function pressTab(shiftKey = false) {
  const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey, cancelable: true });
  document.dispatchEvent(event);
  return event;
}

describe("useModalBehavior のフォーカス制御", () => {
  afterEach(() => {
    cleanup();
  });

  it("開いたら最初の操作できる要素へフォーカスし、閉じたら元の要素へ戻す", () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();

    const onClose = vi.fn();
    const { rerender } = render(<TestModal isOpen onClose={onClose} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "最初" }));

    rerender(<TestModal isOpen={false} onClose={onClose} />);
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("末尾で Tab を押すと先頭へ戻り、無効な要素では止まらない", () => {
    render(<TestModal isOpen onClose={vi.fn()} />);
    screen.getByRole("button", { name: "最後" }).focus();

    const event = pressTab();

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "最初" }));
  });

  it("先頭で Shift+Tab を押すと末尾へ移り、hidden の input では止まらない", () => {
    render(<TestModal isOpen onClose={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "最初" }));

    const event = pressTab(true);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "最後" }));
  });

  it("途中の要素での Tab はブラウザの移動に任せる", () => {
    render(<TestModal isOpen onClose={vi.fn()} />);
    screen.getByRole("textbox", { name: "入力" }).focus();

    expect(pressTab().defaultPrevented).toBe(false);
    expect(pressTab(true).defaultPrevented).toBe(false);
  });
});
