import type { Map as LeafletMap } from "leaflet";
import type { LatLng } from "../../types";

/**
 * デスクトップで地図の左側を覆っているサイドバーの幅（px）。
 * 折りたたみ中（.collapsed）や未描画のときは 0 を返す。
 */
export function getCoveredWidth(map: LeafletMap): number {
  const sidebar = document.querySelector<HTMLElement>(".sidebar:not(.collapsed)");
  if (!sidebar) return 0;
  const containerRect = map.getContainer().getBoundingClientRect();
  // ピンを選ぶと折りたたみから開き始めるため、getBoundingClientRect()（移動の途中の位置になる）
  // ではなく、transform を含まない配置から開き終えた後の右端を求める
  const covered = sidebar.offsetLeft + sidebar.offsetWidth;
  // サイドバーが地図の大半を覆うような狭い画面ではずらさない（マーカーが画面外へ出るため）
  if (covered <= 0 || covered >= containerRect.width / 2) return 0;
  return covered;
}

/**
 * モバイルで地図の下側を覆っているボトムシート（と下部ナビ）の高さ（px）。
 * 地図の半分以上を覆うとき（シートを全画面へ広げているとき）は 0 を返す。
 */
export function getCoveredHeight(map: LeafletMap): number {
  const containerRect = map.getContainer().getBoundingClientRect();
  let top = containerRect.bottom;
  for (const el of document.querySelectorAll(".bottom-sheet, .mobile-nav-bar")) {
    const rect = el.getBoundingClientRect();
    if (rect.height > 0) top = Math.min(top, rect.top);
  }
  const covered = containerRect.bottom - top;
  if (covered <= 0 || covered >= containerRect.height / 2) return 0;
  return covered;
}

/** 右上の操作ボタンの下端（地図の上端から、px）。まだ描画されていなければ 0 を返す */
export function getControlsBottom(map: LeafletMap): number {
  const controls = document.querySelector(".map-top-right-controls");
  if (!controls) return 0;
  return controls.getBoundingClientRect().bottom - map.getContainer().getBoundingClientRect().top;
}

/**
 * ボトムシートが止まったときに見えている高さ。bottom-sheet.css の
 * `.bottom-sheet--min` / `--half` と揃えること（mapInsets.test.ts が検査する）。
 */
export const SHEET_MIN_VISIBLE_PX = 54;
export const SHEET_HALF_VISIBLE_RATIO = 0.6;
/** 見えている範囲がこれより狭いときは、右上の操作ボタンの裏にも置けるものとして扱う */
const MIN_VISIBLE_HEIGHT = 80;
/** ピンの本体と評価・回数のバッジは先端より上に伸びるため、その分だけ先端を中央より下げる */
const PIN_BODY_OFFSET = 16;

/**
 * サイドバー・ボトムシート・下部ナビに覆われずに見えている、地図の範囲（地図の左上から、px）。
 *
 * シートは切り替えと同時に動き始めるため、上端は実測せず（途中の位置になる）、
 * スナップ位置のクラスから止まった後の高さを求める。
 */
export interface VisibleArea {
  left: number;
  right: number;
  bottom: number;
  /** 右上の操作ボタンを避けた上端。避けると狭くなりすぎるときは 0 */
  top: number;
}

export function getVisibleArea(map: LeafletMap): VisibleArea {
  const { width, height } = map.getContainer().getBoundingClientRect();
  const navHeight = document.querySelector<HTMLElement>(".mobile-nav-bar")?.offsetHeight ?? 0;
  const sheet = document.querySelector(".bottom-sheet");
  let sheetHeight = 0;
  if (sheet) {
    // 編集で全面に広げているときも、閉じると半分の位置（施設の詳細）へ戻る
    sheetHeight = sheet.classList.contains("bottom-sheet--min")
      ? SHEET_MIN_VISIBLE_PX
      : window.innerHeight * SHEET_HALF_VISIBLE_RATIO;
  }
  const bottom = height - navHeight - sheetHeight;

  const controlsBottom = getControlsBottom(map);
  const top = bottom - controlsBottom >= MIN_VISIBLE_HEIGHT ? controlsBottom : 0;

  return { left: getCoveredWidth(map), right: width, top, bottom };
}

/**
 * モバイルで、右上の操作ボタンとボトムシートに挟まれた「見えている範囲」の中央にピンを置くときの、
 * 先端の y 座標（地図の上端から、px）。
 */
export function getVisiblePinY(map: LeafletMap): number {
  const { top, bottom } = getVisibleArea(map);
  return (top + bottom) / 2 + PIN_BODY_OFFSET;
}

/** 地図の見えている範囲に、ピンが 1 つでもあるか */
export function hasVisiblePin(map: LeafletMap, points: LatLng[]): boolean {
  const { left, right, bottom } = getVisibleArea(map);
  return points.some(({ lat, lng }) => {
    const { x, y } = map.latLngToContainerPoint([lat, lng]);
    // 右上の操作ボタンの左側は見えているので、上端は地図の端から数える
    return x >= left && x <= right && y >= PIN_BODY_OFFSET && y <= bottom;
  });
}

/** 見えている範囲の縁とピンの間に空ける余白の上限（px）。ピンは地点から上へ最大 40px 伸びる */
const FIT_EDGE_PADDING = 48;

/**
 * 見えている範囲へ `fitBounds` / `flyToBounds` するときの余白。
 * シートが半分の位置では見えている範囲が狭く、固定の余白だと残りが無くなるため、範囲に応じて詰める。
 */
export function getVisibleAreaPadding(map: LeafletMap): {
  paddingTopLeft: [number, number];
  paddingBottomRight: [number, number];
} {
  const { height } = map.getContainer().getBoundingClientRect();
  const { left, right, top, bottom } = getVisibleArea(map);
  const edge = (length: number) => Math.min(FIT_EDGE_PADDING, Math.max(length, 0) / 4);
  const x = edge(right - left);
  const y = edge(bottom - top);
  return { paddingTopLeft: [left + x, top + y], paddingBottomRight: [x, height - bottom + y] };
}
