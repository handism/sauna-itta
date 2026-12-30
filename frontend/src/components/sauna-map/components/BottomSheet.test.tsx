import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { BottomSheet } from "./BottomSheet";

describe("BottomSheet", () => {
  const onSnapChange = vi.fn();

  const renderSheet = (snapPosition: "min" | "half" | "full") =>
    render(
      <BottomSheet snapPosition={snapPosition} onSnapChange={onSnapChange} filteredCount={3}>
        <p>リスト本体</p>
      </BottomSheet>
    );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the handle as a button with aria-expanded and aria-controls", () => {
    renderSheet("min");

    const handle = screen.getByRole("button", { name: "パネルを開く" });
    expect(handle).toHaveAttribute("aria-expanded", "false");
    expect(handle).toHaveAttribute("aria-controls", "bottom-sheet-content");
    expect(document.getElementById("bottom-sheet-content")).toHaveTextContent("リスト本体");
  });

  it("exposes aria-expanded=true and a matching label when opened", () => {
    renderSheet("half");

    const handle = screen.getByRole("button", { name: "パネルを最大化する" });
    expect(handle).toHaveAttribute("aria-expanded", "true");
  });

  it("最小位置では画面外に残る中身を inert にし、開くと操作できるようにする", () => {
    const { unmount } = renderSheet("min");
    // ハンドル自体は最小位置でも操作できること
    expect(screen.getByRole("button", { name: "パネルを開く" })).not.toHaveAttribute("inert");
    expect(document.getElementById("bottom-sheet-content")).toHaveAttribute("inert");
    unmount();

    renderSheet("half");
    expect(document.getElementById("bottom-sheet-content")).not.toHaveAttribute("inert");
  });

  it("cycles snap positions on click", () => {
    renderSheet("half");

    fireEvent.click(screen.getByRole("button", { name: "パネルを最大化する" }));
    expect(onSnapChange).toHaveBeenCalledWith("full");
  });

  it("moves up one snap step on ArrowUp", () => {
    renderSheet("min");

    fireEvent.keyDown(screen.getByRole("button", { name: "パネルを開く" }), { key: "ArrowUp" });
    expect(onSnapChange).toHaveBeenCalledWith("half");
  });

  it("moves down one snap step on ArrowDown", () => {
    renderSheet("full");

    fireEvent.keyDown(screen.getByRole("button", { name: "パネルを閉じる" }), { key: "ArrowDown" });
    expect(onSnapChange).toHaveBeenCalledWith("half");
  });

  it("does not go below min on ArrowDown", () => {
    renderSheet("min");

    fireEvent.keyDown(screen.getByRole("button", { name: "パネルを開く" }), { key: "ArrowDown" });
    expect(onSnapChange).not.toHaveBeenCalled();
  });

  it("詳細を開いている間、下の一覧だけを inert にする", () => {
    render(
      <BottomSheet snapPosition="half" onSnapChange={onSnapChange} detail={<p>施設の詳細</p>} selectedVisitName="サウナA">
        <p>リスト本体</p>
      </BottomSheet>
    );

    expect(screen.getByText("リスト本体").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("施設の詳細").closest("[inert]")).toBeNull();
    // 施設名は詳細の見出しにあるので、つまみの下には重ねて出さない
    expect(screen.queryByText("サウナA")).toBeNull();
  });

  it("詳細を開いたまま最小にしたら、件数の代わりに施設名を出す", () => {
    render(
      <BottomSheet snapPosition="min" onSnapChange={onSnapChange} filteredCount={3} selectedVisitName="サウナA">
        <p>リスト本体</p>
      </BottomSheet>
    );

    expect(screen.getByText("サウナA")).toBeInTheDocument();
    expect(screen.queryByText("3件表示中")).toBeNull();
  });

  it("件数は最小位置のときだけ出す（開いているときは一覧の見出しと重複するため）", () => {
    const { unmount } = renderSheet("min");
    expect(screen.getByText("3件表示中")).toBeInTheDocument();
    unmount();

    renderSheet("half");
    expect(screen.queryByText("3件表示中")).toBeNull();
  });

  it("最上段でタップすると最小へ戻る", () => {
    renderSheet("full");

    fireEvent.click(screen.getByRole("button", { name: "パネルを閉じる" }));
    expect(onSnapChange).toHaveBeenCalledWith("min");
  });

  it("最上段で ArrowUp を押しても通知しない", () => {
    renderSheet("full");

    fireEvent.keyDown(screen.getByRole("button", { name: "パネルを閉じる" }), { key: "ArrowUp" });
    expect(onSnapChange).not.toHaveBeenCalled();
  });

  describe("スワイプ", () => {
    let now = 0;

    beforeEach(() => {
      now = 1_000;
      vi.spyOn(Date, "now").mockImplementation(() => now);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** startY から endY まで、elapsedMs かけて指を動かす */
    function swipe(handle: HTMLElement, startY: number, endY: number, elapsedMs: number) {
      fireEvent.touchStart(handle, { touches: [{ clientY: startY }] });
      fireEvent.touchMove(handle, { touches: [{ clientY: endY }] });
      now += elapsedMs;
      fireEvent.touchEnd(handle, { changedTouches: [{ clientY: endY }] });
    }

    const sheet = () => screen.getByRole("region", { name: "ボトムシートパネル" });

    it("ドラッグ中はクラスと移動量を付け、指を離すと元に戻す", () => {
      renderSheet("half");
      const handle = screen.getByRole("button", { name: "パネルを最大化する" });

      fireEvent.touchStart(handle, { touches: [{ clientY: 400 }] });
      expect(sheet()).toHaveClass("is-dragging");

      fireEvent.touchMove(handle, { touches: [{ clientY: 430 }] });
      expect(sheet().style.getPropertyValue("--drag-offset-y")).toBe("30px");

      now += 1_000;
      fireEvent.touchEnd(handle, { changedTouches: [{ clientY: 430 }] });
      expect(sheet()).not.toHaveClass("is-dragging");
      expect(sheet().style.getPropertyValue("--drag-offset-y")).toBe("0px");
      // 遅く短いドラッグはスナップを変えない
      expect(onSnapChange).not.toHaveBeenCalled();
    });

    it("端を越えて引っぱると移動量を 1/4 に抑える", () => {
      renderSheet("full");
      const handle = screen.getByRole("button", { name: "パネルを閉じる" });

      fireEvent.touchStart(handle, { touches: [{ clientY: 400 }] });
      fireEvent.touchMove(handle, { touches: [{ clientY: 300 }] });
      expect(sheet().style.getPropertyValue("--drag-offset-y")).toBe("-25px");
      cleanup();

      renderSheet("min");
      const minHandle = screen.getByRole("button", { name: "パネルを開く" });
      fireEvent.touchStart(minHandle, { touches: [{ clientY: 400 }] });
      fireEvent.touchMove(minHandle, { touches: [{ clientY: 480 }] });
      expect(sheet().style.getPropertyValue("--drag-offset-y")).toBe("20px");
    });

    it("50px を超えて上へゆっくり動かすと 1 段上げる", () => {
      renderSheet("min");
      swipe(screen.getByRole("button", { name: "パネルを開く" }), 500, 440, 1_000);
      expect(onSnapChange).toHaveBeenCalledWith("half");
    });

    it("50px を超えて下へゆっくり動かすと 1 段下げる", () => {
      renderSheet("full");
      swipe(screen.getByRole("button", { name: "パネルを閉じる" }), 300, 360, 1_000);
      expect(onSnapChange).toHaveBeenCalledWith("half");
    });

    it("短くても速いフリックなら 1 段動かす", () => {
      renderSheet("half");
      // 30px / 50ms = 0.6px/ms（閾値 0.4 を超える）
      swipe(screen.getByRole("button", { name: "パネルを最大化する" }), 400, 370, 50);
      expect(onSnapChange).toHaveBeenCalledWith("full");
    });

    it("強いフリックは最小から最上段・最上段から最小へ一気に動かす", () => {
      renderSheet("min");
      swipe(screen.getByRole("button", { name: "パネルを開く" }), 700, 450, 1_000);
      expect(onSnapChange).toHaveBeenLastCalledWith("full");
      cleanup();

      renderSheet("full");
      // 100px / 50ms = 2px/ms（閾値 1.2 を超える）
      swipe(screen.getByRole("button", { name: "パネルを閉じる" }), 300, 400, 50);
      expect(onSnapChange).toHaveBeenLastCalledWith("min");
    });

    it("端の段で同じ向きへ動かしても通知しない", () => {
      renderSheet("full");
      swipe(screen.getByRole("button", { name: "パネルを閉じる" }), 400, 340, 1_000);
      expect(onSnapChange).not.toHaveBeenCalled();
    });
  });
});
