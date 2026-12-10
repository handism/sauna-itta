import { renderHook, act } from "@testing-library/react";
import { describe, it, expect } from "vitest";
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
});
