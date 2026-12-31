"use client";

import { KeyboardEvent, useEffect, useId, useRef } from "react";
import { Camera, Download, Upload, MoreHorizontal, Sun, Moon, Loader2, LogOut } from "lucide-react";
import { cx } from "../utils/classNames";

export interface AppMenuProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenShareView: () => void;
  onExportVisits: () => void;
  exporting: boolean;
  importing: boolean;
  onImportClick: () => void;
  /** apiモードでだけ渡す。localモードにはログインの概念がないため項目ごと出さない */
  onLogout?: () => void;
  userEmail?: string | null;
  /** テーマの切り替えをメニューに含めるときだけ渡す（デスクトップはヘッダーに専用のボタンがある） */
  themeToggle?: { theme: "dark" | "light"; onToggle: () => void };
  triggerClassName?: string;
}

/**
 * 「…」ボタンとメニュー本体。デスクトップのヘッダーとモバイルの一覧見出しで共用する。
 * メニューは位置の基準になる要素（.mobile-menu-wrap）の中に置くこと。
 */
export function AppMenu({
  isOpen,
  onToggle,
  onClose,
  onOpenShareView,
  onExportVisits,
  exporting,
  importing,
  onImportClick,
  onLogout,
  userEmail,
  themeToggle,
  triggerClassName,
}: AppMenuProps) {
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const menuTriggerId = useId();

  // WAI-ARIA の Menu Button パターン: 開いたら先頭の項目へフォーカスを移す
  useEffect(() => {
    if (!isOpen) return;
    getEnabledMenuItems(menuRef.current)[0]?.focus();
  }, [isOpen]);

  /**
   * 項目の実行前にフォーカスをトリガーへ戻す。メニューが消えるとフォーカスが body へ
   * 落ちるため。シェア用ビュー等のモーダルを閉じたときも、ここへ戻ってくる。
   */
  const selectMenuItem = (action: () => void) => {
    menuTriggerRef.current?.focus();
    action();
    onClose();
  };

  const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      menuTriggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") {
      // 確定せず閉じ、フォーカスは通常の Tab 移動に任せる
      onClose();
      return;
    }

    const items = getEnabledMenuItems(e.currentTarget);
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next: number;
    switch (e.key) {
      case "ArrowDown":
        next = (current + 1) % items.length;
        break;
      case "ArrowUp":
        next = (current - 1 + items.length) % items.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = items.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    items[next].focus();
  };

  return (
    <>
      <button
        ref={menuTriggerRef}
        id={menuTriggerId}
        type="button"
        className={cx("mobile-menu-btn", triggerClassName)}
        onClick={onToggle}
        aria-label="メニュー"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
      >
        <MoreHorizontal size={18} />
      </button>
      {isOpen && (
        <div
          className="mobile-menu-dropdown"
          role="menu"
          id={menuId}
          ref={menuRef}
          aria-labelledby={menuTriggerId}
          onKeyDown={handleMenuKeyDown}
        >
          {themeToggle && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => selectMenuItem(themeToggle.onToggle)}
            >
              {themeToggle.theme === "dark" ? (
                <>
                  <Sun size={15} /> ライトモードに切り替え
                </>
              ) : (
                <>
                  <Moon size={15} /> ダークモードに切り替え
                </>
              )}
            </button>
          )}
          {themeToggle && <div role="separator" className="mobile-menu-separator" />}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => selectMenuItem(onOpenShareView)}
          >
            <Camera size={15} /> シェア用ビュー
          </button>
          {/* 「見せる」「データの出し入れ」「アカウント」で区切り、ログアウトの誤タップを防ぐ */}
          <div role="separator" className="mobile-menu-separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={exporting}
            onClick={() => selectMenuItem(onExportVisits)}
          >
            {exporting ? (
              <>
                <Loader2 size={15} className="spin-icon" /> 書き出し中...
              </>
            ) : (
              <>
                <Download size={15} /> エクスポート
              </>
            )}
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={importing}
            onClick={() => selectMenuItem(onImportClick)}
          >
            {importing ? (
              <>
                <Loader2 size={15} className="spin-icon" /> 取り込み中...
              </>
            ) : (
              <>
                <Upload size={15} /> インポート
              </>
            )}
          </button>
          {onLogout && <div role="separator" className="mobile-menu-separator" />}
          {onLogout && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              title={userEmail ?? undefined}
              onClick={() => selectMenuItem(onLogout)}
            >
              <LogOut size={15} />
              <span className="mobile-menu-item-label">
                ログアウト
                {userEmail && <span className="mobile-menu-item-subtext">{userEmail}</span>}
              </span>
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** 矢印キーで移動できるメニュー項目（処理中で押せない項目は飛ばす） */
function getEnabledMenuItems(menu: HTMLElement | null): HTMLButtonElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
  );
}
