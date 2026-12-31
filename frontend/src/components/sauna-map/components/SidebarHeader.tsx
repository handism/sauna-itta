"use client";

import { RefObject } from "react";
import Link from "next/link";
import { BarChart3, ChevronLeft, Plus, Sun, Moon } from "lucide-react";
import { AppMenu } from "./AppMenu";

export interface SidebarHeaderViewProps {
  onToggleSidebar: () => void;
  isMobileMenuOpen: boolean;
  mobileMenuRef: RefObject<HTMLDivElement | null>;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
  isAdding: boolean;
  onStartNewVisit: () => void;
  /** 統計へ移る直前に呼ぶ。未保存の入力があるときに preventDefault で止めるため */
  onNavigateToStats?: (event: { preventDefault: () => void }) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onOpenShareView: () => void;
  onExportVisits: () => void;
  exporting: boolean;
  importing: boolean;
  onImportClick: () => void;
  /** apiモードでだけ渡す。localモードにはログインの概念がないため項目ごと出さない */
  onLogout?: () => void;
  userEmail?: string | null;
}

export function SidebarHeaderView({
  onToggleSidebar,
  isMobileMenuOpen,
  mobileMenuRef,
  onToggleMobileMenu,
  onCloseMobileMenu,
  isAdding,
  onStartNewVisit,
  onNavigateToStats,
  theme,
  onToggleTheme,
  onOpenShareView,
  onExportVisits,
  exporting,
  importing,
  onImportClick,
  onLogout,
  userEmail,
}: SidebarHeaderViewProps) {
  return (
    <div className="sidebar-header">
      <div className="sidebar-header-main">
        <h1 className="text-primary">サウナイッタ</h1>
        <p>マイととのいマップ</p>
      </div>
      <div className="mobile-menu-wrap" ref={mobileMenuRef}>
        {/*
         * 入力中（新規・編集）も消さずに押せない状態で残す。消すと右側の統計・テーマ・メニュー・
         * 折りたたみのボタンが左へ詰まり、フォームを開くたびにヘッダーの配置がずれる。
         */}
        <button
          type="button"
          className="mobile-menu-btn sidebar-action-btn sidebar-action-btn--primary"
          onClick={() => {
            onStartNewVisit();
            onCloseMobileMenu();
          }}
          disabled={isAdding}
          aria-label={isAdding ? "記録する（入力中）" : "記録する（新規ピンを立てる）"}
          title={isAdding ? "記録を入力中" : "新規ピンを立てる"}
        >
          <Plus size={18} aria-hidden="true" />
          <span className="sidebar-add-label" aria-hidden="true">記録する</span>
        </button>
        <Link
          href="/stats"
          prefetch={false}
          className="mobile-menu-btn sidebar-action-btn sidebar-action-btn--labeled"
          onClick={onCloseMobileMenu}
          onNavigate={onNavigateToStats}
          aria-label="統計ダッシュボード"
          title="統計ダッシュボード"
        >
          {/* 別画面への入口なので、アイコンだけの設定系ボタンと見分けられるよう文字を添える */}
          <BarChart3 size={18} />
          <span aria-hidden="true">統計</span>
        </Link>
        <button
          type="button"
          className="mobile-menu-btn sidebar-action-btn"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え"}
          title={theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え"}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <AppMenu
          isOpen={isMobileMenuOpen}
          onToggle={onToggleMobileMenu}
          onClose={onCloseMobileMenu}
          onOpenShareView={onOpenShareView}
          onExportVisits={onExportVisits}
          exporting={exporting}
          importing={importing}
          onImportClick={onImportClick}
          onLogout={onLogout}
          userEmail={userEmail}
          triggerClassName="sidebar-action-btn"
        />
        {/*
          折りたたみは画面の配置を変える補助の操作なので、右端（サイドバーの外側の縁）に置く。
          先頭に置くと、主役の新規登録より先に目に入り、Tab でも最初に止まる。
        */}
        <button
          type="button"
          className="desktop-sidebar-close-btn sidebar-action-btn"
          onClick={onToggleSidebar}
          aria-label="サイドバーを折りたたむ"
          title="サイドバーを折りたたむ"
        >
          <ChevronLeft size={18} />
        </button>
      </div>
    </div>
  );
}
