import { Profiler } from "react";
import { render, screen, cleanup, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  SaunaMapProvider,
  useSaunaMapActions,
  useSaunaUIActions,
  useVisitFilterActions,
  useVisitsData,
} from "../../context";
import { SaunaMapLayer } from "./SaunaMapLayer";

// 結果が見えているかの判定は FitResultsControl.test.tsx が担う。ここでは出す条件だけを確かめる
vi.mock("./FitResultsControl", () => ({
  FitResultsControl: ({ visits }: { visits: unknown[] }) => <p>結果 {visits.length} 件の移動ボタン</p>,
}));

vi.mock("leaflet", async (importOriginal) => {
  const actual = await importOriginal<typeof import("leaflet")>();
  return {
    ...actual,
    map: vi.fn(),
  };
});

describe("SaunaMapLayer", () => {
  beforeEach(() => {
    // jsdom に無い。記録を選んで地図が動くと markercluster が呼ぶ
    Element.prototype.getAnimations = () => [];
    const store: Record<string, string> = {};
    const mockLocalStorage = {
      getItem: vi.fn((key: string) => store[key] || null),
      setItem: vi.fn((key: string, value: string) => {
        store[key] = value.toString();
      }),
      removeItem: vi.fn((key: string) => {
        delete store[key];
      }),
      clear: vi.fn(() => {
        for (const key in store) {
          delete store[key];
        }
      }),
    };

    Object.defineProperty(window, "localStorage", {
      value: mockLocalStorage,
      writable: true,
    });

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        // jsdom の地図は大きさが 0 で、移動のアニメーションの計算が NaN になるため動きを止める
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "getAnimations");
  });

  it("renders map layer controls inside SaunaMapProvider", () => {
    const setCurrentLocation = vi.fn();

    render(
      <SaunaMapProvider>
        <SaunaMapLayer
          currentLocation={null}
          setCurrentLocation={setCurrentLocation}
        />
      </SaunaMapProvider>
    );

    expect(screen.getByRole("button", { name: "拡大" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "縮小" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "現在地へ移動" })).toBeInTheDocument();
  });

  it("loads map tiles with CORS so the service worker can cache them", () => {
    const { container } = render(
      <SaunaMapProvider>
        <SaunaMapLayer currentLocation={null} setCurrentLocation={vi.fn()} />
      </SaunaMapProvider>
    );

    // no-cors だと応答が opaque (status 0) になり、sw.js のタイルキャッシュに入らない
    const tiles = container.querySelectorAll<HTMLImageElement>("img.leaflet-tile");
    expect(tiles.length).toBeGreaterThan(0);
    tiles.forEach((tile) => expect(tile.getAttribute("crossorigin")).toBe("anonymous"));
  });

  it("does not re-render the map when a toast is shown", () => {
    let showToast: ReturnType<typeof useSaunaUIActions>["showToast"] = () => {};
    function ToastTrigger() {
      ({ showToast } = useSaunaUIActions());
      return null;
    }
    const onRender = vi.fn();

    render(
      <SaunaMapProvider>
        <ToastTrigger />
        <Profiler id="map" onRender={onRender}>
          <SaunaMapLayer currentLocation={null} setCurrentLocation={vi.fn()} />
        </Profiler>
      </SaunaMapProvider>
    );
    onRender.mockClear();

    // UI 状態全体を購読すると、通知 1 件で地図とマーカー全体が再描画される
    act(() => showToast("保存しました", "success"));

    expect(onRender).not.toHaveBeenCalled();
  });

  it("結果の範囲への移動ボタンは、絞り込みで件数が減っていて、詳細を開いていないときだけ置く", () => {
    let actions = {} as ReturnType<typeof useVisitFilterActions> & ReturnType<typeof useSaunaMapActions>;
    let visits: ReturnType<typeof useVisitsData>["visits"] = [];
    function Probe() {
      actions = { ...useVisitFilterActions(), ...useSaunaMapActions() };
      ({ visits } = useVisitsData());
      return null;
    }
    render(
      <SaunaMapProvider>
        <Probe />
        <SaunaMapLayer currentLocation={null} setCurrentLocation={vi.fn()} />
      </SaunaMapProvider>
    );
    const control = () => screen.queryByText(/件の移動ボタン/);
    expect(control()).not.toBeInTheDocument();

    // 並び順だけの変更では件数が減らない
    act(() => actions.setFilters((prev) => ({ ...prev, sort: "oldest" })));
    expect(control()).not.toBeInTheDocument();

    act(() => actions.setFilters((prev) => ({ ...prev, search: visits[0].name })));
    expect(control()).toBeInTheDocument();

    act(() => actions.handleSelectVisit(visits[0]));
    expect(control()).not.toBeInTheDocument();
    act(() => actions.handleCloseDetail());
    expect(control()).toBeInTheDocument();

    // 表示エリアでの絞り込みは、地図を動かすと結果も変わる
    act(() => actions.setFilters((prev) => ({ ...prev, filterByBounds: true })));
    expect(control()).not.toBeInTheDocument();
  });
});
