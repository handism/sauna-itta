import { useCallback, FormEvent, RefObject } from "react";
import { VisitFormState, LatLng, VisitHistoryEntry, SaunaVisit } from "../types";
import { validateVisitForm } from "../utils";
import type { ShowToast } from "../components/common/Toast";

export interface UseVisitCrudOptions {
  editingId: string | null;
  /** 編集中の記録。更新・履歴削除は ID ではなくこれを渡す（lockVersion を含むため） */
  editingVisit: SaunaVisit | null;
  selectedLocation: LatLng | null;
  historyEntries: VisitHistoryEntry[];
  formRef: RefObject<VisitFormState>;
  /** 履歴の削除に合わせてフォームを直す。利用者の入力ではないので、未保存の変更には数えない */
  syncFormWithSaved: (update: (prev: VisitFormState) => VisitFormState) => void;
  addVisit: (location: LatLng, formState: VisitFormState) => Promise<{ success: boolean }>;
  editVisit: (visit: SaunaVisit, location: LatLng, formState: VisitFormState) => Promise<{ success: boolean }>;
  deleteVisit: (id: string) => Promise<{ success: boolean }>;
  removeHistoryEntry: (visit: SaunaVisit, entryIndex: number) => Promise<{ success: boolean }>;
  openDeleteConfirm: () => void;
  closeDeleteConfirm: () => void;
  showToast: ShowToast;
  cancelEditing: (completed?: boolean) => void;
}

export function useVisitCrud({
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
}: UseVisitCrudOptions) {
  const handleDelete = useCallback(() => {
    if (!editingId) return;
    openDeleteConfirm();
  }, [editingId, openDeleteConfirm]);

  const confirmDelete = useCallback(async () => {
    if (!editingId) return;
    const { success } = await deleteVisit(editingId);
    // 失敗時のトーストは useSaunaVisits の runMutation が Repository のエラーで既に出している。
    // ここで重ねると、Toast は単一 state のため後勝ちで上書きされ、
    // 409 競合や通信障害まで保存容量の話にすり替わる。成功時だけ通知すること。
    if (success) {
      showToast("記録を削除しました。", "success");
    }
    closeDeleteConfirm();
    cancelEditing(true);
  }, [editingId, deleteVisit, showToast, closeDeleteConfirm, cancelEditing]);

  /**
   * @param onCompleted 保存が成功して編集を閉じた後に呼ばれる。モバイルのシート位置を
   *   戻すために使う（EditorProvider は MapStateProvider の親なのでシート位置を
   *   直接触れない。呼び出し側が MapStateContext の関数を渡す）。
   */
  const handleSubmit = useCallback(
    async (e: FormEvent, onCompleted?: () => void) => {
      e.preventDefault();
      if (!selectedLocation) {
        showToast("サウナの場所が選択されていません。", "error");
        return;
      }

      const currentForm = formRef.current;
      const validation = validateVisitForm(currentForm);
      if (!validation.success) {
        showToast(validation.errors[0] ?? "入力内容に不備があります。", "error");
        return;
      }

      let success = false;
      if (editingId) {
        // 編集中に別の操作（再読み込み・削除）で一覧から消えた場合
        if (!editingVisit) {
          showToast("編集中の記録が見つかりません。再読み込みしてからもう一度お試しください。", "error");
          return;
        }
        const result = await editVisit(editingVisit, selectedLocation, currentForm);
        success = result.success;
      } else {
        const result = await addVisit(selectedLocation, currentForm);
        success = result.success;
      }

      // 失敗時のトーストは runMutation が Repository のエラーで既に出している（上書きしないこと）
      if (!success) return;

      cancelEditing(true);
      onCompleted?.();
    },
    [selectedLocation, editingId, editingVisit, editVisit, addVisit, showToast, cancelEditing, formRef],
  );

  const handleDeleteHistoryEntry = useCallback(
    async (index: number) => {
      if (!editingVisit) return;

      const { success } = await removeHistoryEntry(editingVisit, index);
      if (!success) return;

      // フォームが写しているのは「前回の記録を修正」中の最新の履歴だけ。最新以外を消したときや
      // 「新しい訪問を追加」の入力中に書き換えると、未保存の入力が前回の訪問の内容で上書きされる
      if (index !== historyEntries.length - 1) return;
      const newLatest = historyEntries.at(-2);
      if (!newLatest) return;

      syncFormWithSaved((prev) =>
        prev.appendHistory
          ? prev
          : {
              ...prev,
              date: newLatest.date,
              comment: newLatest.comment,
              rating: newLatest.rating ?? 0,
              image: newLatest.image ?? "",
            },
      );
    },
    [editingVisit, removeHistoryEntry, historyEntries, syncFormWithSaved],
  );

  return {
    handleDelete,
    confirmDelete,
    handleSubmit,
    handleDeleteHistoryEntry,
  };
}
