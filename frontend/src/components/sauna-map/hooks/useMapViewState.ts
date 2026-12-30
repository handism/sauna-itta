import { useCallback, useMemo, useReducer, useState } from "react";
import { SaunaVisit, LatLng, SheetSnapPosition } from "../types";

interface SelectionState {
  /** 選んでいる記録。選んでいる間は施設の詳細を開く */
  selectedId: string | null;
  hoveredId: string | null;
  mapTarget: LatLng | null;
  snapPosition: SheetSnapPosition;
  /** 詳細を開く前のシート位置。閉じたときに戻す（一覧から開いたら一覧、地図から開いたら地図） */
  returnSnap: SheetSnapPosition;
  /** フォームを開いているか。開いている間は「戻る」で選択が外れてもシートを動かさない */
  editing: boolean;
}

type SelectionAction =
  | { type: "select"; visit: SaunaVisit }
  | { type: "edit"; visit: SaunaVisit }
  | { type: "finish_edit" }
  | { type: "close"; snap?: SheetSnapPosition }
  | { type: "gone" }
  | { type: "hover"; id: string | null }
  | { type: "snap"; snap: SheetSnapPosition };

const INITIAL_SELECTION: SelectionState = {
  selectedId: null,
  hoveredId: null,
  mapTarget: null,
  snapPosition: "min",
  returnSnap: "min",
  editing: false,
};

const DESELECTED = { selectedId: null, hoveredId: null, mapTarget: null };

function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  // 詳細を開いたまま別のピンを選んだときは、最初に開く前の位置を覚えておく
  const returnSnap = state.selectedId ? state.returnSnap : state.snapPosition;

  switch (action.type) {
    case "select":
      return {
        selectedId: action.visit.id,
        hoveredId: action.visit.id,
        mapTarget: { lat: action.visit.lat, lng: action.visit.lng },
        snapPosition: "half",
        returnSnap,
        editing: false,
      };

    case "edit":
      return {
        ...state,
        selectedId: action.visit.id,
        // 詳細から編集へ進むときは、もうその場所を見せているので地図を動かさない
        mapTarget:
          state.selectedId === action.visit.id
            ? state.mapTarget
            : { lat: action.visit.lat, lng: action.visit.lng },
        snapPosition: "full",
        returnSnap,
        editing: true,
      };

    // 編集していた記録の詳細へ戻る。新規登録なら地図を見せる
    case "finish_edit":
      return { ...state, snapPosition: state.selectedId ? "half" : "min", editing: false };

    case "close": {
      if (!state.selectedId && !action.snap) return state;
      const fallback = state.editing ? state.snapPosition : state.returnSnap;
      return {
        ...state,
        ...DESELECTED,
        snapPosition: action.snap ?? fallback,
        editing: action.snap ? false : state.editing,
      };
    }

    case "gone":
      return { ...state, ...DESELECTED, snapPosition: state.returnSnap, editing: false };

    case "hover":
      return { ...state, hoveredId: action.id };

    case "snap":
      return { ...state, snapPosition: action.snap };
  }
}

export function useMapViewState(visits: SaunaVisit[]) {
  const [selection, dispatch] = useReducer(selectionReducer, INITIAL_SELECTION);
  const { selectedId } = selection;
  const [zoomLevel, setZoomLevel] = useState<number>(6);
  const [enableClustering, setEnableClustering] = useState<boolean>(true);

  const selectedVisit = useMemo(
    () => visits.find((v) => v.id === selectedId),
    [visits, selectedId]
  );

  // 選んでいた記録が消えた（削除・別タブでの変更・ログアウト）ら選択も外す。
  // 残すと、存在しない記録の ID が URL に残り続ける
  if (selectedId !== null && !selectedVisit) dispatch({ type: "gone" });

  const selectVisit = useCallback((visit: SaunaVisit) => dispatch({ type: "select", visit }), []);
  const editVisit = useCallback((visit: SaunaVisit) => dispatch({ type: "edit", visit }), []);
  const finishEdit = useCallback(() => dispatch({ type: "finish_edit" }), []);
  const closeVisit = useCallback((snap?: SheetSnapPosition) => dispatch({ type: "close", snap }), []);
  const setHoveredId = useCallback((id: string | null) => dispatch({ type: "hover", id }), []);
  const setSnapPosition = useCallback((snap: SheetSnapPosition) => dispatch({ type: "snap", snap }), []);

  const handleZoomChange = useCallback((zoom: number) => {
    setZoomLevel(zoom);
  }, []);

  const toggleClustering = useCallback(() => {
    setEnableClustering((prev) => !prev);
  }, []);

  return {
    hoveredId: selection.hoveredId,
    setHoveredId,
    selectedId,
    selectedVisit,
    mapTarget: selection.mapTarget,
    snapPosition: selection.snapPosition,
    returnSnap: selection.returnSnap,
    setSnapPosition,
    selectVisit,
    editVisit,
    finishEdit,
    closeVisit,
    zoomLevel,
    handleZoomChange,
    showBadges: zoomLevel >= 13,
    enableClustering,
    toggleClustering,
  };
}
