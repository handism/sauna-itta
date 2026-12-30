import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import L from "leaflet";
import { MapContainer } from "react-leaflet";
import { areVisitMarkersPropsEqual, createCustomClusterIcon, getClusterRadius, VisitMarkers } from "./VisitMarkers";
import { SaunaVisit } from "../../types";
import { getSaunaIcon } from "../common/markerIcon";

const markerWith = (icon: L.DivIcon) => ({ options: { icon } }) as L.Marker;

describe("createCustomClusterIcon", () => {
  it("should create divIcon with correct HTML structure and cluster count", () => {
    const cluster = { getChildCount: () => 3 };
    const icon = createCustomClusterIcon(cluster);

    expect(icon.options.className).toBe("custom-cluster-marker");
    expect(icon.options.html).toContain("sauna-cluster");
    expect(icon.options.html).toContain("sauna-cluster--small");
    expect(icon.options.html).toContain("sauna-cluster-icon");
    expect(icon.options.html).toContain("sauna-cluster-count");
    expect(icon.options.html).toContain(">3</span>");
  });

  it("should apply correct size class based on child count", () => {
    const mediumCluster = { getChildCount: () => 7 };
    const mediumIcon = createCustomClusterIcon(mediumCluster);
    expect(mediumIcon.options.html).toContain("sauna-cluster--medium");

    const largeCluster = { getChildCount: () => 25 };
    const largeIcon = createCustomClusterIcon(largeCluster);
    expect(largeIcon.options.html).toContain("sauna-cluster--large");
  });

  it("行きたい記録を含むクラスタにだけ星のバッジを付ける", () => {
    const visited = markerWith(getSaunaIcon({ rating: 4 }));
    const wishlist = markerWith(getSaunaIcon({ wishlist: true }));

    const withWishlist = createCustomClusterIcon({
      getChildCount: () => 2,
      getAllChildMarkers: () => [visited, wishlist],
    });
    expect(withWishlist.options.html).toContain("sauna-cluster-wishlist");

    // 件数が同じでも行きたいの有無でアイコンを取り違えない（キャッシュのキーに含める）
    const visitedOnly = createCustomClusterIcon({
      getChildCount: () => 2,
      getAllChildMarkers: () => [visited, visited],
    });
    expect(visitedOnly.options.html).not.toContain("sauna-cluster-wishlist");
  });
});

describe("getClusterRadius", () => {
  /** 整数へ丸めたズームで計算されるため、ズーム n.5 では画面上の間隔が 2^-0.5 倍に縮む */
  const WORST_SCALE = Math.SQRT1_2;
  const SMALLEST_CLUSTER = 42;

  it.each([4, 5, 6, 10, 18])("ズーム %i で間隔が最も縮んでも、クラスタの直径を下回らないこと", (zoom) => {
    expect(getClusterRadius(zoom) * WORST_SCALE).toBeGreaterThan(SMALLEST_CLUSTER);
  });

  it("日本全体が入るズームでは、地方の区別が残るよう範囲を控えめにすること", () => {
    expect(getClusterRadius(5)).toBeLessThan(getClusterRadius(6));
  });
});

describe("areVisitMarkersPropsEqual", () => {
  const visit: SaunaVisit = {
    id: "1",
    name: "サウナA",
    lat: 35,
    lng: 139,
    date: "2026-07-24",
    comment: "",
    status: "wishlist",
  };
  const props = (visits: SaunaVisit[]) => ({ visits, editingId: null });

  it("同じ記録の配列が作り直されただけなら再描画しない", () => {
    const base = props([visit]);
    expect(areVisitMarkersPropsEqual(base, { ...base, visits: [visit] })).toBe(true);
  });

  it("場所を変えずに内容だけ編集した記録はピンを描き直す", () => {
    const base = props([visit]);
    const edited = { ...visit, status: "visited" as const, rating: 4, comment: "最高" };
    expect(areVisitMarkersPropsEqual(base, { ...base, visits: [edited] })).toBe(false);
  });
});

describe("ピンの操作", () => {
  // jsdom の要素は大きさが 0 で、クラスタが表示範囲外のピンを描かないため、地図の大きさを与える
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    // markercluster 2 がアニメーションの終了待ちに使うが、jsdom には無い
    HTMLElement.prototype.getAnimations = () => [];
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const visits: SaunaVisit[] = [
    { id: "a", name: "サウナA", lat: 35, lng: 139, date: "2026-07-24", comment: "", status: "visited" },
    { id: "b", name: "サウナB", lat: 43, lng: 141, date: "2026-07-24", comment: "", status: "wishlist" },
  ];

  function Harness({ enableClustering = true, onSelect }: { enableClustering?: boolean; onSelect?: (id: string) => void }) {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    return (
      <MapContainer center={[39, 140]} zoom={5} maxZoom={19} style={{ width: 800, height: 600 }}>
        <VisitMarkers
          visits={visits}
          editingId={null}
          selectedId={selectedId}
          enableClustering={enableClustering}
          onSelectVisit={(visit) => {
            setSelectedId(visit.id);
            onSelect?.(visit.id);
          }}
        />
      </MapContainer>
    );
  }

  it.each([true, false])("1 回押すだけで選択を伝え、吹き出しは出さない（クラスタリング: %s）", async (enableClustering) => {
    const onSelect = vi.fn();
    render(<Harness enableClustering={enableClustering} onSelect={onSelect} />);

    await act(async () => screen.getByRole("button", { name: "サウナA" }).click());

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("a");
    expect(document.querySelectorAll(".sauna-marker--selected")).toHaveLength(1);
    expect(document.querySelector(".leaflet-popup")).toBeNull();
  });

  it.each(["Enter", " "])("キーボード（%j）でも選択できる", async (key) => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);

    await act(async () => {
      fireEvent.keyDown(screen.getByRole("button", { name: "サウナA" }), { key });
    });

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("行きたい記録のピンは、施設名に行きたいを添えて読み上げる", () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "サウナB（行きたい）" })).toHaveAttribute("title", "サウナB");
  });
});
