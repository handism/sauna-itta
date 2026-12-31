import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useVisitCrud, UseVisitCrudOptions } from "./useVisitCrud";
import { SaunaVisit, VisitFormState } from "../types";
import { getDefaultForm } from "../utils";

describe("useVisitCrud", () => {
  let mockForm: VisitFormState;
  let mockFormRef: { current: VisitFormState };
  let defaultOptions: UseVisitCrudOptions;

  beforeEach(() => {
    mockForm = getDefaultForm();
    mockFormRef = { current: mockForm };
    defaultOptions = {
      editingId: null,
      editingVisit: null,
      selectedLocation: { lat: 34.95, lng: 138.4 },
      historyEntries: [],
      formRef: mockFormRef,
      syncFormWithSaved: vi.fn(),
      addVisit: vi.fn().mockResolvedValue({ success: true }),
      editVisit: vi.fn().mockResolvedValue({ success: true }),
      deleteVisit: vi.fn().mockResolvedValue({ success: true }),
      removeHistoryEntry: vi.fn(),
      openDeleteConfirm: vi.fn(),
      closeDeleteConfirm: vi.fn(),
      showToast: vi.fn(),
      cancelEditing: vi.fn(),
    };
  });

  it("handleSubmit で新規登録成功時に addVisit と cancelEdit が呼ばれること", async () => {
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(defaultOptions));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(defaultOptions.addVisit).toHaveBeenCalledWith(
      { lat: 34.95, lng: 138.4 },
      expect.objectContaining({ name: "サウナ北欧" }),
    );
    expect(defaultOptions.cancelEditing).toHaveBeenCalledWith(true);
  });

  it("handleSubmit の onCompleted が保存成功時のみ呼ばれること（モバイルのシート位置を戻すため）", async () => {
    const { result, rerender } = renderHook(() => useVisitCrud(defaultOptions));
    const onCompleted = vi.fn();
    const submit = async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e, onCompleted);
    };

    // 名前が未入力のうちはバリデーションで止まるため呼ばれない
    await act(submit);
    expect(onCompleted).not.toHaveBeenCalled();

    // 名前を入力した状態にして再度テスト
    mockForm.name = "サウナ北欧";
    rerender();
    await act(submit);

    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it("handleSubmit で保存に失敗したときは onCompleted を呼ばないこと", async () => {
    const options = {
      ...defaultOptions,
      addVisit: vi.fn().mockResolvedValue({ success: false }),
    };
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(options));
    const onCompleted = vi.fn();

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e, onCompleted);
    });

    expect(onCompleted).not.toHaveBeenCalled();
    expect(options.cancelEditing).not.toHaveBeenCalled();
  });

  it("confirmDelete で削除成功時に deleteVisit, showToast, closeDeleteConfirm が呼ばれること", async () => {
    const options = { ...defaultOptions, editingId: "v1" };
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      await result.current.confirmDelete();
    });

    expect(options.deleteVisit).toHaveBeenCalledWith("v1");
    expect(options.showToast).toHaveBeenCalledWith("記録を削除しました。", "success");
    expect(options.closeDeleteConfirm).toHaveBeenCalled();
  });

  /*
   * 保存・削除の失敗は useSaunaVisits の runMutation が Repository のエラー文言で通知済み。
   * Toast は単一 state のため、ここで重ねると後勝ちで上書きされ、409 競合や通信障害まで
   * 別の原因（保存容量）にすり替わって表示される。
   */
  it("handleSubmit の保存失敗時はトーストを重ねないこと", async () => {
    const options = {
      ...defaultOptions,
      addVisit: vi.fn().mockResolvedValue({ success: false }),
    };
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(options.addVisit).toHaveBeenCalled();
    expect(options.showToast).not.toHaveBeenCalled();
  });

  it("confirmDelete の削除失敗時はトーストを重ねず、確認モーダルは閉じること", async () => {
    const options = {
      ...defaultOptions,
      editingId: "v1",
      deleteVisit: vi.fn().mockResolvedValue({ success: false }),
    };
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      await result.current.confirmDelete();
    });

    expect(options.deleteVisit).toHaveBeenCalledWith("v1");
    expect(options.showToast).not.toHaveBeenCalled();
    expect(options.closeDeleteConfirm).toHaveBeenCalled();
  });

  it("handleSubmit でサウナ名未入力時にバリデーションエラーのトーストが表示され登録がキャンセルされること", async () => {
    const { result } = renderHook(() => useVisitCrud(defaultOptions));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(defaultOptions.showToast).toHaveBeenCalledWith("サウナ名を入力してください。", "error");
    expect(defaultOptions.addVisit).not.toHaveBeenCalled();
  });

  it("handleSubmit の更新では編集中の記録（lockVersion込み）を editVisit へ渡すこと", async () => {
    const editingVisit = { id: "v1", name: "北欧", lat: 35, lng: 139, comment: "", date: "2026-08-02", lockVersion: 3 };
    const options = { ...defaultOptions, editingId: "v1", editingVisit };
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(options.editVisit).toHaveBeenCalledWith(
      editingVisit,
      { lat: 34.95, lng: 138.4 },
      expect.objectContaining({ name: "サウナ北欧" }),
    );
  });

  it("handleSubmit で編集中の記録が一覧から消えていたら保存せず再読み込みを案内すること", async () => {
    const options = { ...defaultOptions, editingId: "v1", editingVisit: null };
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(options.editVisit).not.toHaveBeenCalled();
    expect(options.showToast).toHaveBeenCalledWith(expect.stringContaining("再読み込み"), "error");
  });

  it("handleSubmit で場所未選択時にエラーのトーストが表示されること", async () => {
    const options = { ...defaultOptions, selectedLocation: null };
    mockForm.name = "サウナ北欧";
    const { result } = renderHook(() => useVisitCrud(options));

    await act(async () => {
      const e = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await result.current.handleSubmit(e);
    });

    expect(options.showToast).toHaveBeenCalledWith("サウナの場所が選択されていません。", "error");
    expect(options.addVisit).not.toHaveBeenCalled();
  });

  describe("handleDeleteHistoryEntry", () => {
    const history = [
      { id: "h1", date: "2026-01-01", comment: "初回", rating: 3 },
      { id: "h2", date: "2026-03-01", comment: "2回目", rating: 2, image: "data:image/png;base64,AA" },
      { id: "h3", date: "2026-05-01", comment: "前回", rating: 4 },
    ];
    const visit = { id: "v1", name: "サウナ北欧", lat: 0, lng: 0, history } as SaunaVisit;

    /** syncFormWithSaved の更新関数を、指定したフォームに当てた結果を返す */
    async function deleteEntry(index: number, form: VisitFormState) {
      let current = form;
      const syncFormWithSaved = vi.fn((update: React.SetStateAction<VisitFormState>) => {
        current = typeof update === "function" ? update(current) : update;
      });
      const options = {
        ...defaultOptions,
        editingId: "v1",
        editingVisit: visit,
        historyEntries: history,
        syncFormWithSaved,
        removeHistoryEntry: vi.fn().mockResolvedValue({ success: true }),
      };
      const { result } = renderHook(() => useVisitCrud(options));
      await act(() => result.current.handleDeleteHistoryEntry(index));
      return { form: current, options };
    }

    it("修正中に最新の履歴を消すと、フォームを残った最新の履歴へ揃えること", async () => {
      const form = { ...getDefaultForm("2026-05-01"), name: "サウナ北欧", comment: "前回", rating: 4 };
      const { form: next, options } = await deleteEntry(2, form);

      expect(options.removeHistoryEntry).toHaveBeenCalledWith(visit, 2);
      expect(next).toMatchObject({
        date: "2026-03-01",
        comment: "2回目",
        rating: 2,
        image: "data:image/png;base64,AA",
      });
    });

    it("最新以外の履歴を消しても、修正中の入力を書き換えないこと", async () => {
      const form = { ...getDefaultForm("2026-05-01"), name: "サウナ北欧", comment: "書きかけ", rating: 5 };
      const { form: next } = await deleteEntry(0, form);

      expect(next).toBe(form);
    });

    it("新しい訪問を追加する入力中に履歴を消しても、入力を前回の訪問で上書きしないこと", async () => {
      const form = {
        ...getDefaultForm("2026-10-14"),
        name: "サウナ北欧",
        comment: "今日の感想",
        rating: 5,
        appendHistory: true,
      };
      const { form: next } = await deleteEntry(2, form);

      expect(next).toEqual(form);
    });

    it("削除に失敗したらフォームを変えないこと", async () => {
      const form = { ...getDefaultForm("2026-05-01"), name: "サウナ北欧", comment: "前回" };
      const syncFormWithSaved = vi.fn();
      const options = {
        ...defaultOptions,
        editingId: "v1",
        editingVisit: visit,
        historyEntries: history,
        formRef: { current: form },
        syncFormWithSaved,
        removeHistoryEntry: vi.fn().mockResolvedValue({ success: false }),
      };
      const { result } = renderHook(() => useVisitCrud(options));
      await act(() => result.current.handleDeleteHistoryEntry(2));

      expect(syncFormWithSaved).not.toHaveBeenCalled();
    });
  });
});
