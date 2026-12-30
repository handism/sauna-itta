import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Map as LeafletMap } from "leaflet";
import { getVisiblePinY, SHEET_HALF_VISIBLE_RATIO, SHEET_MIN_VISIBLE_PX } from "./mapInsets";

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
