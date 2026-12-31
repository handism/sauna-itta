"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useSyncExternalStore,
  ReactNode,
  RefObject,
} from "react";
import { useUIState } from "../hooks/useUIState";
import { useTheme } from "../hooks/useTheme";
import { useToast } from "../hooks/useToast";
import { getInitialIsMobile, MOBILE_BREAKPOINT } from "../utils";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export interface UIStateContextType {
  isMobile: boolean;
  mounted: boolean;
  theme: "dark" | "light";
  isShareViewOpen: boolean;
  isMobileMenuOpen: boolean;
  isFilterPanelOpen: boolean;
  isDeleteConfirmOpen: boolean;
  isDiscardConfirmOpen: boolean;
  mobileMenuRef: RefObject<HTMLDivElement | null>;
  toast: ReturnType<typeof useToast>["toast"];
}

export interface UIActionsContextType {
  toggleTheme: () => void;
  openShareView: () => void;
  closeShareView: () => void;
  toggleMobileMenu: () => void;
  closeMobileMenu: () => void;
  toggleFilterPanel: () => void;
  openFilterPanel: () => void;
  closeFilterPanel: () => void;
  openDeleteConfirm: () => void;
  closeDeleteConfirm: () => void;
  /** 入力の破棄を確認する。破棄すると答えたときだけ onDiscard を実行する */
  openDiscardConfirm: (onDiscard: () => void) => void;
  closeDiscardConfirm: () => void;
  confirmDiscard: () => void;
  showToast: ReturnType<typeof useToast>["showToast"];
  clearToast: ReturnType<typeof useToast>["clearToast"];
}

export type UIContextType = UIStateContextType & UIActionsContextType;

export interface UIViewportContextType {
  isMobile: boolean;
  mounted: boolean;
}

const UIViewportContext = createContext<UIViewportContextType | null>(null);
const UIStateContext = createContext<UIStateContextType | null>(null);
const UIActionsContext = createContext<UIActionsContextType | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const [isMobile, setIsMobile] = useState(getInitialIsMobile);
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);

  const {
    isShareViewOpen,
    isMobileMenuOpen,
    isFilterPanelOpen,
    isDeleteConfirmOpen,
    isDiscardConfirmOpen,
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
  } = useUIState();

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    const mediaQuery = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const handleChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const viewportValue = useMemo(
    () => ({ isMobile, mounted }),
    [isMobile, mounted],
  );

  const stateValue = useMemo(
    () => ({
      isMobile,
      mounted,
      theme,
      isShareViewOpen,
      isMobileMenuOpen,
      isFilterPanelOpen,
      isDeleteConfirmOpen,
      isDiscardConfirmOpen,
      mobileMenuRef,
      toast,
    }),
    [
      isMobile,
      mounted,
      theme,
      isShareViewOpen,
      isMobileMenuOpen,
      isFilterPanelOpen,
      isDeleteConfirmOpen,
      isDiscardConfirmOpen,
      mobileMenuRef,
      toast,
    ],
  );

  const actionsValue = useMemo(
    () => ({
      toggleTheme,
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
      showToast,
      clearToast,
    }),
    [
      toggleTheme,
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
      showToast,
      clearToast,
    ],
  );

  return (
    <UIViewportContext.Provider value={viewportValue}>
      <UIStateContext.Provider value={stateValue}>
        <UIActionsContext.Provider value={actionsValue}>
          {children}
        </UIActionsContext.Provider>
      </UIStateContext.Provider>
    </UIViewportContext.Provider>
  );
}

export function useSaunaViewport() {
  const context = useContext(UIViewportContext);
  if (!context) {
    throw new Error("useSaunaViewport must be used within a UIProvider");
  }
  return context;
}

export function useSaunaUIState() {
  const context = useContext(UIStateContext);
  if (!context) {
    throw new Error("useSaunaUIState must be used within a UIProvider");
  }
  return context;
}

export function useSaunaUIActions() {
  const context = useContext(UIActionsContext);
  if (!context) {
    throw new Error("useSaunaUIActions must be used within a UIProvider");
  }
  return context;
}

export function useSaunaUI(): UIContextType {
  const state = useSaunaUIState();
  const actions = useSaunaUIActions();
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}
