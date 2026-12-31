import { SaunaVisit, VisitFormState, VisitFormInputSchema } from "../types";
import { getVisitHistoryEntries } from "./visitHistory";
import { getVisitStatus } from "./visitStatus";
import { getTodayDate } from "./date";

export function getDefaultForm(date = ""): VisitFormState {
  return {
    name: "",
    comment: "",
    image: "",
    date,
    rating: 0,
    tagsText: "",
    status: "visited",
    area: "",
    appendHistory: false,
  };
}

export function toFormState(visit: SaunaVisit): VisitFormState {
  const history = getVisitHistoryEntries(visit);
  const latest = history[history.length - 1];
  return {
    name: visit.name,
    comment: latest?.comment ?? visit.comment ?? "",
    image: latest?.image ?? visit.image ?? "",
    date: latest?.date ?? visit.date,
    rating: latest?.rating ?? visit.rating ?? 0,
    tagsText: (visit.tags ?? []).join(", "),
    status: getVisitStatus(visit),
    area: visit.area ?? "",
    appendHistory: false,
  };
}

/**
 * 「また行った」「行った！」から開くフォームの初期値。
 *
 * 再訪のたびに編集を開いて「新しい訪問を追加」へ切り替え、日付・感想・評価を消して
 * 入れ直す手間を省くため、今日の訪問を書く状態で開く。行きたい記録は履歴に訪問が
 * 無いので、履歴の末尾（行きたい時点の内容）を書き換える（追加すると訪問回数が 2 から始まる）。
 * サウナ名・エリア・タグは施設の情報なので引き継ぐ。
 */
export function toRevisitFormState(visit: SaunaVisit): VisitFormState {
  return {
    ...toFormState(visit),
    comment: "",
    image: "",
    date: getTodayDate(),
    rating: 0,
    status: "visited",
    appendHistory: getVisitStatus(visit) === "visited",
  };
}

/**
 * 「新しい訪問を追加／前回の記録を修正」を切り替えたフォームの値。
 *
 * 編集を開いたフォームの写真は最新の履歴の写真（apiモードでは `/api/v1/images/...` の URL）。
 * そのまま追加すると、apiモードのサーバーはこの URL を「既存の写真を据え置く」指示として扱い
 * 新しい履歴には付けない一方、localモードは同じ写真を新しい履歴へ複製し、結果がモードで食い違う。
 * 追加へ切り替えたときは前回の写真を外し、修正へ戻したときに空なら前回の写真へ戻す
 * （戻さないと、修正の保存で既存の写真が消える）。利用者が選び直した写真はどちらでも残す。
 *
 * @param latestImage 編集中の記録の最新の履歴の写真
 */
export function withAppendHistory(
  form: VisitFormState,
  appendHistory: boolean,
  latestImage: string | undefined,
): VisitFormState {
  const previous = latestImage ?? "";
  if (appendHistory) {
    return { ...form, appendHistory, image: form.image === previous ? "" : form.image };
  }
  return { ...form, appendHistory, image: form.image === "" ? previous : form.image };
}

/**
 * タグの区切り。半角カンマに加えて、日本語入力で打ちやすい全角カンマ「，」と読点「、」も区切りとして扱う
 * （半角だけだと「外気浴、水風呂」が 1 つのタグとして保存される）。
 */
export const TAG_SEPARATOR_PATTERN = /[,，、]/;

export function toNormalizedTags(tagsText: string): string[] {
  const tags = tagsText
    .split(TAG_SEPARATOR_PATTERN)
    .map((t) => t.trim())
    .filter(Boolean);
  // 同じタグを 2 回付けても 1 つにする（チップが重複して並び、片方を外すと両方消えるため）
  return [...new Set(tags)];
}

export type VisitFormValidationResult =
  | { success: true; data: VisitFormState }
  | { success: false; errors: string[] };

export function validateVisitForm(form: VisitFormState): VisitFormValidationResult {
  const result = VisitFormInputSchema.safeParse(form);
  if (result.success) {
    return { success: true, data: form };
  }
  const errors = result.error.issues.map((issue) => issue.message);
  return { success: false, errors };
}

/**
 * 保存ボタンが非活性となる理由（バリデーションや画像処理状態によるブロック理由）を返す。
 * すべてクリアしている場合は null を返す。
 */
export function getSubmitBlockedReason(
  selectedLocation: { lat: number; lng: number } | null | undefined,
  name: string | undefined,
  imageUploading: boolean,
): string | null {
  if (!selectedLocation) {
    return "場所が未選択です（地図をクリック、または下の検索で選択）";
  }
  if (!name || !name.trim()) {
    return "サウナ名を入力してください";
  }
  if (imageUploading) {
    return "画像の処理が終わるまでお待ちください";
  }
  return null;
}

/**
 * 保存の前に利用者が入力すべき箇所。{@link getSubmitBlockedReason} のうち、
 * 待てば解消する理由（画像の処理中）を除いたもの。保存ボタンを押したときの案内先に使う。
 */
export function getSubmitFixTarget(
  selectedLocation: { lat: number; lng: number } | null | undefined,
  name: string | undefined,
): "location" | "name" | null {
  if (!selectedLocation) return "location";
  if (!name || !name.trim()) return "name";
  return null;
}

/** エリアが空か、自動で補ったまま手を加えていないか（利用者が入力したエリアは上書きしない） */
function isAreaUntouched(form: VisitFormState): boolean {
  return form.area.trim() === "" || form.area === form.autoArea?.area;
}

/**
 * 選んだ場所からエリアを補ってよいか。自動で補ったエリアは、別の場所へ選び直したときだけ
 * 補い直す（前の場所のまま残ると、統計の都道府県の集計が実際の場所とずれる）。
 */
export function canAutoFillArea(
  form: VisitFormState,
  location: { lat: number; lng: number } | null,
): boolean {
  if (!location || !isAreaUntouched(form)) return false;
  const { autoArea } = form;
  return (
    form.area.trim() === "" || autoArea?.lat !== location.lat || autoArea?.lng !== location.lng
  );
}

/** 場所から求めたエリアを入れる。利用者が入力したエリアは上書きしない */
export function fillAreaFromLocation(
  form: VisitFormState,
  area: string,
  { lat, lng }: { lat: number; lng: number },
): VisitFormState {
  return isAreaUntouched(form) ? { ...form, area, autoArea: { area, lat, lng } } : form;
}

/**
 * 地点検索の結果からサウナ名・エリアを補う。利用者がすでに入力した値は上書きしない。
 * 登録フォームの検索欄と、モバイルの場所選択中の検索欄（MobilePinHint）で共有する。
 */
export function fillFormFromPlace(
  form: VisitFormState,
  place: { name: string; addressText: string; lat: number; lng: number },
): VisitFormState {
  const named = { ...form, name: form.name ? form.name : place.name };
  // 住所の無い結果では前のエリアを消さず、場所からの問い合わせ（useAreaFromLocation）に任せる
  return place.addressText ? fillAreaFromLocation(named, place.addressText, place) : named;
}

/**
 * フォームを開いたときの内容から、利用者が何か変えたか。閉じる前に確認を出すかの判定に使う。
 * 場所から自動で補ったエリアと、タグの区切り方の違いは変更に数えない。
 */
export function isFormChanged(form: VisitFormState, initial: VisitFormState): boolean {
  const isAreaChanged = form.area !== initial.area && form.area !== form.autoArea?.area;
  return (
    isAreaChanged ||
    form.name !== initial.name ||
    form.comment !== initial.comment ||
    form.image !== initial.image ||
    form.date !== initial.date ||
    form.rating !== initial.rating ||
    form.status !== initial.status ||
    form.appendHistory !== initial.appendHistory ||
    toNormalizedTags(form.tagsText).join() !== toNormalizedTags(initial.tagsText).join()
  );
}
