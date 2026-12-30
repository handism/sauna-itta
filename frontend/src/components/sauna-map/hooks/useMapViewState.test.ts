import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMapViewState } from "./useMapViewState";
import { SaunaVisit } from "../types";

const makeVisit = (id: string, lat: number, lng: number): SaunaVisit => ({
  id,
  name: `サウナ${id}`,
  lat,
  lng,
  rating: 5,
  comment: "",
  date: "2026-01-01",
});
const visits = [makeVisit("1", 34.95, 138.4), makeVisit("2", 35.73, 139.71)];

const setup = (initialVisits = visits) =>
  renderHook(({ list }) => useMapViewState(list), { initialProps: { list: initialVisits } });

describe("useMapViewState", () => {
  it("初期状態では何も選ばず、シートは最小にする", () => {
    const { result } = setup();

    expect(result.current).toMatchObject({
      hoveredId: null,
      selectedId: null,
      selectedVisit: undefined,
      mapTarget: null,
      snapPosition: "min",
      enableClustering: true,
      showBadges: false,
    });
  });

  it("選ぶと地図の移動先を決め、シートを半分まで開く", () => {
    const { result } = setup();
    act(() => result.current.selectVisit(visits[0]));

    expect(result.current).toMatchObject({
      selectedId: "1",
      hoveredId: "1",
      selectedVisit: visits[0],
      mapTarget: { lat: 34.95, lng: 138.4 },
      snapPosition: "half",
    });
  });

  it.each(["min", "half", "full"] as const)("閉じると、開く前のシート位置（%s）へ戻す", (before) => {
    const { result } = setup();
    act(() => result.current.setSnapPosition(before));
    act(() => result.current.selectVisit(visits[0]));
    // 詳細を開いたまま別の施設へ切り替えても、戻り先は最初に開く前の位置
    act(() => result.current.setSnapPosition("full"));
    act(() => result.current.selectVisit(visits[1]));
    act(() => result.current.closeVisit());

    expect(result.current).toMatchObject({ selectedId: null, hoveredId: null, mapTarget: null, snapPosition: before });
  });

  it("閉じるときに位置を指定できる。何も選んでいなければ指定が無い限り動かさない", () => {
    const { result } = setup();
    act(() => result.current.setSnapPosition("full"));
    act(() => result.current.closeVisit());
    expect(result.current.snapPosition).toBe("full");

    act(() => result.current.closeVisit("half"));
    expect(result.current.snapPosition).toBe("half");
  });

  it("詳細から編集しても地図を動かさず、終えたら詳細へ戻る", () => {
    const { result } = setup();
    act(() => result.current.selectVisit(visits[0]));
    const target = result.current.mapTarget;
    act(() => result.current.editVisit(visits[0]));
    expect(result.current.snapPosition).toBe("full");
    expect(result.current.mapTarget).toBe(target);

    act(() => result.current.finishEdit());
    expect(result.current).toMatchObject({ selectedId: "1", snapPosition: "half" });
  });

  it("編集中に「戻る」で選択が外れても、入力中のシートを動かさない", () => {
    const { result } = setup();
    act(() => result.current.editVisit(visits[0]));
    act(() => result.current.closeVisit());
    expect(result.current).toMatchObject({ selectedId: null, snapPosition: "full" });

    act(() => result.current.finishEdit());
    expect(result.current.snapPosition).toBe("min");
  });

  it("選んでいた記録が消えたら選択を外し、開く前の位置へ戻す", () => {
    const { result, rerender } = setup();
    act(() => result.current.setSnapPosition("half"));
    act(() => result.current.editVisit(visits[0]));
    rerender({ list: [visits[1]] });

    expect(result.current).toMatchObject({ selectedId: null, mapTarget: null, snapPosition: "half" });
  });

  it("ズームが 13 以上でバッジを出す", () => {
    const { result } = setup();
    act(() => result.current.handleZoomChange(13));
    expect(result.current.showBadges).toBe(true);
  });

  it("クラスタリングの有効・無効を切り替える", () => {
    const { result } = setup();
    act(() => result.current.toggleClustering());
    expect(result.current.enableClustering).toBe(false);
  });
});
