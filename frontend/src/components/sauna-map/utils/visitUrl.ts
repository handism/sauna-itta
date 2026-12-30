const PARAM = "id";

/** URL（`/?id=`）で指定された記録の ID。指定が無ければ null */
export function readVisitIdParam(search: string): string | null {
  return new URLSearchParams(search).get(PARAM) || null;
}

/** 開いている記録を URL に反映したもの。null なら指定を取り除く（ほかのパラメータは残す） */
export function withVisitIdParam(href: string, id: string | null): string {
  const url = new URL(href);
  if (id) url.searchParams.set(PARAM, id);
  else url.searchParams.delete(PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}
