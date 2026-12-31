import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { useUIState } from "./useUIState";

describe("useUIState", () => {
  it("should initialize with all modals closed", () => {
    const { result } = renderHook(() => useUIState());
    expect(result.current.isShareViewOpen).toBe(false);
    expect(result.current.isFilterPanelOpen).toBe(false);
    expect(result.current.isDeleteConfirmOpen).toBe(false);
    expect(result.current.isMobileMenuOpen).toBe(false);
  });

  it("should toggle and control filter panel", () => {
    const { result } = renderHook(() => useUIState());

    expect(result.current.isFilterPanelOpen).toBe(false);

    act(() => {
      result.current.toggleFilterPanel();
    });

    expect(result.current.isFilterPanelOpen).toBe(true);

    act(() => {
      result.current.closeFilterPanel();
    });

    expect(result.current.isFilterPanelOpen).toBe(false);
  });

  it("開いているモーダルを閉じる操作だけが閉じる", () => {
    const { result } = renderHook(() => useUIState());

    act(() => {
      result.current.openDeleteConfirm();
    });
    expect(result.current.isDeleteConfirmOpen).toBe(true);

    // 別のモーダルを閉じる操作では、削除確認は閉じない
    act(() => {
      result.current.closeShareView();
    });
    expect(result.current.isDeleteConfirmOpen).toBe(true);

    act(() => {
      result.current.closeDeleteConfirm();
    });
    expect(result.current.isDeleteConfirmOpen).toBe(false);

    act(() => {
      result.current.openShareView();
    });
    expect(result.current.isShareViewOpen).toBe(true);

    act(() => {
      result.current.closeDeleteConfirm();
    });
    expect(result.current.isShareViewOpen).toBe(true);

    act(() => {
      result.current.closeShareView();
    });
    expect(result.current.isShareViewOpen).toBe(false);
  });

  it("should toggle mobile menu", () => {
    const { result } = renderHook(() => useUIState());

    expect(result.current.isMobileMenuOpen).toBe(false);

    act(() => {
      result.current.toggleMobileMenu();
    });

    expect(result.current.isMobileMenuOpen).toBe(true);

    act(() => {
      result.current.closeMobileMenu();
    });

    expect(result.current.isMobileMenuOpen).toBe(false);
  });

  describe("モバイルメニューを外側の操作で閉じる", () => {
    function openMenuWithElement() {
      const hook = renderHook(() => useUIState());
      const menu = document.createElement("div");
      const inside = document.createElement("button");
      menu.appendChild(inside);
      document.body.appendChild(menu);
      hook.result.current.mobileMenuRef.current = menu;

      act(() => {
        hook.result.current.toggleMobileMenu();
      });
      expect(hook.result.current.isMobileMenuOpen).toBe(true);

      return { ...hook, menu, inside };
    }

    afterEach(() => {
      document.body.innerHTML = "";
    });

    it("メニュー内のポインター操作では閉じず、外側の操作で閉じる", () => {
      const { result, inside } = openMenuWithElement();

      act(() => {
        inside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(result.current.isMobileMenuOpen).toBe(true);

      act(() => {
        document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(result.current.isMobileMenuOpen).toBe(false);
    });

    it("Escape で閉じ、ほかのキーでは閉じない", () => {
      const { result } = openMenuWithElement();

      act(() => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      });
      expect(result.current.isMobileMenuOpen).toBe(true);

      act(() => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });
      expect(result.current.isMobileMenuOpen).toBe(false);
    });

    it("閉じたらリスナーを外す", () => {
      const { result } = openMenuWithElement();
      const removeSpy = vi.spyOn(document, "removeEventListener");

      act(() => {
        result.current.closeMobileMenu();
      });

      expect(removeSpy).toHaveBeenCalledWith("pointerdown", expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
      removeSpy.mockRestore();
    });
  });

  it("フィルターパネルを open / toggle で開閉できる", () => {
    const { result } = renderHook(() => useUIState());

    act(() => {
      result.current.openFilterPanel();
    });
    expect(result.current.isFilterPanelOpen).toBe(true);

    act(() => {
      result.current.toggleFilterPanel();
    });
    expect(result.current.isFilterPanelOpen).toBe(false);
  });

  it("破棄の確認は、破棄すると答えたときだけ続きの操作を1回実行する", () => {
    const { result } = renderHook(() => useUIState());
    const onDiscard = vi.fn();

    act(() => result.current.openDiscardConfirm(onDiscard));
    expect(result.current.isDiscardConfirmOpen).toBe(true);
    act(() => result.current.closeDiscardConfirm());
    act(() => result.current.confirmDiscard());
    expect(onDiscard).not.toHaveBeenCalled();

    act(() => result.current.openDiscardConfirm(onDiscard));
    act(() => result.current.confirmDiscard());
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(result.current.isDiscardConfirmOpen).toBe(false);
  });
});
