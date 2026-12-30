import { useCallback, useMemo, useReducer } from "react";
import { LatLng, SaunaVisit } from "../types";

type EditorMode = "list" | "creating:pick" | "creating:form" | "editing";

interface EditorState {
  mode: EditorMode;
  editingId: string | null;
  selectedLocation: LatLng | null;
  isSidebarExpanded: boolean;
  mapTarget: LatLng | null;
}

type EditorAction =
  | { type: "start_create"; isMobile: boolean }
  | { type: "start_edit"; visit: SaunaVisit }
  | { type: "select_location"; location: LatLng; isMobile: boolean }
  | { type: "start_repick" }
  | { type: "cancel_repick" }
  | { type: "cancel_edit"; completed: boolean; isMobile: boolean }
  | { type: "toggle_sidebar" }
  | { type: "expand_sidebar" };

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "start_create":
      return {
        ...state,
        mode: "creating:pick",
        editingId: null,
        selectedLocation: null,
        isSidebarExpanded: action.isMobile ? false : state.isSidebarExpanded,
      };

    case "start_edit":
      return {
        ...state,
        mode: "editing",
        editingId: action.visit.id,
        selectedLocation: { lat: action.visit.lat, lng: action.visit.lng },
        mapTarget: { lat: action.visit.lat, lng: action.visit.lng },
        isSidebarExpanded: true,
      };

    case "select_location":
      return {
        ...state,
        mode: state.mode === "creating:pick" ? "creating:form" : state.mode,
        selectedLocation: action.location,
        isSidebarExpanded: action.isMobile ? true : state.isSidebarExpanded,
      };

    // 選んだ場所は残す。取りやめたときに元の場所のままフォームへ戻るため
    case "start_repick":
      if (state.mode !== "creating:form") return state;
      return { ...state, mode: "creating:pick", isSidebarExpanded: false };

    case "cancel_repick":
      if (state.mode !== "creating:pick" || !state.selectedLocation) return state;
      return { ...state, mode: "creating:form", isSidebarExpanded: true };

    case "cancel_edit":
      return {
        ...state,
        mode: "list",
        editingId: null,
        selectedLocation: null,
        isSidebarExpanded: action.isMobile ? action.completed : state.isSidebarExpanded,
      };

    case "toggle_sidebar":
      return {
        ...state,
        isSidebarExpanded: !state.isSidebarExpanded,
      };

    case "expand_sidebar":
      return state.isSidebarExpanded ? state : { ...state, isSidebarExpanded: true };

    default:
      return state;
  }
}

export function useEditorState(isMobile: boolean) {
  const [state, dispatch] = useReducer(editorReducer, {
    mode: "list",
    editingId: null,
    selectedLocation: null,
    isSidebarExpanded: !isMobile,
    mapTarget: null,
  });

  // ここで毎回新しい関数を返すと、EditorActions Context の値が毎レンダー変わり、
  // 編集操作を購読している全消費側が再レンダリング対象になる（React Compiler が
  // 効かないテスト環境では特に顕著）。参照を安定させておくこと。
  const startCreate = useCallback(
    () => dispatch({ type: "start_create", isMobile }),
    [isMobile],
  );

  const startEdit = useCallback(
    (visit: SaunaVisit) => dispatch({ type: "start_edit", visit }),
    [],
  );

  const selectLocation = useCallback(
    (location: LatLng) => dispatch({ type: "select_location", location, isMobile }),
    [isMobile],
  );

  const startRepick = useCallback(() => dispatch({ type: "start_repick" }), []);
  const cancelRepick = useCallback(() => dispatch({ type: "cancel_repick" }), []);

  const cancelEdit = useCallback(
    (completed = false) => dispatch({ type: "cancel_edit", completed, isMobile }),
    [isMobile],
  );

  const toggleSidebar = useCallback(() => dispatch({ type: "toggle_sidebar" }), []);
  const expandSidebar = useCallback(() => dispatch({ type: "expand_sidebar" }), []);

  return useMemo(
    () => ({
      state,
      startCreate,
      startEdit,
      selectLocation,
      startRepick,
      cancelRepick,
      cancelEdit,
      toggleSidebar,
      expandSidebar,
    }),
    [
      state,
      startCreate,
      startEdit,
      selectLocation,
      startRepick,
      cancelRepick,
      cancelEdit,
      toggleSidebar,
      expandSidebar,
    ],
  );
}
