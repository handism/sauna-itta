import { useCallback, useMemo, useState } from "react";
import {
  calculateStats,
  getDisplayRating,
  getVisitCount,
  getVisitStatus,
  isWishlist,
  isInBounds,
  createSearchRegex,
  matchesSearchKeyword,
} from "../utils";
import { SaunaVisit, VisitFilters } from "../types";

const DEFAULT_FILTERS: VisitFilters = {
  search: "",
  status: "all",
  minRating: 0,
  sort: "recent",
  selectedTag: "",
  selectedArea: "",
  filterByBounds: false,
  mapBounds: null,
};

/**
 * 日付での並び替え。行きたい記録は日付を画面に出さないため、日付順に混ぜると並びの理由が
 * 読み取れない。どちらの向きでも行った記録の後ろへまとめる。
 */
function compareByVisitDate(a: SaunaVisit, b: SaunaVisit, direction: "asc" | "desc" = "desc"): number {
  const wishlistOrder = Number(isWishlist(a)) - Number(isWishlist(b));
  if (wishlistOrder !== 0) return wishlistOrder;
  return direction === "asc" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
}

/**
 * 統計ページのタグから遷移してきた場合 (?tag=...) は、その絞り込みを適用した状態で開く。
 * 地図は ssr: false で描画されるため、初期値の算出で window を参照して問題ない。
 */
export function getInitialFilters(): VisitFilters {
  if (typeof window === "undefined") {
    return DEFAULT_FILTERS;
  }

  const tag = new URLSearchParams(window.location.search).get("tag");
  return tag ? { ...DEFAULT_FILTERS, selectedTag: tag } : DEFAULT_FILTERS;
}

export function useVisitFilters(visits: SaunaVisit[]) {
  const [filters, setFilters] = useState<VisitFilters>(getInitialFilters);

  const filteredVisits = useMemo(() => {
    const searchRegex = createSearchRegex(filters.search);

    const result = visits.filter((v) => {
      if (filters.status !== "all" && getVisitStatus(v) !== filters.status) {
        return false;
      }

      // 表示と同じ評価で判定する（行きたい記録が保存値の評価で「★4以上」に残らないように）
      if (getDisplayRating(v) < filters.minRating) {
        return false;
      }

      if (filters.selectedTag && (!v.tags || !v.tags.includes(filters.selectedTag))) {
        return false;
      }

      if (filters.selectedArea && (!v.area || !v.area.includes(filters.selectedArea))) {
        return false;
      }

      if (filters.filterByBounds && !isInBounds(v.lat, v.lng, filters.mapBounds)) {
        return false;
      }

      if (!matchesSearchKeyword(v, searchRegex)) {
        return false;
      }

      return true;
    });

    return result.toSorted((a, b) => {
      switch (filters.sort) {
        case "oldest":
          return compareByVisitDate(a, b, "asc");
        case "ratingDesc":
          return getDisplayRating(b) - getDisplayRating(a) || compareByVisitDate(a, b);
        case "ratingAsc":
          return getDisplayRating(a) - getDisplayRating(b) || compareByVisitDate(a, b);
        case "visitCountDesc":
          // history.length と visitCount の両方を考慮する必要があるため getVisitCount() を使う
          return getVisitCount(b) - getVisitCount(a) || compareByVisitDate(a, b);
        case "nameAsc":
          return a.name.localeCompare(b.name, "ja");
        case "recent":
        default:
          return compareByVisitDate(a, b);
      }
    });
  }, [visits, filters]);

  const stats = useMemo(() => calculateStats(visits), [visits]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search.trim().length > 0) count++;
    if (filters.status !== "all") count++;
    if (filters.minRating > 0) count++;
    if (filters.sort !== "recent") count++;
    if (filters.selectedTag) count++;
    if (filters.selectedArea) count++;
    if (filters.filterByBounds) count++;
    return count;
  }, [filters]);

  const isFilterActive = activeFilterCount > 0;

  const clearFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  return {
    filters,
    setFilters,
    filteredVisits,
    stats,
    isFilterActive,
    activeFilterCount,
    clearFilters,
  };
}
