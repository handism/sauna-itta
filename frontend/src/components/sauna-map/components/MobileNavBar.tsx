import Link from "next/link";
import { Map, List, Plus, BarChart3 } from "lucide-react";
import type { SheetSnapPosition, MobileTab } from "../types";
import { cx } from "../utils/classNames";
import { getMobileTabHref } from "../utils/mobileTab";

export type { MobileTab };

/** 地図画面と統計画面のナビで共通の中身 */
const NAV_CONTENT = {
  map: (
    <>
      <span className="mobile-nav-icon"><Map size={19} /></span>
      <span className="mobile-nav-label">マップ</span>
    </>
  ),
  list: (
    <>
      <span className="mobile-nav-icon"><List size={19} /></span>
      <span className="mobile-nav-label">一覧</span>
    </>
  ),
  add: (
    <>
      <span className="mobile-nav-icon mobile-nav-icon--add"><Plus size={22} /></span>
      <span className="mobile-nav-label">追加</span>
    </>
  ),
  stats: (
    <>
      <span className="mobile-nav-icon"><BarChart3 size={19} /></span>
      <span className="mobile-nav-label">統計</span>
    </>
  ),
};

export interface MobileNavBarProps {
  onSelectTab: (tab: MobileTab) => void;
  snapPosition: SheetSnapPosition;
  isAdding: boolean;
  /** 統計へ移る直前に呼ぶ。未保存の入力があるときに preventDefault で止めるため */
  onNavigateToStats?: (event: { preventDefault: () => void }) => void;
}

export function MobileNavBar({
  onSelectTab,
  snapPosition,
  isAdding,
  onNavigateToStats,
}: MobileNavBarProps) {
  const isMapActive = !isAdding && snapPosition === "min";
  const isListActive = !isAdding && snapPosition !== "min";

  return (
    /*
      ナビには移動先（画面・シート位置）と主役の操作（追加）だけを置く。詳細フィルターは
      一覧の検索欄の横（FilterToggleButton）にあり、ここへ同じ操作を重ねると
      「押すと別の画面へ移る」項目の中にパネルを開くだけの項目が混ざる。
    */
    <nav className="mobile-nav-bar" aria-label="モバイルナビゲーション">
      <button
        type="button"
        className={cx("mobile-nav-item", isMapActive && "is-active")}
        aria-current={isMapActive ? "true" : undefined}
        onClick={() => onSelectTab("map")}
      >
        {NAV_CONTENT.map}
      </button>

      <button
        type="button"
        className={cx("mobile-nav-item", isListActive && "is-active")}
        aria-current={isListActive ? "true" : undefined}
        onClick={() => onSelectTab("list")}
      >
        {NAV_CONTENT.list}
      </button>

      <button
        type="button"
        className={cx("mobile-nav-item mobile-nav-item--add", isAdding && "is-active")}
        aria-current={isAdding ? "true" : undefined}
        onClick={() => onSelectTab("add")}
        aria-label="サウナ追加"
      >
        {NAV_CONTENT.add}
      </button>

      <Link
        href="/stats"
        prefetch={false}
        className="mobile-nav-item"
        onNavigate={onNavigateToStats}
      >
        {NAV_CONTENT.stats}
      </Link>
    </nav>
  );
}

/**
 * 統計画面の下部ナビ。地図画面と同じ見た目・並びにし、一覧・追加は地図画面を
 * その状態で開くリンクにする（受け取るのは MapStateProvider）。
 */
export function StatsMobileNavBar() {
  return (
    <nav className="mobile-nav-bar" aria-label="モバイルナビゲーション">
      <Link href="/" className="mobile-nav-item">
        {NAV_CONTENT.map}
      </Link>
      <Link href={getMobileTabHref("list")} className="mobile-nav-item">
        {NAV_CONTENT.list}
      </Link>
      <Link
        href={getMobileTabHref("add")}
        className="mobile-nav-item mobile-nav-item--add"
        aria-label="サウナ追加"
      >
        {NAV_CONTENT.add}
      </Link>
      <Link href="/stats" prefetch={false} className="mobile-nav-item is-active" aria-current="page">
        {NAV_CONTENT.stats}
      </Link>
    </nav>
  );
}
