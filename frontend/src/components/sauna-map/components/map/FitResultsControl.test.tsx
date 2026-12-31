import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import * as reactLeaflet from "react-leaflet";
import type { SaunaVisit } from "../../types";
import { FitResultsControl } from "./FitResultsControl";

vi.mock("react-leaflet", () => ({ useMap: vi.fn() }));

const visit = (id: string, lat: number, lng: number): SaunaVisit => ({
  id, name: id, lat, lng, date: "2026-01-01", comment: "", rating: 0,
});
const okinawa = [visit("a", 26.2, 127.7), visit("b", 26.4, 127.8)];

describe("FitResultsControl", () => {
  /** 地図上のピンの位置（px）。地図は 1000×800 */
  let point: { x: number; y: number };
  let handlers: Record<string, () => void>;
  let mockMap: Record<string, ReturnType<typeof vi.fn>>;
  let container: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    point = { x: 500, y: 2000 };
    handlers = {};
    container = document.createElement("div");
    container.tabIndex = 0;
    document.body.appendChild(container);
    container.getBoundingClientRect = () => ({ top: 0, width: 1000, height: 800 }) as DOMRect;
    mockMap = {
      getContainer: vi.fn(() => container),
      latLngToContainerPoint: vi.fn(() => point),
      flyToBounds: vi.fn(),
      on: vi.fn((names: string, fn: () => void) => names.split(" ").forEach((n) => (handlers[n] = fn))),
      off: vi.fn(),
    };
    vi.mocked(reactLeaflet.useMap).mockReturnValue(mockMap as unknown as ReturnType<typeof reactLeaflet.useMap>);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  const renderControl = (visits: SaunaVisit[]) => {
    const utils = render(<FitResultsControl visits={visits} snapPosition="min" isSidebarExpanded />);
    act(() => vi.advanceTimersByTime(20));
    return utils;
  };
  const button = () => screen.queryByRole("button", { name: /結果の範囲へ移動/ });

  it("結果がすべて画面の外なら出し、1 件でも見えていれば出さない", () => {
    renderControl(okinawa);
    expect(button()).toHaveAccessibleName("結果の範囲へ移動（2件）");

    cleanup();
    mockMap.latLngToContainerPoint.mockReturnValueOnce({ x: 500, y: 2000 }).mockReturnValue({ x: 500, y: 300 });
    renderControl(okinawa);
    expect(button()).not.toBeInTheDocument();
  });

  it("結果が 0 件なら出さない", () => {
    renderControl([]);
    expect(button()).not.toBeInTheDocument();
  });

  it("地図を動かして結果が見えたら消し、また外れたら出す", () => {
    renderControl(okinawa);
    point = { x: 500, y: 300 };
    act(() => handlers.moveend());
    expect(button()).not.toBeInTheDocument();

    point = { x: -10, y: 300 };
    act(() => handlers.moveend());
    expect(button()).toBeInTheDocument();
  });

  it("押すと結果全体の範囲へ移動し、消えるボタンに代えて地図へフォーカスを移す", () => {
    renderControl(okinawa);
    fireEvent.click(button()!);

    const [bounds, options] = mockMap.flyToBounds.mock.calls[0];
    expect(bounds.getSouth()).toBeCloseTo(26.2);
    expect(bounds.getNorth()).toBeCloseTo(26.4);
    expect(options).toMatchObject({ maxZoom: 12, paddingTopLeft: [48, 48], paddingBottomRight: [48, 48] });
    expect(container).toHaveFocus();
  });

  it("外したら地図の購読を解除する", () => {
    const { unmount } = renderControl(okinawa);
    unmount();
    expect(mockMap.off).toHaveBeenCalledWith("moveend resize", expect.any(Function));
  });
});
