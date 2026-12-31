import { memo } from "react";
import Image from "next/image";
import { ChevronRight, Pencil } from "lucide-react";
import { formatShortDate, getDisplayRating, getVisitCount, isWishlist, sanitizeImageUrl } from "../../utils";
import { VisitItemProps, areVisitItemPropsEqual } from "./visitItem";
import { RatingStars } from "../common/RatingStars";
import { WishlistChip } from "../common/WishlistChip";
import { cx } from "../../utils/classNames";

function VisitCompactItemComponent({
  visit,
  isHovered,
  onHoverVisit,
  onSelectVisit,
  onEdit,
}: VisitItemProps) {
  const visitCount = getVisitCount(visit);
  const thumbSrc = sanitizeImageUrl(visit.image);
  const wishlist = isWishlist(visit);
  const rating = getDisplayRating(visit);

  return (
    <div
      data-visit-id={visit.id}
      className={cx("sauna-compact-item", isHovered && "is-hovered")}
      onMouseEnter={() => onHoverVisit?.(visit.id)}
      onMouseLeave={() => onHoverVisit?.(null)}
    >
      <div className="sauna-compact-header">
        {/*
          行全体を 1 つのボタンにして詳細を開く。編集ボタンを内側に置くとボタンの入れ子になるため、
          必ず兄弟要素にすること。button の子は phrasing content に限られるので中身は span で構成する。
        */}
        <h3 className="sauna-compact-heading">
          <button type="button" className="sauna-compact-toggle" onClick={() => onSelectVisit?.(visit)}>
            <span className="sauna-compact-main-info">
              <span className="sauna-compact-text">
                {/*
                  施設名は最大2行にする。エリアを同じ行へ並べると、縮まないエリアに押されて
                  施設名がほとんど読めないほど省略される。
                */}
                <span className="sauna-compact-title">{visit.name}</span>
                {/*
                  デスクトップはエリアと「何回・いつ行ったか」を別の行へ分け、地名を読む幅を確保する。
                  モバイルは 1 行にまとめて行を低くし、入るように「最終」と 1 回だけの「1回」を
                  画面から省く（読み上げには残す）。
                  行きたい記録の状態は、行った記録の星と同じ右側の位置に出す。
                */}
                <span className="sauna-compact-meta">
                  {visit.area && <span className="sauna-compact-area">{visit.area}</span>}
                  {!wishlist && visit.date && (
                    <span className="sauna-compact-visits">
                      <span className={cx(visitCount === 1 && "sauna-compact-mobile-hidden")}>{visitCount}回 · </span>
                      <span className="sauna-compact-mobile-hidden">最終 </span>
                      {formatShortDate(visit.date)}
                    </span>
                  )}
                </span>
              </span>
            </span>
            <span className="sauna-compact-side-info">
              {thumbSrc && (
                <Image src={thumbSrc} className="sauna-compact-thumb" alt="" width={28} height={28} unoptimized />
              )}
              {/*
                右側の列は「行った」なら星、「行きたい」なら状態のチップにして、どの行も同じ位置に
                状態が並ぶようにする（行きたいの行だけ右側が空くと、縦に目で追えない）
              */}
              {wishlist ? (
                <WishlistChip compact />
              ) : (
                rating > 0 && (
                  <span className="sauna-compact-rating">
                    <RatingStars rating={rating} size={12} />
                    {/* モバイルは星 1 つと数字（地図のピンと同じ表記）にし、エリアと日付を 1 行に収める幅を空ける */}
                    <span className="sauna-compact-rating-value" aria-hidden="true">
                      {rating.toFixed(1)}
                    </span>
                  </span>
                )
              )}
              <span className="sauna-compact-chevron" aria-hidden="true">
                <ChevronRight size={16} />
              </span>
            </span>
          </button>
        </h3>
        {/* マウス操作の画面だけに出す近道（visit-list.css）。それ以外は行を押して開く詳細から編集する */}
        <button
          type="button"
          className="sauna-card-edit-btn compact-edit-btn"
          onClick={() => onEdit(visit)}
          aria-label={`${visit.name}の記録を編集`}
          title="記録を編集"
        >
          <Pencil size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export const VisitCompactItem = memo(VisitCompactItemComponent, areVisitItemPropsEqual);
