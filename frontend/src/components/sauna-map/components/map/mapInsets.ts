import type { Map as LeafletMap } from "leaflet";

/**
 * デスクトップで地図の左側を覆っているサイドバーの幅（px）。
 * 折りたたみ中（.collapsed）や未描画のときは 0 を返す。
 */
export function getCoveredWidth(map: LeafletMap): number {
  const sidebar = document.querySelector(".sidebar:not(.collapsed)");
  if (!sidebar) return 0;
  const sidebarRect = sidebar.getBoundingClientRect();
  const containerRect = map.getContainer().getBoundingClientRect();
  const covered = sidebarRect.right - containerRect.left;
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

/** 吹き出しの高さの上限（px）。これを超える分は中（.popup-body）でスクロールさせる */
const POPUP_MAX_HEIGHT = 420;
/** 上限を縮めても、施設名とボタンが入る高さは残す */
const POPUP_MIN_HEIGHT = 200;
/** ピンの先端から吹き出しの下端までの距離（よく行く施設の大きいピン 40px ＋ 吹き出しの足） */
const POPUP_PIN_OFFSET = 54;
/** 吹き出しと操作ボタンの間隔 */
const POPUP_TOP_GAP = 8;
/** ピンの先端と、下端の帰属表示・シートの間隔 */
const POPUP_BOTTOM_GAP = 32;

/**
 * 右上の操作ボタンと、（モバイルなら）ボトムシートに挟まれた「見えている範囲」の y 座標
 * （地図の上端から、px）。
 *
 * 選択と同時にシートも動き始めるため、シートの上端は実測せず（途中の位置になる）、
 * スナップ位置のクラスから止まった後の高さを求める。
 */
function getVisibleRange(map: LeafletMap): { top: number; bottom: number } {
  const containerRect = map.getContainer().getBoundingClientRect();
  const navHeight = document.querySelector<HTMLElement>(".mobile-nav-bar")?.offsetHeight ?? 0;
  const sheet = document.querySelector(".bottom-sheet");
  let sheetHeight = 0;
  if (sheet) {
    sheetHeight = sheet.classList.contains("bottom-sheet--half")
      ? window.innerHeight * SHEET_HALF_VISIBLE_RATIO
      : SHEET_MIN_VISIBLE_PX;
  }
  const bottom = containerRect.height - navHeight - sheetHeight;

  const controlsBottom = getControlsBottom(map);
  const top = bottom - controlsBottom >= MIN_VISIBLE_HEIGHT ? controlsBottom : 0;

  return { top, bottom };
}

/** モバイルで、見えている範囲の中央の y 座標。記録を選んだときにピンを置く高さに使う */
export function getVisibleCenterY(map: LeafletMap): number {
  const { top, bottom } = getVisibleRange(map);
  return (top + bottom) / 2;
}

/**
 * 吹き出しを開いたときの、ピンの先端の y 座標と吹き出しの高さの上限。
 *
 * 吹き出しはピンの上に伸びるので、上限の高さでも上が切れない位置までピンを下げる。
 * 実際の高さではなく上限で決めるのは、「続きを読む」で後から伸びても切れないようにするため。
 */
export function getPopupPlacement(map: LeafletMap): { pinY: number; maxHeight: number } {
  const { top, bottom } = getVisibleRange(map);
  const available = bottom - top - POPUP_TOP_GAP - POPUP_PIN_OFFSET - POPUP_BOTTOM_GAP;
  const maxHeight = Math.max(POPUP_MIN_HEIGHT, Math.min(POPUP_MAX_HEIGHT, available));
  const pinY = Math.max((top + bottom) / 2, top + POPUP_TOP_GAP + maxHeight + POPUP_PIN_OFFSET);
  return { pinY, maxHeight };
}
