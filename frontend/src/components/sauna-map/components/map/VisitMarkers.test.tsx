import { useState } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import L from "leaflet";
import { MapContainer } from "react-leaflet";
import { areVisitMarkersPropsEqual, createCustomClusterIcon, VisitMarkers } from "./VisitMarkers";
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
  const props = (visits: SaunaVisit[]) => ({ visits, editingId: null, onEdit: () => {} });

  it("同じ記録の配列が作り直されただけなら再描画しない", () => {
    const base = props([visit]);
    expect(areVisitMarkersPropsEqual(base, { ...base, visits: [visit] })).toBe(true);
  });

  it("場所を変えずに内容だけ編集した記録はピンとポップアップを描き直す", () => {
    const base = props([visit]);
    const edited = { ...visit, status: "visited" as const, rating: 4, comment: "最高" };
    expect(areVisitMarkersPropsEqual(base, { ...base, visits: [edited] })).toBe(false);
  });
});

describe("ピンの吹き出し", () => {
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
    { id: "b", name: "サウナB", lat: 43, lng: 141, date: "2026-07-24", comment: "", status: "visited" },
  ];

  function Harness({ enableClustering = true }: { enableClustering?: boolean }) {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    return (
      <>
        <button type="button" onClick={() => setSelectedId("a")}>
          一覧で選ぶ
        </button>
        <MapContainer center={[39, 140]} zoom={5} maxZoom={19} style={{ width: 800, height: 600 }}>
          <VisitMarkers
            visits={visits}
            editingId={null}
            selectedId={selectedId}
            enableClustering={enableClustering}
            onEdit={() => {}}
            onSelectVisit={(visit) => setSelectedId(visit.id)}
          />
        </MapContainer>
      </>
    );
  }

  const openTitles = () =>
    [...document.querySelectorAll(".leaflet-popup .popup-title")].map((el) => el.textContent);
  const pins = () => [...document.querySelectorAll<HTMLElement>(".custom-marker")];

  it.each([true, false])(
    "選んでいないピンを 1 回押すだけで吹き出しが開いたままになる（クラスタリング: %s）",
    async (enableClustering) => {
      render(<Harness enableClustering={enableClustering} />);
      expect(pins().length).toBeGreaterThan(0);

      await act(async () => pins()[0].click());

      // 選択でマーカーがクラスタの外へ作り直されても、吹き出しは残る
      expect(document.querySelectorAll(".sauna-marker--selected")).toHaveLength(1);
      expect(openTitles()).toHaveLength(1);
    }
  );

  it("一覧から選んだだけでは吹き出しを開かない", async () => {
    render(<Harness />);
    await act(async () => screen.getByRole("button", { name: "一覧で選ぶ" }).click());

    expect(document.querySelectorAll(".sauna-marker--selected")).toHaveLength(1);
    expect(openTitles()).toHaveLength(0);
  });
});
