import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Map as LeafletMap } from "leaflet";
import { getPopupPlacement, getVisibleCenterY, SHEET_HALF_VISIBLE_RATIO, SHEET_MIN_VISIBLE_PX } from "./mapInsets";

const mapOf = (height: number) =>
  ({ getContainer: () => ({ getBoundingClientRect: () => ({ top: 0, height }) }) }) as unknown as LeafletMap;

function setup(snap: "min" | "half", controlsBottom: number) {
  document.body.innerHTML = `
    <div class="map-top-right-controls"></div>
    <div class="bottom-sheet bottom-sheet--${snap}"></div>
    <nav class="mobile-nav-bar"></nav>`;
  const controls = document.querySelector(".map-top-right-controls")!;
  controls.getBoundingClientRect = () => ({ bottom: controlsBottom }) as DOMRect;
  Object.defineProperty(document.querySelector(".mobile-nav-bar"), "offsetHeight", { value: 56 });
}

describe("getVisibleCenterY", () => {
  beforeEach(() => vi.stubGlobal("innerHeight", 840));
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("半分のシートでは、操作ボタンとシートの上端の中央を返すこと", () => {
    setup("half", 64);
    // シートの上端は 840 - 56 - 504 = 280
    expect(getVisibleCenterY(mapOf(840))).toBe((64 + 280) / 2);
  });

  it("最小のシートでは、操作ボタンと最小シートの上端の中央を返すこと", () => {
    setup("min", 64);
    expect(getVisibleCenterY(mapOf(840))).toBe((64 + 730) / 2);
  });

  it("見えている範囲が狭いときは操作ボタンの分を差し引かないこと", () => {
    vi.stubGlobal("innerHeight", 360);
    setup("half", 64);
    // シートの上端は 360 - 56 - 216 = 88 で、ボタンの下には 24px しか残らない
    expect(getVisibleCenterY(mapOf(360))).toBe(44);
  });

  it("シートの高さの定数が bottom-sheet.css と一致すること", () => {
    const css = readFileSync(resolve(__dirname, "../../styles/bottom-sheet.css"), "utf8");
    const visible = (snap: string) =>
      css.match(new RegExp(`\\.bottom-sheet--${snap} \\{\\s*transform: translateY\\(calc\\(100% - ([0-9a-z]+)`))?.[1];

    expect(visible("min")).toBe(`${SHEET_MIN_VISIBLE_PX}px`);
    expect(visible("half")).toBe(`${SHEET_HALF_VISIBLE_RATIO * 100}vh`);
  });
});

describe("getPopupPlacement", () => {
  beforeEach(() => vi.stubGlobal("innerHeight", 840));
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  /** 上限いっぱいの吹き出しの上端（吹き出しの下端はピンの先端から 54px 上） */
  const popupTop = ({ pinY, maxHeight }: { pinY: number; maxHeight: number }) => pinY - 54 - maxHeight;

  it("上限の高さの吹き出しが操作ボタンの下に収まる位置までピンを下げること", () => {
    setup("min", 64);
    const placement = getPopupPlacement(mapOf(840));

    expect(placement.maxHeight).toBe(420);
    expect(popupTop(placement)).toBeGreaterThan(64);
    // 最小のシートの上端は 840 - 56 - 54 = 730
    expect(placement.pinY).toBeLessThan(730);
  });

  it("背の低い画面では吹き出しの上限を縮め、ピンもシートの上に残すこと", () => {
    setup("min", 64);
    const placement = getPopupPlacement(mapOf(667));

    expect(placement.maxHeight).toBeLessThan(420);
    expect(popupTop(placement)).toBeGreaterThan(64);
    expect(placement.pinY).toBeLessThan(557);
  });

  it("中央に置いても収まる高い画面では、ピンを中央のままにすること", () => {
    document.body.innerHTML = "";
    expect(getPopupPlacement(mapOf(1200))).toEqual({ pinY: 600, maxHeight: 420 });
  });
});
