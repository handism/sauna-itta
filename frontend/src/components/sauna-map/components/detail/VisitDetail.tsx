import { useEffect, useRef } from "react";
import { ChevronLeft, Pencil, X } from "lucide-react";
import { EditVisitHandler, SaunaVisit } from "../../types";
import {
  useSaunaMapActions,
  useSaunaViewport,
  useVisitFilterActions,
} from "../../context";
import { useImageLightbox } from "../../hooks/useImageLightbox";
import {
  getDisplayRating,
  getDisplayTags,
  getVisitCount,
  getVisitHistoryEntries,
  isWishlist,
  sanitizeImageUrl,
} from "../../utils";
import { formatShortDate } from "../../utils/date";
import { ImageLightbox } from "../common/ImageLightbox";
import { RatingStars } from "../common/RatingStars";
import { RevisitButton } from "../common/RevisitButton";
import { RouteLink } from "../common/RouteLink";
import { VisitImagePreview } from "../common/VisitImagePreview";
import { VisitTagList } from "../common/VisitTagList";
import { WishlistChip } from "../common/WishlistChip";
import { VisitDetailHistory } from "./VisitDetailHistory";

export interface VisitDetailViewProps {
  visit: SaunaVisit;
  isMobile: boolean;
  onClose: () => void;
  onEdit: EditVisitHandler;
  onSelectTag: (tag: string) => void;
}

/**
 * 施設の詳細。1 つの施設の写真・感想・これまでの訪問と、次にする操作をまとめる。
 * デスクトップはサイドバー、モバイルはボトムシートの一覧の上に重ねる（`.visit-detail`）。
 */
export function VisitDetailView({ visit, isMobile, onClose, onEdit, onSelectTag }: VisitDetailViewProps) {
  const { lightboxSrc, openImage, closeImage } = useImageLightbox();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 開くと一覧は操作できなくなる（inert）ため、フォーカスを詳細へ移して読み上げも始める
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const wishlist = isWishlist(visit);
  // 履歴は日付の昇順。末尾が最新の訪問で、記録本体の値と同じ
  const history = getVisitHistoryEntries(visit);
  const visitCount = getVisitCount(visit);
  const missingCount = visitCount - history.length;
  const rating = getDisplayRating(visit);
  const imageSrc = sanitizeImageUrl(visit.image);

  const editButton = (
    <button
      type="button"
      className="visit-detail-nav-btn"
      onClick={() => onEdit(visit)}
      aria-label={`${visit.name}の記録を編集`}
      title="記録を編集"
    >
      <Pencil size={18} aria-hidden="true" />
      {!isMobile && "編集"}
    </button>
  );

  const title = (
    <div className="visit-detail-title-block">
      <h2 className="visit-detail-title" ref={headingRef} tabIndex={-1}>
        {visit.name}
        {wishlist && <WishlistChip />}
      </h2>
      {visit.area && <div className="visit-detail-area">{visit.area}</div>}
    </div>
  );

  return (
    <section className="visit-detail" aria-label="施設の詳細">
      {isMobile ? (
        // シートは高さが限られるため、施設名と操作を 1 行にまとめる
        <div className="visit-detail-nav">
          {title}
          {editButton}
          <button
            type="button"
            className="visit-detail-nav-btn"
            onClick={onClose}
            aria-label="詳細を閉じる"
            title="詳細を閉じる"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="visit-detail-nav">
          <button type="button" className="visit-detail-nav-btn" onClick={onClose}>
            <ChevronLeft size={18} aria-hidden="true" /> 一覧へ戻る
          </button>
          {editButton}
        </div>
      )}

      <div className="visit-detail-body">
        {!isMobile && title}
        {!wishlist && (
          <div className="visit-detail-counts">
            <strong>{visitCount}回訪問</strong>
            {/* 履歴が一部しか無いときは、いちばん古い履歴が初回とは限らない */}
            {history.length > 1 && missingCount === 0 && (
              <span>
                初回 <time dateTime={history[0].date}>{formatShortDate(history[0].date)}</time>
              </span>
            )}
            {visitCount > 1 && visit.date && (
              <span>
                最終 <time dateTime={visit.date}>{formatShortDate(visit.date)}</time>
              </span>
            )}
          </div>
        )}

        <section className="visit-detail-section">
          {wishlist ? (
            visit.comment && <h3 className="visit-detail-heading">メモ</h3>
          ) : (
            <h3 className="visit-detail-heading">
              <span>
                {visitCount > 1 ? "最新の訪問" : "行った日"}{" "}
                {visit.date && <time dateTime={visit.date}>{formatShortDate(visit.date)}</time>}
              </span>
              <RatingStars rating={rating} className="visit-detail-rating" size={16} showUnrated />
            </h3>
          )}
          <VisitImagePreview
            src={imageSrc}
            alt={`${visit.name}の写真`}
            onOpenImage={openImage}
            className="sauna-img-preview-btn--detail"
          />
          {visit.comment && <p className="visit-detail-comment">{visit.comment}</p>}
        </section>

        <VisitTagList tags={getDisplayTags(visit)} onSelectTag={onSelectTag} />

        {!wishlist && (
          <VisitDetailHistory
            visitName={visit.name}
            entries={history.slice(0, -1).reverse()}
            missingCount={missingCount}
            onOpenImage={openImage}
          />
        )}
      </div>

      <div className="visit-detail-actions">
        <RevisitButton
          visitName={visit.name}
          isWishlist={wishlist}
          onRevisit={() => onEdit(visit, { revisit: true })}
          className="revisit-btn--primary"
        />
        <RouteLink lat={visit.lat} lng={visit.lng} />
      </div>

      <ImageLightbox src={lightboxSrc} onClose={closeImage} />
    </section>
  );
}

/** Context から値を集めて View へ渡すだけのコンテナ（テストは VisitDetailView を描画する） */
export function VisitDetail({ visit }: { visit: SaunaVisit }) {
  const { isMobile } = useSaunaViewport();
  const { handleCloseDetail, handleEditVisit } = useSaunaMapActions();
  const { setFilters } = useVisitFilterActions();

  return (
    <VisitDetailView
      visit={visit}
      isMobile={isMobile}
      onClose={() => handleCloseDetail()}
      onEdit={handleEditVisit}
      onSelectTag={(tag) => {
        setFilters((prev) => ({ ...prev, selectedTag: tag }));
        // 絞り込んだ一覧を見せる
        handleCloseDetail("half");
      }}
    />
  );
}
