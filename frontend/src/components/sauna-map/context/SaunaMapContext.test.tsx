import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ReactNode } from "react";
import { getTodayDate } from "../utils/date";
import {
  SaunaMapProvider,
  useSaunaUI,
  useSaunaUIState,
  useSaunaUIActions,
  useSaunaViewport,
  useVisitsData,
  useVisitsStatus,
  useVisitsActions,
  useVisitFiltersContext,
  useVisitFilterActions,
  useSaunaEditorState,
  useSaunaEditorActions,
  useSaunaEditorForm,
  useSaunaMapState,
  useSaunaMapStateValue,
  useSaunaMapActions,
} from "./SaunaMapContext";

// Setup matchMedia and localStorage mocks
beforeEach(() => {
  const store: Record<string, string> = {};
  const mockLocalStorage = {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value.toString();
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      for (const key in store) {
        delete store[key];
      }
    }),
  };

  Object.defineProperty(window, "localStorage", {
    value: mockLocalStorage,
    writable: true,
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <SaunaMapProvider>{children}</SaunaMapProvider>
);

describe("SaunaMap Contexts", () => {
  it("useSaunaUI が UIProvider 内で正常に動作すること", () => {
    const { result } = renderHook(() => useSaunaUI(), { wrapper });

    expect(result.current.theme).toBeDefined();
    expect(result.current.isMobile).toBe(false);
    expect(result.current.isShareViewOpen).toBe(false);

    act(() => {
      result.current.openShareView();
    });

    expect(result.current.isShareViewOpen).toBe(true);
  });

  it("useVisitsData / useVisitsStatus が VisitsCRUDProvider 内で正常に動作すること", () => {
    const { result } = renderHook(
      () => ({ data: useVisitsData(), status: useVisitsStatus() }),
      { wrapper },
    );

    expect(Array.isArray(result.current.data.visits)).toBe(true);
    expect(result.current.status.importing).toBe(false);
    expect(result.current.status.dataSource).toBe("local");
  });

  it("記録が変わっても VisitsStatus / VisitsActions の参照が変わらないこと", async () => {
    const { result } = renderHook(
      () => ({ data: useVisitsData(), status: useVisitsStatus(), actions: useVisitsActions() }),
      { wrapper },
    );
    // 初回のセッション確認（queueMicrotask）で loading が落ち着くのを待つ
    await act(async () => {});

    const statusBefore = result.current.status;
    const actionsBefore = result.current.actions;
    const target = result.current.data.visits[0];

    await act(async () => {
      await result.current.actions.deleteVisit(target.id);
    });

    expect(result.current.data.visits.some((visit) => visit.id === target.id)).toBe(false);
    // 操作関数を visits に依存させると、インポートボタンしか使わない
    // DesktopSidebar まで記録の変化ごとに再レンダリングされる
    expect(result.current.actions).toBe(actionsBefore);
    expect(result.current.status).toBe(statusBefore);
  });

  it("useVisitFiltersContext が VisitFiltersProvider 内で正常に動作すること", () => {
    const { result } = renderHook(() => useVisitFiltersContext(), { wrapper });

    expect(Array.isArray(result.current.filteredVisits)).toBe(true);
    expect(result.current.isFilterActive).toBe(false);
    expect(result.current.activeFilterCount).toBe(0);
  });

  it("フィルター変更で CRUD 側の Context 値が作り直されないこと", () => {
    const { result } = renderHook(
      () => ({
        data: useVisitsData(),
        status: useVisitsStatus(),
        actions: useVisitsActions(),
        filters: useVisitFiltersContext(),
      }),
      { wrapper },
    );

    const { data, status, actions } = result.current;

    act(() => {
      result.current.filters.setFilters((prev) => ({ ...prev, search: "サウナ" }));
    });

    expect(result.current.filters.isFilterActive).toBe(true);
    // CRUD 側は同一参照のままであること（束ねるフックを復活させると壊れる）
    expect(result.current.data).toBe(data);
    expect(result.current.status).toBe(status);
    expect(result.current.actions).toBe(actions);
  });

  it("編集状態の変化で EditorActions の参照が変わらないこと", () => {
    const { result } = renderHook(
      () => ({ state: useSaunaEditorState(), actions: useSaunaEditorActions() }),
      { wrapper },
    );
    const actionsBefore = result.current.actions;

    act(() => {
      result.current.actions.startNewVisit();
    });

    expect(result.current.state.mode).toBe("creating:pick");
    expect(result.current.state.isAdding).toBe(true);
    // 操作関数だけを使う消費側（VisitList / DesktopSidebar 等）はモード変更で再レンダリングされない
    expect(result.current.actions).toBe(actionsBefore);
  });

  it("useSaunaMapState が MapStateProvider 内で正常に動作すること", () => {
    const { result } = renderHook(() => useSaunaMapState(), { wrapper });

    expect(result.current.hoveredId).toBeNull();
    expect(result.current.enableClustering).toBe(true);

    act(() => {
      result.current.setHoveredId("test-id");
    });

    expect(result.current.hoveredId).toBe("test-id");
  });

  it("handleEditVisit が選択状態と編集モードをまとめて開始すること", () => {
    const { result } = renderHook(
      () => ({
        mapState: useSaunaMapState(),
        editor: useSaunaEditorState(),
        crud: useVisitsData(),
      }),
      { wrapper },
    );

    const target = result.current.crud.visits[0];
    expect(target).toBeDefined();

    act(() => {
      result.current.mapState.handleEditVisit(target);
    });

    expect(result.current.mapState.selectedId).toBe(target.id);
    expect(result.current.editor.mode).toBe("editing");
    expect(result.current.editor.editingId).toBe(target.id);

    act(() => {
      result.current.mapState.handleCancelEditing();
    });

    expect(result.current.editor.mode).toBe("list");
    expect(result.current.editor.editingId).toBeNull();
  });

  it("モバイルでは編集の開始でシートを最大化し、終えたら詳細を見せる半分の位置へ戻すこと", () => {
    // isMobile の初期値は innerWidth から決まる（MOBILE_BREAKPOINT = 768）
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });

    try {
      const { result } = renderHook(
        () => ({ mapState: useSaunaMapState(), crud: useVisitsData() }),
        { wrapper },
      );

      const target = result.current.crud.visits[0];

      act(() => {
        result.current.mapState.handleEditVisit(target);
      });
      expect(result.current.mapState.snapPosition).toBe("full");

      /*
       * 保存完了時は VisitForm がこれを呼ぶ。キャンセル (handleCancelEditing) と
       * 同じく、編集していた記録の詳細へ戻ること。
       */
      act(() => {
        result.current.mapState.handleEditingFinished();
      });
      expect(result.current.mapState.snapPosition).toBe("half");
    } finally {
      Object.defineProperty(window, "innerWidth", {
        value: originalWidth,
        configurable: true,
      });
    }
  });

  it.each([
    ["list", 500, "half", "list"],
    ["add", 500, "full", "creating:pick"],
    ["add", 1280, "min", "list"],
  ] as const)("/?view=%s（画面幅 %i）で開いたときの状態が正しく、指定を URL から外すこと", async (view, width, snap, mode) => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    window.history.replaceState(null, "", `/?view=${view}`);

    try {
      const { result } = renderHook(
        () => ({ mapState: useSaunaMapState(), editor: useSaunaEditorState() }),
        { wrapper },
      );
      await act(async () => {});

      expect(result.current.mapState.snapPosition).toBe(snap);
      expect(result.current.editor.mode).toBe(mode);
      expect(window.location.search).toBe("");
    } finally {
      window.history.replaceState(null, "", "/");
      Object.defineProperty(window, "innerWidth", { value: originalWidth, configurable: true });
    }
  });

  describe("モバイルの下部ナビの「追加」", () => {
    const renderEditor = () =>
      renderHook(
        () => ({
          mapState: useSaunaMapState(),
          editor: useSaunaEditorState(),
          actions: useSaunaEditorActions(),
          form: useSaunaEditorForm(),
          visits: useVisitsData().visits,
        }),
        { wrapper },
      );

    it("今日の日付が入った空のフォームで始めること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleSelectMobileTab("add"));

      expect(result.current.editor.mode).toBe("creating:pick");
      expect(result.current.form.form.date).toBe(getTodayDate());
    });

    it("記録の編集中に押しても、その記録の内容を新規登録へ持ち込まないこと", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      expect(result.current.form.form.name).not.toBe("");

      act(() => result.current.mapState.handleSelectMobileTab("add"));
      expect(result.current.editor.editingId).toBeNull();
      expect(result.current.form.form.name).toBe("");
    });

    it("登録の入力中に押すと、入力と場所を残したまま場所の選び直しにすること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleSelectMobileTab("add"));
      act(() => result.current.actions.handleLocationSelect(35, 139));
      act(() => result.current.form.setForm((prev) => ({ ...prev, name: "入力中のサウナ" })));

      act(() => result.current.mapState.handleSelectMobileTab("add"));
      expect(result.current.editor.mode).toBe("creating:pick");
      expect(result.current.editor.selectedLocation).toEqual({ lat: 35, lng: 139 });
      expect(result.current.form.form.name).toBe("入力中のサウナ");
    });
  });

  describe("未保存の入力の破棄の確認", () => {
    const renderEditor = () =>
      renderHook(
        () => ({
          mapState: useSaunaMapState(),
          editor: useSaunaEditorState(),
          actions: useSaunaEditorActions(),
          form: useSaunaEditorForm(),
          ui: useSaunaUI(),
          visits: useVisitsData().visits,
        }),
        { wrapper },
      );
    type Rendered = ReturnType<typeof renderEditor>["result"];
    const type = (result: Rendered) =>
      act(() => result.current.form.setForm((prev) => ({ ...prev, comment: "書きかけ" })));

    it("何も変えていなければ、確認せずに編集を閉じること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      act(() => result.current.mapState.handleCancelEditing());

      expect(result.current.ui.isDiscardConfirmOpen).toBe(false);
      expect(result.current.editor.mode).toBe("list");
    });

    it("新規登録で場所を選んだだけなら確認しないこと", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleStartNewVisit());
      act(() => result.current.actions.handleLocationSelect(35, 139));
      act(() => result.current.mapState.handleCancelEditing());

      expect(result.current.editor.mode).toBe("list");
    });

    it("入力があれば確認し、続けると入力が残り、破棄すると閉じること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      type(result);

      act(() => result.current.mapState.handleCancelEditing());
      expect(result.current.ui.isDiscardConfirmOpen).toBe(true);
      expect(result.current.editor.mode).toBe("editing");

      act(() => result.current.ui.closeDiscardConfirm());
      expect(result.current.form.form.comment).toBe("書きかけ");

      act(() => result.current.mapState.handleCancelEditing());
      act(() => result.current.ui.confirmDiscard());
      expect(result.current.editor.mode).toBe("list");
      expect(result.current.ui.isDiscardConfirmOpen).toBe(false);
    });

    it("編集でピンを動かしただけでも確認すること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      act(() => result.current.actions.handleLocationSelect(35, 139));
      act(() => result.current.mapState.handleCancelEditing());

      expect(result.current.ui.isDiscardConfirmOpen).toBe(true);
    });

    it.each(["map", "list", "add"] as const)("編集中に下部ナビの「%s」で離れるときも確認すること", (tab) => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      type(result);

      act(() => result.current.mapState.handleSelectMobileTab(tab));
      expect(result.current.ui.isDiscardConfirmOpen).toBe(true);
      expect(result.current.editor.mode).toBe("editing");

      act(() => result.current.ui.confirmDiscard());
      expect(result.current.editor.mode).toBe(tab === "add" ? "creating:pick" : "list");
      expect(result.current.form.form.comment).toBe("");
    });

    it("登録の入力中の「追加」は入力が残るので確認しないこと", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleSelectMobileTab("add"));
      act(() => result.current.actions.handleLocationSelect(35, 139));
      type(result);
      act(() => result.current.mapState.handleSelectMobileTab("add"));

      expect(result.current.ui.isDiscardConfirmOpen).toBe(false);
      expect(result.current.form.form.comment).toBe("書きかけ");
    });

    it("確認を開いている間に保存が終わったら、確認を閉じること", () => {
      const { result } = renderEditor();
      act(() => result.current.mapState.handleEditVisit(result.current.visits[0]));
      type(result);
      act(() => result.current.mapState.handleCancelEditing());
      act(() => result.current.mapState.handleEditingFinished());

      expect(result.current.ui.isDiscardConfirmOpen).toBe(false);
    });
  });

  it("分離された UIState と UIActions フックがそれぞれ正常に動作すること", () => {
    const { result } = renderHook(
      () => ({
        state: useSaunaUIState(),
        actions: useSaunaUIActions(),
      }),
      { wrapper },
    );

    expect(result.current.state.isShareViewOpen).toBe(false);

    act(() => {
      result.current.actions.openShareView();
    });

    expect(result.current.state.isShareViewOpen).toBe(true);
  });

  it("モーダル変更で画面幅 Context の参照が変わらないこと", () => {
    const { result } = renderHook(
      () => ({
        viewport: useSaunaViewport(),
        uiState: useSaunaUIState(),
        uiActions: useSaunaUIActions(),
      }),
      { wrapper },
    );

    const viewportBefore = result.current.viewport;

    act(() => {
      result.current.uiActions.openShareView();
    });

    expect(result.current.uiState.isShareViewOpen).toBe(true);
    expect(result.current.viewport).toBe(viewportBefore);
  });

  it("フィルター変更で FilterActions と Editor Context の参照が変わらないこと", () => {
    const { result } = renderHook(
      () => ({
        filters: useVisitFiltersContext(),
        filterActions: useVisitFilterActions(),
        editorState: useSaunaEditorState(),
        editorActions: useSaunaEditorActions(),
      }),
      { wrapper },
    );

    const filterActionsBefore = result.current.filterActions;
    const editorStateBefore = result.current.editorState;
    const editorActionsBefore = result.current.editorActions;

    act(() => {
      result.current.filterActions.setFilters((prev) => ({
        ...prev,
        search: "サウナ",
      }));
    });

    expect(result.current.filters.filters.search).toBe("サウナ");
    expect(result.current.filterActions).toBe(filterActionsBefore);
    expect(result.current.editorState).toBe(editorStateBefore);
    expect(result.current.editorActions).toBe(editorActionsBefore);
  });

  it("分離された EditorState と EditorActions フックがそれぞれ正常に動作すること", () => {
    const { result } = renderHook(
      () => ({
        state: useSaunaEditorState(),
        actions: useSaunaEditorActions(),
      }),
      { wrapper },
    );

    expect(result.current.state.mode).toBe("list");

    act(() => {
      result.current.actions.startNewVisit();
    });

    expect(result.current.state.mode).toBe("creating:pick");
  });

  it("フォーム入力で EditorState / EditorActions の参照が変わらないこと", () => {
    const { result } = renderHook(
      () => ({
        form: useSaunaEditorForm(),
        state: useSaunaEditorState(),
        actions: useSaunaEditorActions(),
      }),
      { wrapper },
    );

    const stateBefore = result.current.state;
    const actionsBefore = result.current.actions;

    act(() => {
      result.current.form.setForm((prev) => ({ ...prev, name: "サウナしきじ" }));
    });

    expect(result.current.form.form.name).toBe("サウナしきじ");
    // フォームを EditorState に戻すと、1 文字入力ごとに
    // SaunaMapContent / DesktopSidebar / VisitList まで再レンダリング対象になる
    expect(result.current.state).toBe(stateBefore);
    expect(result.current.actions).toBe(actionsBefore);
  });

  it("分離された MapStateValue と MapStateActions フックがそれぞれ正常に動作すること", () => {
    const { result } = renderHook(
      () => ({
        state: useSaunaMapStateValue(),
        actions: useSaunaMapActions(),
      }),
      { wrapper },
    );

    expect(result.current.state.hoveredId).toBeNull();

    act(() => {
      result.current.actions.setHoveredId("1");
    });

    expect(result.current.state.hoveredId).toBe("1");
  });

  describe("施設の詳細", () => {
    const setup = async () => {
      const hook = renderHook(
        () => ({
          visits: useVisitsData().visits,
          state: useSaunaMapStateValue(),
          actions: useSaunaMapActions(),
          editor: useSaunaEditorState(),
          editorActions: useSaunaEditorActions(),
        }),
        { wrapper },
      );
      await waitFor(() => expect(hook.result.current.visits.length).toBeGreaterThan(1));
      return hook;
    };

    afterEach(() => window.history.replaceState(null, "", "/"));

    it("選択しても MapStateActions の参照は変わらず、URL に記録の ID が付くこと", async () => {
      const { result } = await setup();
      const actionsBefore = result.current.actions;
      const visit = result.current.visits[0];

      act(() => result.current.actions.handleSelectVisit(visit));

      expect(result.current.state.selectedVisit).toBe(visit);
      expect(result.current.actions).toBe(actionsBefore);
      expect(new URLSearchParams(window.location.search).get("id")).toBe(visit.id);
    });

    it("折りたたんだサイドバーは、記録を選ぶと開くこと", async () => {
      const { result } = await setup();
      act(() => result.current.editorActions.toggleSidebar());
      expect(result.current.editor.isSidebarExpanded).toBe(false);

      act(() => result.current.actions.handleSelectVisit(result.current.visits[0]));
      expect(result.current.editor.isSidebarExpanded).toBe(true);
    });

    it("編集をやめると、その記録の詳細へ戻ること", async () => {
      const { result } = await setup();
      const visit = result.current.visits[0];
      act(() => result.current.actions.handleEditVisit(visit));
      expect(result.current.editor.editingId).toBe(visit.id);

      act(() => result.current.actions.handleCancelEditing());
      expect(result.current.editor.isAdding).toBe(false);
      expect(result.current.state).toMatchObject({ selectedId: visit.id, snapPosition: "half" });
    });

    it("新規登録や下部ナビの操作では詳細を閉じること", async () => {
      const { result } = await setup();
      const visit = result.current.visits[0];
      act(() => result.current.actions.handleSelectVisit(visit));
      act(() => result.current.actions.handleStartNewVisit());
      expect(result.current.editor.isCreating).toBe(true);
      expect(result.current.state).toMatchObject({ selectedId: null, snapPosition: "full" });

      for (const [tab, snap] of [["map", "min"], ["list", "half"]] as const) {
        act(() => result.current.actions.handleSelectVisit(visit));
        act(() => result.current.actions.handleSelectMobileTab(tab));
        expect(result.current.state).toMatchObject({ selectedId: null, snapPosition: snap });
      }
    });
  });
});
