import { VisitHistoryEntry } from "../../types";
import { formatDisplayDate, formatShortDate } from "../../utils/date";
import { sanitizeImageUrl } from "../../utils/image";
import { RatingStars } from "../common/RatingStars";
import { VisitImagePreview } from "../common/VisitImagePreview";

interface VisitDetailHistoryProps {
  visitName: string;
  /** 最新の訪問を除いた履歴。新しい順 */
  entries: VisitHistoryEntry[];
  /** 訪問回数のうち、履歴として残っていない回数（回数だけを引き継いだ古い記録で起きる） */
  missingCount: number;
  onOpenImage: (src: string) => void;
}

/** 施設の詳細の「以前の訪問」。最新の訪問は写真と感想を大きく出すため、ここには含めない */
export function VisitDetailHistory({ visitName, entries, missingCount, onOpenImage }: VisitDetailHistoryProps) {
  if (entries.length === 0 && missingCount === 0) return null;

  return (
    <section className="visit-detail-section">
      <h3 className="visit-detail-heading">以前の訪問（{entries.length + missingCount}回）</h3>
      {entries.length > 0 && (
        <ul className="visit-detail-history">
          {entries.map((entry, index) => (
            <li key={entry.id ?? `${entry.date}-${index}`} className="visit-detail-history-item">
              <div className="visit-detail-history-main">
                <div className="visit-detail-history-meta">
                  <time dateTime={entry.date}>{formatShortDate(entry.date)}</time>
                  <RatingStars rating={entry.rating ?? 0} className="visit-detail-rating" size={12} showUnrated />
                </div>
                {entry.comment && <p className="visit-detail-comment">{entry.comment}</p>}
              </div>
              <VisitImagePreview
                src={sanitizeImageUrl(entry.image)}
                alt={`${visitName}の写真（${formatDisplayDate(entry.date)}）`}
                onOpenImage={onOpenImage}
                className="sauna-img-preview-btn--thumb"
              />
            </li>
          ))}
        </ul>
      )}
      {missingCount > 0 && (
        <p className="visit-detail-note">{missingCount}回分は、日付と感想の記録がありません。</p>
      )}
    </section>
  );
}
