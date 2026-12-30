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
  enableClustering: boolean;
  showBadges: boolean;
  selectedVisit: SaunaVisit | null;
}

export interface MapStateActionsType {
  setHoveredId: (id: string | null) => void;
  setSelectedId: (id: string | null) => void;
  setSnapPosition: (pos: SheetSnapPosition) => void;
  handleZoomChange: (zoom: number) => void;
  toggleClustering: () => void;
  handleSelectVisit: (visit: SaunaVisit) => void;
  handleDeselectVisit: () => void;
  handleEditVisit: (visit: SaunaVisit, options?: StartEditingOptions) => void;
  handleCancelEditing: (completed?: boolean) => void;
  /** 編集を閉じ終えたときのシート位置の後始末。保存完了時に VisitForm から呼ばれる */
  handleEditingFinished: () => void;
  handleListSelectVisit: (visit: SaunaVisit) => void;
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
  const { startEditing, cancelEditing, startCreateFromNav } = useSaunaEditorActions();

  const {
    hoveredId,
    setHoveredId,
    selectedId,
    setSelectedId,
    mapTargetOverride,
    snapPosition,
    setSnapPosition,
    handleZoomChange,
    enableClustering,
    toggleClustering,
    showBadges,
    selectedVisit,
    handleSelectVisit,
    handleDeselectVisit,
  } = useMapViewState(visits, isMobile);

  const activeMapTarget = mapTargetOverride;

  // 編集の開始／終了はモバイルのシート位置と連動するため、呼び出し側で個別に
  // setSnapPosition せずここへ集約する（リスト・マーカー・ピンヒントで共通）
  const handleEditVisit = useCallback(
    (visit: SaunaVisit, options?: StartEditingOptions) => {
      setSelectedId(visit.id);
      startEditing(visit, options);
      if (isMobile) setSnapPosition("full");
    },
    [setSelectedId, startEditing, isMobile, setSnapPosition],
  );

  // 保存でもキャンセルでも、編集を閉じたらシートは最小化して地図を見せる
  const handleEditingFinished = useCallback(() => {
    if (isMobile) setSnapPosition("min");
  }, [isMobile, setSnapPosition]);

  const handleCancelEditing = useCallback(
    (completed = false) => {
      cancelEditing(completed);
      handleEditingFinished();
    },
    [cancelEditing, handleEditingFinished],
  );

  const handleListSelectVisit = useCallback(
    (visit: SaunaVisit) => {
      handleSelectVisit(visit);
      if (isMobile) setSnapPosition("half");
    },
    [handleSelectVisit, isMobile, setSnapPosition],
  );

  const handleSelectMobileTab = useCallback(
    (tab: MobileTab) => {
      if (tab === "map") {
        cancelEditing(true);
        setSnapPosition("min");
      } else if (tab === "list") {
        cancelEditing(true);
        setSnapPosition("half");
      } else if (tab === "add") {
        startCreateFromNav();
        setSnapPosition("full");
      }
    },
    [cancelEditing, startCreateFromNav, setSnapPosition],
  );

  // 統計画面の下部ナビから来たときは、指定された状態（一覧・追加）で開く。1 回だけ処理する
  const urlTabHandledRef = useRef(false);
  useEffect(() => {
    if (urlTabHandledRef.current) return;
    urlTabHandledRef.current = true;

    const tab = readMobileTabParam(window.location.search);
    if (!tab) return;
    window.history.replaceState(null, "", removeMobileTabParam(window.location.href));
    // エフェクト内の同期的な setState を避ける（useMapViewState の ?id= と同じ）
    if (isMobile) queueMicrotask(() => handleSelectMobileTab(tab));
  }, [isMobile, handleSelectMobileTab]);

  const stateValue = useMemo<MapStateValueType>(
    () => ({
      hoveredId,
      selectedId,
      activeMapTarget,
      snapPosition,
      enableClustering,
      showBadges,
      selectedVisit: selectedVisit ?? null,
    }),
    [
      hoveredId,
      selectedId,
      activeMapTarget,
      snapPosition,
      enableClustering,
      showBadges,
      selectedVisit,
    ],
  );

  const actionsValue = useMemo<MapStateActionsType>(
    () => ({
      setHoveredId,
      setSelectedId,
      setSnapPosition,
      handleZoomChange,
      toggleClustering,
      handleSelectVisit,
      handleDeselectVisit,
      handleEditVisit,
      handleCancelEditing,
      handleEditingFinished,
      handleListSelectVisit,
      handleSelectMobileTab,
    }),
    [
      setHoveredId,
      setSelectedId,
      setSnapPosition,
      handleZoomChange,
      toggleClustering,
      handleSelectVisit,
      handleDeselectVisit,
      handleEditVisit,
      handleCancelEditing,
      handleEditingFinished,
      handleListSelectVisit,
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

