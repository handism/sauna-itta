"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  ReactNode,
  FormEvent,
} from "react";
import { useEditorState } from "../hooks/useEditorState";
import { useVisitFormState } from "../hooks/useVisitFormState";
import { useVisitCrud } from "../hooks/useVisitCrud";
import { useSaunaUIActions, useSaunaViewport } from "./UIContext";
import { useVisitsActions, useVisitsData, useVisitsStatus } from "./VisitsCRUDContext";
import { useVisitFilterActions } from "./VisitFiltersContext";
import { getVisitHistoryEntries } from "../utils";
import { SaunaVisit, StartEditingOptions, VisitFormState, LatLng } from "../types";

/**
 * 入力中のフォーム値だけを載せる Context。
 *
 * これを EditorState 側に同居させると、1 文字入力するたびに編集状態を購読している
 * 全消費側（SaunaMapContent / DesktopSidebar / VisitList）が再レンダリング対象になる。
 * フォームの値が要るのは VisitForm だけなので、必ず分けておくこと。
 */
export interface EditorFormContextType {
  form: VisitFormState;
  setForm: React.Dispatch<React.SetStateAction<VisitFormState>>;
  imageUploading: boolean;
  saving: boolean;
}

export interface EditorStateContextType {
  editorState: ReturnType<typeof useEditorState>["state"];
  mode: ReturnType<typeof useEditorState>["state"]["mode"];
  editingId: string | null;
  selectedLocation: LatLng | null;
  isSidebarExpanded: boolean;
  isAdding: boolean;
  isMobilePickingLocation: boolean;
  isCreating: boolean;
  editingVisit: SaunaVisit | null;
  historyEntries: ReturnType<typeof getVisitHistoryEntries>;
}

export interface EditorActionsContextType {
  startNewVisit: () => void;
  startEditing: (visit: SaunaVisit, options?: StartEditingOptions) => void;
  handleDelete: () => void;
  confirmDelete: () => void;
  handleLocationSelect: (lat: number, lng: number) => void;
  /** 入力中の内容を残したまま、モバイルの場所選択へ戻る */
  startRepick: () => void;
  /** 選び直しをやめ、元の場所のままフォームへ戻る */
  cancelRepick: () => void;
  handleBoundsChange: (bounds: { northEast: LatLng; southWest: LatLng }) => void;
  /** onCompleted は保存成功後に呼ばれる（モバイルのシート位置を戻すために使う） */
  handleSubmit: (e: FormEvent, onCompleted?: () => void) => Promise<void>;
  handleImageFile: (file: File) => Promise<void>;
  handleRemoveImage: () => void;
  handleDeleteHistoryEntry: (index: number) => Promise<void>;
  cancelEditing: (completed?: boolean) => void;
  toggleSidebar: () => void;
  /** 折りたたんだサイドバーを開く（開いていれば何もしない） */
  expandSidebar: () => void;
  /**
   * モバイルの下部ナビの「追加」。登録の入力中なら入力を残して場所の選び直しへ、
   * それ以外は新しいフォームで場所の選択へ進む。
   */
  startCreateFromNav: () => void;
  /** startCreateFromNav が入力を残したまま進むか（登録の入力中で、場所の選び直しになる） */
  canRepickLocation: () => boolean;
  /** 閉じると失われる、未保存の入力があるか */
  hasUnsavedInput: () => boolean;
}

const EditorFormContext = createContext<EditorFormContextType | null>(null);
const EditorStateContext = createContext<EditorStateContextType | null>(null);
const EditorActionsContext = createContext<EditorActionsContextType | null>(null);

export function EditorProvider({ children }: { children: ReactNode }) {
  const { isMobile } = useSaunaViewport();
  const { showToast, openDeleteConfirm, closeDeleteConfirm } =
    useSaunaUIActions();
  const { visits } = useVisitsData();
  const { saving } = useVisitsStatus();
  const { addVisit, editVisit, deleteVisit, removeHistoryEntry } = useVisitsActions();
  // 地図の表示範囲フィルターを更新するために setFilters のみ利用する
  const { setFilters } = useVisitFilterActions();

  const {
    state: editorState,
    startCreate,
    startEdit,
    selectLocation,
    startRepick,
    cancelRepick,
    cancelEdit,
    toggleSidebar,
    expandSidebar,
  } = useEditorState(isMobile);

  const { mode, editingId, selectedLocation, isSidebarExpanded } = editorState;

  const isAdding = mode !== "list";
  const isMobilePickingLocation = isMobile && mode === "creating:pick";
  const isCreating = mode === "creating:pick" || mode === "creating:form";

  const editingVisit = editingId ? visits.find((v) => v.id === editingId) ?? null : null;
  const historyEntries = useMemo(
    () => (editingVisit ? getVisitHistoryEntries(editingVisit) : []),
    [editingVisit],
  );

  const handleLocationSelect = useCallback(
    (lat: number, lng: number) => {
      selectLocation({ lat, lng });
    },
    [selectLocation],
  );

  const handleBoundsChange = useCallback(
    (bounds: { northEast: LatLng; southWest: LatLng }) => {
      setFilters((prev) => ({
        ...prev,
        mapBounds: bounds,
      }));
    },
    [setFilters],
  );

  const {
    form,
    setForm,
    formRef,
    imageUploading,
    hasFormChanges,
    syncFormWithSaved,
    startNewVisit,
    startEditing,
    cancelEditing,
    handleImageFile,
    handleRemoveImage,
  } = useVisitFormState({
    startCreate,
    startEdit,
    cancelEdit,
    showToast,
  });

  // 操作関数の参照を mode で変えない（EditorActions の購読側が再レンダリングされる）ため ref から読む
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const canRepickLocation = useCallback(() => modeRef.current === "creating:form", []);

  const startCreateFromNav = useCallback(() => {
    if (canRepickLocation()) startRepick();
    else startNewVisit();
  }, [canRepickLocation, startRepick, startNewVisit]);

  // 編集で動かしたピンも未保存の変更に数える。新規登録で場所を選んだだけなら、
  // もう一度地図を押せば済むので数えない
  const isLocationMoved =
    editingVisit !== null &&
    selectedLocation !== null &&
    (editingVisit.lat !== selectedLocation.lat || editingVisit.lng !== selectedLocation.lng);
  const isLocationMovedRef = useRef(isLocationMoved);
  useEffect(() => {
    isLocationMovedRef.current = isLocationMoved;
  }, [isLocationMoved]);

  const hasUnsavedInput = useCallback(
    () => isLocationMovedRef.current || hasFormChanges(),
    [hasFormChanges],
  );

  const {
    handleDelete,
    confirmDelete,
    handleSubmit,
    handleDeleteHistoryEntry,
  } = useVisitCrud({
    editingId,
    editingVisit,
    selectedLocation,
    historyEntries,
    formRef,
    syncFormWithSaved,
    addVisit,
    editVisit,
    deleteVisit,
    removeHistoryEntry,
    openDeleteConfirm,
    closeDeleteConfirm,
    showToast,
    cancelEditing,
  });

  // フォームの値は state 側に混ぜないこと（1 文字ごとに全消費側が再レンダリングされる）
  const formValue = useMemo(
    () => ({ form, setForm, imageUploading, saving }),
    [form, setForm, imageUploading, saving],
  );

  const stateValue = useMemo(
    () => ({
      editorState,
      mode,
      editingId,
      selectedLocation,
      isSidebarExpanded,
      isAdding,
      isMobilePickingLocation,
      isCreating,
      editingVisit,
      historyEntries,
    }),
    [
      editorState,
      mode,
      editingId,
      selectedLocation,
      isSidebarExpanded,
      isAdding,
      isMobilePickingLocation,
      isCreating,
      editingVisit,
      historyEntries,
    ],
  );

  const actionsValue = useMemo(
    () => ({
      startNewVisit,
      startEditing,
      handleDelete,
      confirmDelete,
      handleLocationSelect,
      startRepick,
      cancelRepick,
      handleBoundsChange,
      handleSubmit,
      handleImageFile,
      handleRemoveImage,
      handleDeleteHistoryEntry,
      cancelEditing,
      toggleSidebar,
      expandSidebar,
      startCreateFromNav,
      canRepickLocation,
      hasUnsavedInput,
    }),
    [
      startNewVisit,
      startEditing,
      handleDelete,
      confirmDelete,
      handleLocationSelect,
      startRepick,
      cancelRepick,
      handleBoundsChange,
      handleSubmit,
      handleImageFile,
      handleRemoveImage,
      handleDeleteHistoryEntry,
      cancelEditing,
      toggleSidebar,
      expandSidebar,
      startCreateFromNav,
      canRepickLocation,
      hasUnsavedInput,
    ],
  );

  return (
    <EditorStateContext.Provider value={stateValue}>
      <EditorActionsContext.Provider value={actionsValue}>
        <EditorFormContext.Provider value={formValue}>
          {children}
        </EditorFormContext.Provider>
      </EditorActionsContext.Provider>
    </EditorStateContext.Provider>
  );
}

/** 入力中のフォーム値。VisitForm 以外から購読しないこと。 */
export function useSaunaEditorForm() {
  const context = useContext(EditorFormContext);
  if (!context) {
    throw new Error("useSaunaEditorForm must be used within an EditorProvider");
  }
  return context;
}

export function useSaunaEditorState() {
  const context = useContext(EditorStateContext);
  if (!context) {
    throw new Error("useSaunaEditorState must be used within an EditorProvider");
  }
  return context;
}

export function useSaunaEditorActions() {
  const context = useContext(EditorActionsContext);
  if (!context) {
    throw new Error("useSaunaEditorActions must be used within an EditorProvider");
  }
  return context;
}
