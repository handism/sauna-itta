"use client";

import { useSaunaUI, useVisitsActions, useVisitsStatus } from "../context";
import { AppMenu } from "./AppMenu";

/**
 * モバイルの一覧見出しに置く「…」メニュー。モバイルはサイドバーを描画しないため、
 * シェア用ビュー・エクスポート・インポート・ログアウト・テーマの切り替えの入口はここだけになる。
 * Context から値を集めて AppMenu へ渡すだけのコンテナ。
 */
export function MobileMenu() {
  const {
    isMobileMenuOpen,
    mobileMenuRef,
    toggleMobileMenu,
    closeMobileMenu,
    theme,
    toggleTheme,
    openShareView,
  } = useSaunaUI();
  // 記録本体は購読しない（エクスポートはクリック時点の記録を読む）
  const { importInputRef, exportVisits, handleImportData, logout } = useVisitsActions();
  const { importing, exporting, dataSource, user } = useVisitsStatus();

  return (
    <div className="mobile-menu-wrap" ref={mobileMenuRef}>
      {/*
        外側のタップでは閉じるだけにし、下の行や絞り込みを押させない。mobileMenuRef の中に置いて
        useUIState の pointerdown では閉じないようにする（先に消えると、続く click が下の行へ届く）。
      */}
      {isMobileMenuOpen && (
        <div className="list-menu-backdrop" onClick={closeMobileMenu} aria-hidden="true" />
      )}
      <AppMenu
        isOpen={isMobileMenuOpen}
        onToggle={toggleMobileMenu}
        onClose={closeMobileMenu}
        themeToggle={{ theme, onToggle: toggleTheme }}
        onOpenShareView={openShareView}
        onExportVisits={() => void exportVisits()}
        exporting={exporting}
        importing={importing}
        onImportClick={() => importInputRef.current?.click()}
        onLogout={dataSource === "api" ? () => void logout() : undefined}
        userEmail={user?.email}
      />
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        style={{ display: "none" }}
        onChange={handleImportData}
      />
    </div>
  );
}
