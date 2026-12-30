import { useEffect, useRef, useState } from "react";
import { SaunaVisit } from "../types";
import { getScrollBehavior } from "../utils/motion";

export function useIncrementalList(
  filteredVisits: SaunaVisit[],
  selectedId: string | null,
  initialRenderCount: number,
  chunkSize: number
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [extraCount, setExtraCount] = useState(0);

  const selectedIndex = selectedId
    ? filteredVisits.findIndex((v) => v.id === selectedId)
    : -1;
  // 選んだ記録の行まで描画を伸ばし、選択を外しても縮めない
  // （縮めると、詳細を閉じて一覧へ戻ったときに見ていた行が消える）
  if (selectedIndex + 1 > initialRenderCount + extraCount) {
    setExtraCount(selectedIndex + 1 - initialRenderCount);
  }
  const visibleCount = initialRenderCount + extraCount;
  const renderedVisits = filteredVisits.slice(0, visibleCount);
  const hasMore = filteredVisits.length > renderedVisits.length;

  /*
   * 選んだ記録の行を見える位置へ寄せる。詳細の下に隠れている間に済ませ、閉じたときに続きから見られる。
   * 一覧から選んだときは既に見えているので動かない（nearest）。描画件数（visibleCount）の増加では
   * 寄せない（一覧を読み進めて追加読み込みが走るたびに引き戻されるため）。
   */
  const lastSelectedIdRef = useRef<string | null>(null);
  useEffect(() => {
    const findRow = (id: string) =>
      containerRef.current?.querySelector<HTMLElement>(`[data-visit-id="${CSS.escape(id)}"]`);

    if (selectedId) {
      lastSelectedIdRef.current = selectedId;
      findRow(selectedId)?.scrollIntoView?.({ behavior: getScrollBehavior(), block: "nearest" });
      return;
    }
    const lastId = lastSelectedIdRef.current;
    lastSelectedIdRef.current = null;
    // 詳細の「閉じる」ボタンごと消えてフォーカスが失われたときだけ、開いた行へ戻す
    if (lastId && document.activeElement === document.body) {
      findRow(lastId)?.querySelector<HTMLElement>("h3 button")?.focus({ preventScroll: true });
    }
  }, [selectedId]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver !== "function") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setExtraCount((prev) => prev + chunkSize);
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [visibleCount, filteredVisits.length, chunkSize]);

  const loadMore = () => setExtraCount((prev) => prev + chunkSize);

  return {
    containerRef,
    sentinelRef,
    renderedVisits,
    hasMore,
    loadMore,
  };
}
