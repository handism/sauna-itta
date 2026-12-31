import type { ReactNode } from "react";
import { Check, Save, X, Trash2, Info, Loader2, CheckCircle2, Star, MapPin } from "lucide-react";
import { LocationSearchInput } from "./LocationSearchInput";
import { GeocodingResult } from "../../utils/geocoding";
import { getDateDaysAgo } from "../../utils/date";
import type { VisitStatus } from "../../types";
import { cx } from "../../utils/classNames";

export function FormHeader({
  editingId,
  selectedLocation,
  attentionKey = 0,
  onChangeLocation,
  isSearchOpen = false,
  onToggleSearch,
}: {
  editingId: string | null;
  selectedLocation: { lat: number; lng: number } | null;
  /**
   * 場所が未選択のまま保存しようとした回数。変わるたびに案内を作り直して強調の
   * アニメーションをやり直す（同じ要素のままだと 2 回目以降は動かない）。
   */
  attentionKey?: number;
  /**
   * 渡すと「場所を変更」ボタンを出す（モバイル用）。フォームを開いている間は地図が
   * シートに隠れてタップできないため、地図の操作を案内する代わりに場所の選択へ戻す。
   */
  onChangeLocation?: () => void;
  /** 場所を選んだ後に、畳んだ検索欄を開き直しているか */
  isSearchOpen?: boolean;
  /** 畳んだ検索欄の開閉（デスクトップ用。モバイルは場所の選択へ戻ると検索も使える） */
  onToggleSearch?: () => void;
}) {
  return (
    <>
      <h2 className="panel-title mb-2">{editingId ? "サウナの編集" : "新規サウナ登録"}</h2>
      {editingId ? (
        <p className="panel-subtitle">内容を更新します</p>
      ) : (
        /*
          新規登録で最初に必要なのは場所の選択なので、補足文ではなく状態表示として目立たせる。
          選択の前後で文言が変わるため、支援技術へも role="status" で伝える。
          デスクトップでは地図側の案内（MobilePinHint）が「地図をクリック」と指示するため、
          ここは同じ指示を繰り返さず、未選択という状態と、検索でも選べることを示す。
        */
        <div
          key={attentionKey}
          className={cx("location-status", selectedLocation && "is-selected", !selectedLocation && attentionKey > 0 && "is-attention")}
        >
          {selectedLocation ? (
            <>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span role="status">
                場所を選択しました
                {!onChangeLocation && <span className="location-status-hint">地図をクリックでも変更できます</span>}
              </span>
              {onChangeLocation ? (
                <button type="button" className="location-change-btn" onClick={onChangeLocation}>
                  場所を変更
                </button>
              ) : (
                <button
                  type="button"
                  className="location-change-btn"
                  aria-expanded={isSearchOpen}
                  onClick={onToggleSearch}
                >
                  検索で変更
                </button>
              )}
            </>
          ) : (
            <>
              <MapPin size={16} aria-hidden="true" />
              <span role="status">場所が未選択です（地図をクリック、または下の検索で選択）</span>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function LocationSearchField({
  onSelectLocation,
  autoFocus,
}: {
  onSelectLocation: (result: GeocodingResult) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="form-group">
      <label htmlFor="visit-location-search">場所・施設名を検索</label>
      <LocationSearchInput
        inputId="visit-location-search"
        autoFocus={autoFocus}
        onSelectLocation={onSelectLocation}
      />
    </div>
  );
}

/**
 * フォームの区切り。項目を「場所」「記録の内容」「タグ」のまとまりで見せ、
 * 長いフォームのどこを入力しているかを見失わないようにする。
 */
export function FormSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section className="form-section" aria-labelledby={headingId}>
      <h3 className="form-section-title" id={headingId}>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function HistoryAppendField({
  appendHistory,
  onChange,
}: {
  appendHistory: boolean;
  onChange: (appendHistory: boolean) => void;
}) {
  /*
   * 「新しい訪問として追加」と「前回の記録を修正」は排他の 2 択なので、
   * チェックボックス＋長い説明文ではなく、どちらを選んでいるかが見える切り替えにする。
   */
  return (
    <div className="form-group">
      <span className="form-group-label" id="visit-append-label">
        保存のしかた
      </span>
      <div className="segmented" role="group" aria-labelledby="visit-append-label">
        <button
          type="button"
          className={cx("btn segmented-btn segmented-btn--mode", appendHistory && "is-active")}
          aria-pressed={appendHistory}
          onClick={() => onChange(true)}
        >
          新しい訪問を追加
        </button>
        <button
          type="button"
          className={cx("btn segmented-btn segmented-btn--mode", !appendHistory && "is-active")}
          aria-pressed={!appendHistory}
          onClick={() => onChange(false)}
        >
          前回の記録を修正
        </button>
      </div>
      <p className="form-hint" role="status">
        {appendHistory
          ? "今回の内容を新しい訪問として履歴に追加します（訪問回数+1）。"
          : "最新の訪問の内容を書き換えます（訪問回数は変わりません）。"}
      </p>
    </div>
  );
}

export function CommentField({
  status,
  comment,
  onChange,
}: {
  status: VisitStatus;
  comment: string;
  onChange: (comment: string) => void;
}) {
  return (
    <div className="form-group">
      <label htmlFor="visit-comment">
        {status === "wishlist" ? "メモ" : "感想・メモ"}
      </label>
      <textarea
        id="visit-comment"
        className="input textarea"
        rows={3}
        value={comment}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          status === "wishlist"
            ? "行きたい理由や気になっているポイント..."
            : "ととのい具合、水風呂の温度、外気浴の雰囲気など..."
        }
      />
    </div>
  );
}

export function FormActions({
  saving,
  editingId,
  submitBlockedReason,
  submitNeedsInput = false,
  hideBlockedReason = false,
  onDelete,
  onCancel,
}: {
  saving: boolean;
  editingId: string | null;
  submitBlockedReason: string | null;
  /**
   * 足りないのが利用者の入力（場所・サウナ名）のとき true。押せる状態のまま aria-disabled で
   * 保存できないことを伝え、押されたらフォーム側が足りない箇所へ案内する。
   */
  submitNeedsInput?: boolean;
  /**
   * 理由の文を見た目からは隠し、読み上げ（aria-describedby）にだけ残す。
   * 場所の未選択はフォーム先頭の .location-status が同じ文で示しているため、
   * ボタンの下にも出すと同じ案内が 2 つ並ぶ。
   */
  hideBlockedReason?: boolean;
  onDelete: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="form-actions">
      <button
        type="submit"
        className="btn btn-primary"
        disabled={submitBlockedReason !== null && !submitNeedsInput}
        aria-disabled={submitNeedsInput || undefined}
        title={submitBlockedReason ?? undefined}
        aria-describedby={submitBlockedReason ? "submit-blocked-reason" : undefined}
      >
        {saving ? <Loader2 size={18} className="spin-icon" /> : editingId ? <Check size={18} /> : <Save size={18} />}
        <span>{saving ? "保存中..." : editingId ? "更新する" : "保存する"}</span>
      </button>
      {submitBlockedReason && (
        <p
          className={cx("form-hint form-hint--blocked", hideBlockedReason && "sr-only")}
          id="submit-blocked-reason"
          role="status"
        >
          <Info size={13} aria-hidden="true" />
          {submitBlockedReason}
        </p>
      )}
      <div className={cx("form-actions-secondary", !editingId && "form-actions-secondary--single")}>
        {editingId && (
          <button
            type="button"
            className="btn btn-danger btn-delete"
            onClick={onDelete}
          >
            <Trash2 size={16} />
            <span>削除</span>
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          <X size={16} />
          <span>キャンセル</span>
        </button>
      </div>
    </div>
  );
}

export function StatusField({
  status,
  onChange,
}: {
  status: VisitStatus;
  onChange: (status: VisitStatus) => void;
}) {
  return (
    <div className="form-group">
      {/* ボタン群のため label ではなくグループラベルとして関連付ける */}
      <span className="form-group-label" id="visit-status-label">
        ステータス
      </span>
      <div className="segmented" role="group" aria-labelledby="visit-status-label">
        <button
          type="button"
          className={cx("btn segmented-btn segmented-btn--visited", status === "visited" && "is-active")}
          aria-pressed={status === "visited"}
          onClick={() => onChange("visited")}
        >
          行った
        </button>
        <button
          type="button"
          className={cx("btn segmented-btn segmented-btn--wishlist", status === "wishlist" && "is-active")}
          aria-pressed={status === "wishlist"}
          onClick={() => onChange("wishlist")}
        >
          行きたい
        </button>
      </div>
    </div>
  );
}

export function RatingField({
  rating,
  onChange,
}: {
  rating: number;
  onChange: (rating: number) => void;
}) {
  return (
    <div className="form-group">
      <span className="form-group-label" id="visit-rating-label">
        満足度（1〜5）
      </span>
      {/*
        選んでいる星をもう一度押すと評価を外す。星の横に「クリア」の文字ボタンを
        並べると、星より目立って何の操作か分かりにくかったため。
        評価は 1 つの値を選ぶ操作なので radiogroup で公開する。aria-pressed のトグルにすると、
        ★4 のとき 1〜4 つ星がすべて「押されている」と読み上げられ、どれを選んだか分からない。
        矢印キーでの移動は radio の慣習どおり選択中（未評価なら先頭）の星だけを Tab 順に入れる。
      */}
      <div
        className="rating-row"
        role="radiogroup"
        aria-labelledby="visit-rating-label"
        aria-describedby="visit-rating-hint"
        onKeyDown={(e) => {
          const delta =
            e.key === "ArrowRight" || e.key === "ArrowUp"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowDown"
                ? -1
                : 0;
          if (delta === 0) return;
          e.preventDefault();
          const next = Math.min(5, Math.max(1, (rating || 0) + delta));
          onChange(next);
          e.currentTarget
            .querySelector<HTMLButtonElement>(`[data-star="${next}"]`)
            ?.focus();
        }}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            data-star={star}
            onClick={() => onChange(rating === star ? 0 : star)}
            className="rating-star-btn"
            aria-checked={rating === star}
            aria-label={`${star}つ星`}
            tabIndex={star === (rating || 1) ? 0 : -1}
          >
            <Star
              size={22}
              fill={rating >= star ? "currentColor" : "none"}
              className={rating >= star ? "rating-star--filled" : ""}
            />
          </button>
        ))}
      </div>
      <p className="form-hint" id="visit-rating-hint">
        {rating > 0 ? "選んだ星をもう一度押すと評価を外せます" : "未評価"}
      </p>
    </div>
  );
}

export function NameField({
  name,
  onChange,
}: {
  name: string;
  onChange: (name: string) => void;
}) {
  return (
    <div className="form-group">
      <div className="required-field-heading">
        <label htmlFor="visit-name">サウナ名</label>
        <span className="required-field-badge">必須</span>
      </div>
      <input
        id="visit-name"
        className="input"
        value={name}
        onChange={(e) => onChange(e.target.value)}
        placeholder="例: 上野 SHIZUKU"
        required
      />
    </div>
  );
}

export function AreaField({
  area,
  onChange,
}: {
  area: string;
  onChange: (area: string) => void;
}) {
  return (
    <div className="form-group">
      <label htmlFor="visit-area">エリア（任意）</label>
      <input
        id="visit-area"
        className="input"
        value={area}
        onChange={(e) => onChange(e.target.value)}
        placeholder="例: 東京都台東区"
        aria-describedby="visit-area-hint"
      />
      {/* 統計の都道府県集計はエリアの先頭の都道府県名から判定するため、書き方を案内する */}
      <p className="form-hint" id="visit-area-hint">
        都道府県名から書くと、統計の「都道府県制覇」に集計されます（地図で場所を選ぶと自動で入ります）
      </p>
    </div>
  );
}

export function DateField({
  date,
  onChange,
}: {
  date: string;
  onChange: (date: string) => void;
}) {
  return (
    <div className="form-group">
      <div className="label-row-with-actions">
        <div className="required-field-heading">
          <label htmlFor="visit-date">行った日</label>
          <span className="required-field-badge">必須</span>
        </div>
        <div className="quick-date-actions">
          <button
            type="button"
            className="btn-quick-date"
            onClick={() => onChange(getDateDaysAgo(0))}
          >
            今日
          </button>
          <button
            type="button"
            className="btn-quick-date"
            onClick={() => onChange(getDateDaysAgo(1))}
          >
            昨日
          </button>
        </div>
      </div>
      <input
        id="visit-date"
        type="date"
        className="input"
        value={date}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}
