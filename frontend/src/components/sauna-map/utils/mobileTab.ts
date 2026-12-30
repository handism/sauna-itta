import type { MobileTab } from "../types";

const PARAM = "view";

/** 別の画面から、地図画面を指定の状態（一覧・追加）で開くリンク先 */
export function getMobileTabHref(tab: Exclude<MobileTab, "map">): string {
  return `/?${PARAM}=${tab}`;
}

/** URL（`/?view=list` / `/?view=add`）で指定された状態。指定が無い・不明な値なら null */
export function readMobileTabParam(search: string): Exclude<MobileTab, "map"> | null {
  const value = new URLSearchParams(search).get(PARAM);
  return value === "list" || value === "add" ? value : null;
}

/** 指定を取り除いた URL。残すと、再読み込みのたびに一覧や登録が開き直す */
export function removeMobileTabParam(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}
