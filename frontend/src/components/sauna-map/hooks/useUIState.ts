"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type ModalType = "share" | "deleteConfirm" | null;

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
  };
}
