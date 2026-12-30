import { Dispatch, SetStateAction, useState } from "react";
import { EditVisitHandler, SaunaVisit, VisitFilters } from "../../types";
import { ImageLightbox } from "../common/ImageLightbox";
import { useImageLightbox } from "../../hooks/useImageLightbox";
import { useIncrementalList } from "../../hooks/useIncrementalList";
import { VisitCompactItem } from "./VisitCompactItem";
import { VisitCardItem } from "./VisitCardItem";
import { VisitListHeader, ViewMode } from "./VisitListHeader";
import { VisitListSearch } from "./VisitListSearch";
import { VisitListEmpty } from "./VisitListEmpty";
import { readStorage, writeStorage } from "../../utils/storage";
import {
  useVisitsData,
  useVisitFiltersContext,
  useSaunaMapState,
  useSaunaEditorActions,
  useSaunaViewport,
} from "../../context";

const STORAGE_KEY = "sauna_itta_view_mode";
/**
 * モバイルの表示形式は別に覚える。デスクトップで選んだカード表示をそのまま使うと、
 * 半分の位置のボトムシートに 1 件目の見出しすら収まらない。
 */
const MOBILE_STORAGE_KEY = "sauna_itta_view_mode_mobile";

function readViewMode(key: string): ViewMode {
  const saved = readStorage(key);
  return saved === "compact" || saved === "card" ? saved : "compact";
}

/**
 * 一度に描画する件数。記録が増えても初期表示が重くならないよう、
 * リスト末尾が視界に入るたびに CHUNK_SIZE ずつ描画を伸ばす。
 */
export const INITIAL_RENDER_COUNT = 40;
export const CHUNK_SIZE = 40;

export interface VisitListViewProps {
  visits: SaunaVisit[];
  filteredVisits: SaunaVisit[];
  filters: VisitFilters;
  setFilters: Dispatch<SetStateAction<VisitFilters>>;
  isFilterActive: boolean;
  activeFilterCount: number;
  onClearFilters: () => void;
  onStartNewVisit: () => void;
  onEdit: EditVisitHandler;
  selectedId: string | null;
  onSelectVisit: (visit: SaunaVisit) => void;
  onDeselectVisit: () => void;
  hoveredId: string | null;
  onHoverVisit: (id: string | null) => void;
  /** 表示形式の記憶と一覧上部の操作部をモバイル用にするか（省略時はデスクトップ） */
  isMobile?: boolean;
}

export function VisitListView({
  visits,
  filteredVisits,
  filters,
  setFilters,
  isFilterActive,
  activeFilterCount,
  onClearFilters,
  onStartNewVisit,
  onEdit,
  selectedId,
  onSelectVisit,
  onDeselectVisit,
  hoveredId,
  onHoverVisit,
  isMobile = false,
}: VisitListViewProps) {
  const { lightboxSrc, openImage, closeImage } = useImageLightbox();
  // 画面幅をまたいで回転・リサイズしても、それぞれの幅で選んだ形式へ戻せるよう両方を持つ
  const [viewModes, setViewModes] = useState(() => ({
    desktop: readViewMode(STORAGE_KEY),
    mobile: readViewMode(MOBILE_STORAGE_KEY),
  }));
  const viewMode = isMobile ? viewModes.mobile : viewModes.desktop;

  const handleViewModeChange = (mode: ViewMode) => {
    setViewModes((prev) => (isMobile ? { ...prev, mobile: mode } : { ...prev, desktop: mode }));
    writeStorage(isMobile ? MOBILE_STORAGE_KEY : STORAGE_KEY, mode);
  };

  const {
    containerRef,
    sentinelRef,
    renderedVisits,
    hasMore,
    loadMore,
  } = useIncrementalList(
    filteredVisits,
    selectedId,
    INITIAL_RENDER_COUNT,
    CHUNK_SIZE
  );

  return (
    <div className="sauna-list" ref={containerRef}>
      <VisitListHeader
        filteredCount={filteredVisits.length}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
      />

      <VisitListSearch
        filters={filters}
        setFilters={setFilters}
        visits={visits}
        activeFilterCount={activeFilterCount}
        onClearFilters={onClearFilters}
        isMobile={isMobile}
      />

      {filteredVisits.length === 0 ? (
        <VisitListEmpty
          hasVisits={visits.length > 0}
          filterByBounds={filters.filterByBounds}
          isFilterActive={isFilterActive}
          onClearFilters={onClearFilters}
          onStartNewVisit={onStartNewVisit}
        />
      ) : (
        renderedVisits.map((visit) => {
          const isHovered = visit.id === hoveredId;
          const isSelected = visit.id === selectedId;

          if (viewMode === "compact") {
            return (
              <VisitCompactItem
                key={visit.id}
                visit={visit}
                isHovered={isHovered}
                isSelected={isSelected}
                onHoverVisit={onHoverVisit}
                onSelectVisit={onSelectVisit}
                onDeselectVisit={onDeselectVisit}
                onEdit={onEdit}
                setFilters={setFilters}
                onOpenImage={openImage}
              />
            );
          }

          return (
            <VisitCardItem
              key={visit.id}
              visit={visit}
              isHovered={isHovered}
              isSelected={isSelected}
              onHoverVisit={onHoverVisit}
              onSelectVisit={onSelectVisit}
              onDeselectVisit={onDeselectVisit}
              onEdit={onEdit}
              setFilters={setFilters}
              onOpenImage={openImage}
            />
          );
        })
      )}

      {hasMore && (
        <div className="list-load-more" ref={sentinelRef}>
          <button
            type="button"
            className="btn btn-ghost list-load-more-btn"
            onClick={loadMore}
          >
            さらに表示（残り {filteredVisits.length - renderedVisits.length} 件）
          </button>
        </div>
      )}

      <ImageLightbox src={lightboxSrc} onClose={closeImage} />
    </div>
  );
}

/**
 * Context から値を集めて View へ渡すだけのコンテナ。
 * テストは props を直接渡せる `VisitListView` を描画すること。
 */
export function VisitList() {
  const { visits } = useVisitsData();
  const { filteredVisits, filters, setFilters, isFilterActive, activeFilterCount, clearFilters } =
    useVisitFiltersContext();
  const { selectedId, hoveredId, setHoveredId, handleEditVisit, handleListSelectVisit, handleDeselectVisit } =
    useSaunaMapState();
  // 一覧が要るのは操作関数だけ。編集状態を購読すると、サイドバーの開閉で
  // 一覧全体が再レンダリング対象になる
  const { startNewVisit } = useSaunaEditorActions();
  const { isMobile } = useSaunaViewport();

  return (
    <VisitListView
      visits={visits}
      filteredVisits={filteredVisits}
      filters={filters}
      setFilters={setFilters}
      isFilterActive={isFilterActive}
      activeFilterCount={activeFilterCount}
      onClearFilters={clearFilters}
      onStartNewVisit={startNewVisit}
      onEdit={handleEditVisit}
      selectedId={selectedId}
      onSelectVisit={handleListSelectVisit}
      onDeselectVisit={handleDeselectVisit}
      hoveredId={hoveredId}
      onHoverVisit={setHoveredId}
      isMobile={isMobile}
    />
  );
}
