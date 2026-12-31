import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Map as LeafletMap } from "leaflet";
import {
  getVisibleAreaPadding,
  getVisiblePinY,
  hasVisiblePin,
  SHEET_HALF_VISIBLE_RATIO,
  SHEET_MIN_VISIBLE_PX,
} from "./mapInsets";

const mapOf = (height: number) =>
  ({ getContainer: () => ({ getBoundingClientRect: () => ({ top: 0, height }) }) }) as unknown as LeafletMap;

function setup(snap: "min" | "half" | "full", controlsBottom: number) {
  document.body.innerHTML = `
    <div class="map-top-right-controls"></div>
    <div class="bottom-sheet bottom-sheet--${snap}"></div>
    <nav class="mobile-nav-bar"></nav>`;
  const controls = document.querySelector(".map-top-right-controls")!;
  controls.getBoundingClientRect = () => ({ bottom: controlsBottom }) as DOMRect;
  Object.defineProperty(document.querySelector(".mobile-nav-bar"), "offsetHeight", { value: 56 });
}

describe("getVisiblePinY", () => {
  beforeEach(() => vi.stubGlobal("innerHeight", 840));
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("半分のシートでは、操作ボタンとシートの上端の中央を返すこと", () => {
    setup("half", 64);
    // シートの上端は 840 - 56 - 504 = 280
    expect(getVisiblePinY(mapOf(840))).toBe((64 + 280) / 2 + 16);
  });

  it("最小のシートでは、操作ボタンと最小シートの上端の中央を返すこと", () => {
    setup("min", 64);
    expect(getVisiblePinY(mapOf(840))).toBe((64 + 730) / 2 + 16);
  });

  it("全面のシート（編集中）では、閉じた後に戻る半分のシートの位置で計算すること", () => {
    setup("full", 64);
    expect(getVisiblePinY(mapOf(840))).toBe((64 + 280) / 2 + 16);
  });

  it("見えている範囲が狭いときは操作ボタンの分を差し引かないこと", () => {
    vi.stubGlobal("innerHeight", 360);
    setup("half", 64);
    // シートの上端は 360 - 56 - 216 = 88 で、ボタンの下には 24px しか残らない
    expect(getVisiblePinY(mapOf(360))).toBe(44 + 16);
  });

  it("シートの高さの定数が bottom-sheet.css と一致すること", () => {
    const css = readFileSync(resolve(__dirname, "../../styles/bottom-sheet.css"), "utf8");
    const visible = (snap: string) =>
      css.match(new RegExp(`\\.bottom-sheet--${snap} \\{\\s*transform: translateY\\(calc\\(100% - ([0-9a-z]+)`))?.[1];

    expect(visible("min")).toBe(`${SHEET_MIN_VISIBLE_PX}px`);
    expect(visible("half")).toBe(`${SHEET_HALF_VISIBLE_RATIO * 100}vh`);
  });
});

describe("見えている範囲の判定と余白", () => {
  /** 緯度をそのまま y、経度をそのまま x の座標として扱う地図 */
  const mapWith = (width: number, height: number) =>
    ({
      getContainer: () => ({ getBoundingClientRect: () => ({ top: 0, width, height }) }),
      latLngToContainerPoint: ([lat, lng]: [number, number]) => ({ x: lng, y: lat }),
    }) as unknown as LeafletMap;
  const at = (x: number, y: number) => [{ lat: y, lng: x }];

  beforeEach(() => vi.stubGlobal("innerHeight", 840));
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("半分のシートの裏にあるピンは見えていないとみなし、最小なら見えているとみなすこと", () => {
    setup("half", 64);
    expect(hasVisiblePin(mapWith(400, 840), at(200, 270))).toBe(true);
    expect(hasVisiblePin(mapWith(400, 840), at(200, 400))).toBe(false);
    setup("min", 64);
    expect(hasVisiblePin(mapWith(400, 840), at(200, 400))).toBe(true);
  });

  it("サイドバーの裏と画面の外のピンは見えていないとみなし、1 件でも見えていれば true を返すこと", () => {
    const sidebar = document.createElement("aside");
    sidebar.className = "sidebar";
    Object.defineProperty(sidebar, "offsetWidth", { value: 450 });
    document.body.appendChild(sidebar);
    const map = mapWith(1400, 900);

    expect(hasVisiblePin(map, at(300, 400))).toBe(false);
    expect(hasVisiblePin(map, at(700, 1000))).toBe(false);
    expect(hasVisiblePin(map, [...at(300, 400), ...at(700, 400)])).toBe(true);
    sidebar.classList.add("collapsed");
    expect(hasVisiblePin(map, at(300, 400))).toBe(true);
  });

  it("余白は覆われた分を除き、狭い範囲では使える高さが残るように詰めること", () => {
    setup("min", 64);
    expect(getVisibleAreaPadding(mapWith(400, 840))).toEqual({
      paddingTopLeft: [48, 64 + 48],
      paddingBottomRight: [48, 110 + 48],
    });

    // 320×568 の半分のシート: 見えているのは 64〜171.2px だけ
    vi.stubGlobal("innerHeight", 568);
    setup("half", 64);
    const { paddingTopLeft, paddingBottomRight } = getVisibleAreaPadding(mapWith(320, 568));
    expect(568 - paddingTopLeft[1] - paddingBottomRight[1]).toBeCloseTo((171.2 - 64) / 2);
  });
});
