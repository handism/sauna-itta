"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type ModalType = "share" | "deleteConfirm" | "discardConfirm" | null;

export function useUIState() {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);
  const toggleMobileMenu = useCallback(() => setIsMobileMenuOpen((v) => !v), []);

  const openShareView = useCallback(() => setActiveModal("share"), []);
  const closeShareView = useCallback(() => {
    setActiveModal((current) => (current === "share" ? null : current));
  }, []);

  const toggleFilterPanel = useCallback(() => setIsFilterPanelOpen((v) => !v), []);
  const openFilterPanel = useCallback(() => setIsFilterPanelOpen(true), []);
  const closeFilterPanel = useCallback(() => setIsFilterPanelOpen(false), []);

  const openDeleteConfirm = useCallback(() => setActiveModal("deleteConfirm"), []);
  const closeDeleteConfirm = useCallback(() => {
    setActiveModal((current) => (current === "deleteConfirm" ? null : current));
  }, []);

  /** 入力を破棄してよいと答えたときに続ける操作（一覧へ移る・別のフォームを開くなど） */
  const discardActionRef = useRef<(() => void) | null>(null);
  const openDiscardConfirm = useCallback((onDiscard: () => void) => {
    discardActionRef.current = onDiscard;
    setActiveModal("discardConfirm");
  }, []);
  const closeDiscardConfirm = useCallback(() => {
    discardActionRef.current = null;
    setActiveModal((current) => (current === "discardConfirm" ? null : current));
  }, []);
  const confirmDiscard = useCallback(() => {
    const onDiscard = discardActionRef.current;
    closeDiscardConfirm();
    onDiscard?.();
  }, [closeDiscardConfirm]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (mobileMenuRef.current?.contains(target)) return;
      setIsMobileMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return {
    isShareViewOpen: activeModal === "share",
    isMobileMenuOpen,
    isFilterPanelOpen,
    isDeleteConfirmOpen: activeModal === "deleteConfirm",
    isDiscardConfirmOpen: activeModal === "discardConfirm",
    mobileMenuRef,
    openShareView,
    closeShareView,
    toggleMobileMenu,
    closeMobileMenu,
    toggleFilterPanel,
    openFilterPanel,
    closeFilterPanel,
    openDeleteConfirm,
    closeDeleteConfirm,
    openDiscardConfirm,
    closeDiscardConfirm,
    confirmDiscard,
  };
}
