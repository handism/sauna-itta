import { useEffect, useRef } from "react";
import { SaunaVisit } from "../types";
import { readVisitIdParam, withVisitIdParam } from "../utils/visitUrl";

interface UseSelectedVisitUrlOptions {
  visits: SaunaVisit[];
  selectedId: string | null;
  onSelect: (visit: SaunaVisit) => void;
  onClose: () => void;
}

/**
 * 開いている施設の詳細と URL（`/?id=`）を揃える。
 *
 * 開いたときに履歴を 1 つ積むので、ブラウザやスマホの「戻る」で詳細だけを閉じられる。
 * 積まないと、詳細を閉じるつもりの「戻る」でアプリごと離れてしまう。
 */
export function useSelectedVisitUrl({ visits, selectedId, onSelect, onClose }: UseSelectedVisitUrlOptions) {
  /** URL の指定を読み終えたか。読む前に下の同期が走ると、指定を消してしまう */
  const restoredRef = useRef(false);
  /** 今の履歴が、詳細を開いたときに積んだものか（閉じるときに「戻る」で消せるか） */
  const pushedRef = useRef(false);

  // 指定された記録を開く。記録が読み込まれてから 1 回だけ
  useEffect(() => {
    if (restoredRef.current || visits.length === 0) return;
    const id = readVisitIdParam(window.location.search);
    if (!id) {
      restoredRef.current = true;
      return;
    }
    const target = visits.find((visit) => visit.id === id);
    // エフェクト内の同期的な setState を避ける
    queueMicrotask(() => {
      restoredRef.current = true;
      if (target) onSelect(target);
      else window.history.replaceState(null, "", withVisitIdParam(window.location.href, null));
    });
  }, [visits, onSelect]);

  // 画面の状態を URL へ反映する
  useEffect(() => {
    if (!restoredRef.current) return;
    const currentId = readVisitIdParam(window.location.search);
    if (selectedId === currentId) return;

    const href = withVisitIdParam(window.location.href, selectedId);
    if (selectedId && !currentId) {
      window.history.pushState(null, "", href);
      pushedRef.current = true;
    } else if (!selectedId && pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    } else {
      // 別の施設へ切り替えたとき（1 回の「戻る」で閉じられるよう積まない）と、
      // URL で直接開いた詳細を閉じたとき（戻ると別の画面へ行ってしまう）
      window.history.replaceState(null, "", href);
    }
  }, [selectedId]);

  // 「戻る」「進む」を画面へ反映する
  useEffect(() => {
    const handlePopState = () => {
      const id = readVisitIdParam(window.location.search);
      const target = id ? visits.find((visit) => visit.id === id) : undefined;
      pushedRef.current = target !== undefined;
      if (target) onSelect(target);
      else onClose();
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [visits, onSelect, onClose]);
}
