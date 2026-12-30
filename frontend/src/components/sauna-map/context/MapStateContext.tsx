"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import { useMapViewState } from "../hooks/useMapViewState";
import { useSelectedVisitUrl } from "../hooks/useSelectedVisitUrl";
import { useSaunaViewport } from "./UIContext";
import { useVisitsData } from "./VisitsCRUDContext";
import { useSaunaEditorActions } from "./EditorContext";
import { readMobileTabParam, removeMobileTabParam } from "../utils/mobileTab";
import { SheetSnapPosition, SaunaVisit, LatLng, MobileTab, StartEditingOptions } from "../types";

export interface MapStateValueType {
  hoveredId: string | null;
  selectedId: string | null;
  activeMapTarget: LatLng | null;
  snapPosition: SheetSnapPosition;
  /** 詳細を閉じたときに戻るシート位置（下部ナビは、詳細を開く前の画面を選択中にする） */
  returnSnap: SheetSnapPosition;
  enableClustering: boolean;
  showBadges: boolean;
  selectedVisit: SaunaVisit | null;
}

export interface MapStateActionsType {
  setHoveredId: (id: string | null) => void;
  setSnapPosition: (pos: SheetSnapPosition) => void;
  handleZoomChange: (zoom: number) => void;
  toggleClustering: () => void;
  /** 記録を選び、施設の詳細を開く（一覧・地図のピン・URL で共通） */
  handleSelectVisit: (visit: SaunaVisit) => void;
  /** 詳細を閉じる。snap を省くと、モバイルのシートは開く前の位置へ戻る */
  handleCloseDetail: (snap?: SheetSnapPosition) => void;
  handleStartNewVisit: () => void;
  handleEditVisit: (visit: SaunaVisit, options?: StartEditingOptions) => void;
  handleCancelEditing: (completed?: boolean) => void;
  /** 編集を閉じ終えたときのシート位置の後始末。保存完了時に VisitForm から呼ばれる */
  handleEditingFinished: () => void;
  handleSelectMobileTab: (tab: MobileTab) => void;
}

export type MapStateContextType = MapStateValueType & MapStateActionsType;

const MapStateValueContext = createContext<MapStateValueType | null>(null);
const MapStateActionsContext = createContext<MapStateActionsType | null>(null);

export function MapStateProvider({ children }: { children: ReactNode }) {
  const { isMobile } = useSaunaViewport();
  const { visits } = useVisitsData();
  // 必要なのは操作関数だけ。useSaunaEditorState() まで購読すると
  // サイドバーの開閉や場所選択のたびに Provider ごと再レンダリングされる
  const { startEditing, cancelEditing, startNewVisit, startCreateFromNav, expandSidebar } =
    useSaunaEditorActions();

  const {
    hoveredId,
    setHoveredId,
    selectedId,
    selectedVisit,
    mapTarget,
    snapPosition,
    returnSnap,
    setSnapPosition,
    selectVisit,
    editVisit,
    finishEdit,
    closeVisit,
    handleZoomChange,
    enableClustering,
    toggleClustering,
    showBadges,
  } = useMapViewState(visits);

  const handleSelectVisit = useCallback(
    (visit: SaunaVisit) => {
      selectVisit(visit);
      // デスクトップの詳細はサイドバーの中に出るため、折りたたんでいたら開く
      expandSidebar();
    },
    [selectVisit, expandSidebar],
  );

  useSelectedVisitUrl({ visits, selectedId, onSelect: handleSelectVisit, onClose: closeVisit });

  // 編集の開始／終了はモバイルのシート位置と連動するため、呼び出し側で個別に
  // setSnapPosition せずここへ集約する（一覧・詳細・ピンヒントで共通）
  const handleEditVisit = useCallback(
    (visit: SaunaVisit, options?: StartEditingOptions) => {
      editVisit(visit);
      startEditing(visit, options);
    },
    [editVisit, startEditing],
  );

  const handleStartNewVisit = useCallback(() => {
    // 開いていた詳細を残すと、登録を終えた後に関係のない施設が出る
    closeVisit("full");
    startNewVisit();
  }, [closeVisit, startNewVisit]);

  const handleCancelEditing = useCallback(
    (completed = false) => {
      cancelEditing(completed);
      finishEdit();
    },
    [cancelEditing, finishEdit],
  );

  const handleSelectMobileTab = useCallback(
    (tab: MobileTab) => {
      if (tab === "add") {
        startCreateFromNav();
        closeVisit("full");
        return;
      }
      cancelEditing(true);
      closeVisit(tab === "list" ? "half" : "min");
    },
    [cancelEditing, startCreateFromNav, closeVisit],
  );

  // 統計画面の下部ナビから来たときは、指定された状態（一覧・追加）で開く。1 回だけ処理する
  const urlTabHandledRef = useRef(false);
  useEffect(() => {
    if (urlTabHandledRef.current) return;
    urlTabHandledRef.current = true;

    const tab = readMobileTabParam(window.location.search);
    if (!tab) return;
    window.history.replaceState(null, "", removeMobileTabParam(window.location.href));
    // エフェクト内の同期的な setState を避ける（useSelectedVisitUrl の ?id= と同じ）
    if (isMobile) queueMicrotask(() => handleSelectMobileTab(tab));
  }, [isMobile, handleSelectMobileTab]);

  const stateValue = useMemo<MapStateValueType>(
    () => ({
      hoveredId,
      selectedId,
      activeMapTarget: mapTarget,
      snapPosition,
      returnSnap,
      enableClustering,
      showBadges,
      selectedVisit: selectedVisit ?? null,
    }),
    [
      hoveredId,
      selectedId,
      mapTarget,
      snapPosition,
      returnSnap,
      enableClustering,
      showBadges,
      selectedVisit,
    ],
  );

  const actionsValue = useMemo<MapStateActionsType>(
    () => ({
      setHoveredId,
      setSnapPosition,
      handleZoomChange,
      toggleClustering,
      handleSelectVisit,
      handleCloseDetail: closeVisit,
      handleStartNewVisit,
      handleEditVisit,
      handleCancelEditing,
      handleEditingFinished: finishEdit,
      handleSelectMobileTab,
    }),
    [
      setHoveredId,
      setSnapPosition,
      handleZoomChange,
      toggleClustering,
      handleSelectVisit,
      closeVisit,
      handleStartNewVisit,
      handleEditVisit,
      handleCancelEditing,
      finishEdit,
      handleSelectMobileTab,
    ],
  );

  return (
    <MapStateValueContext.Provider value={stateValue}>
      <MapStateActionsContext.Provider value={actionsValue}>
        {children}
      </MapStateActionsContext.Provider>
    </MapStateValueContext.Provider>
  );
}

export function useSaunaMapStateValue() {
  const context = useContext(MapStateValueContext);
  if (!context) {
    throw new Error("useSaunaMapStateValue must be used within a MapStateProvider");
  }
  return context;
}

export function useSaunaMapActions() {
  const context = useContext(MapStateActionsContext);
  if (!context) {
    throw new Error("useSaunaMapActions must be used within a MapStateProvider");
  }
  return context;
}

export function useSaunaMapState(): MapStateContextType {
  const state = useSaunaMapStateValue();
  const actions = useSaunaMapActions();
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}

