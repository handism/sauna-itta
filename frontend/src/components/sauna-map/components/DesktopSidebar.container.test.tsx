import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";

// コンテナが Context から集めた値を View の操作へ正しくつなぐかを確かめるため、Context のフックだけ差し替える
const mocks = vi.hoisted(() => ({
  ui: {
    isMobileMenuOpen: false,
    mobileMenuRef: { current: null },
    toggleMobileMenu: vi.fn(),
    closeMobileMenu: vi.fn(),
    theme: "light" as const,
    toggleTheme: vi.fn(),
    openShareView: vi.fn(),
  },
  actions: {
    importInputRef: { current: null as HTMLInputElement | null },
    exportVisits: vi.fn(() => Promise.resolve()),
    handleImportData: vi.fn(),
    logout: vi.fn(() => Promise.resolve()),
  },
  status: {
    importing: false,
    exporting: false,
    dataSource: "local" as "local" | "api",
    user: null as { email: string } | null,
  },
  editorState: { isSidebarExpanded: true, isAdding: false },
  editorActions: { toggleSidebar: vi.fn() },
  mapActions: { handleStartNewVisit: vi.fn() },
}));

vi.mock("../context", () => ({
  useSaunaUI: () => mocks.ui,
  useVisitsActions: () => mocks.actions,
  useVisitsStatus: () => mocks.status,
  useSaunaEditorState: () => mocks.editorState,
  useSaunaEditorActions: () => mocks.editorActions,
  useSaunaMapActions: () => mocks.mapActions,
}));

import { DesktopSidebar } from "./DesktopSidebar";

describe("DesktopSidebar（コンテナ）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ui.isMobileMenuOpen = false;
    mocks.status.dataSource = "local";
    mocks.status.user = null;
    mocks.editorState.isSidebarExpanded = true;
  });

  afterEach(() => {
    cleanup();
  });

  it("子要素を描画し、サイドバーの開閉と新規登録を Editor の操作へつなぐ", () => {
    render(
      <DesktopSidebar>
        <p>一覧</p>
      </DesktopSidebar>,
    );

    expect(screen.getByText("一覧")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "パネルを開く・閉じる" }));
    expect(mocks.editorActions.toggleSidebar).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "記録する（新規ピンを立てる）" }));
    expect(mocks.mapActions.handleStartNewVisit).toHaveBeenCalledTimes(1);
  });

  it("詳細を開いている間、下の一覧だけを inert にする", () => {
    render(
      <DesktopSidebar detail={<p>施設の詳細</p>}>
        <p>一覧</p>
      </DesktopSidebar>,
    );

    expect(screen.getByText("一覧").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("施設の詳細").closest("[inert]")).toBeNull();
  });

  it("メニューのエクスポート・インポートを記録の操作とファイル選択へつなぐ", () => {
    mocks.ui.isMobileMenuOpen = true;
    const { container } = render(
      <DesktopSidebar>
        <p>一覧</p>
      </DesktopSidebar>,
    );
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput).not.toBeNull();
    // コンテナは importInputRef を file input へ渡し、インポートではその要素の click を呼ぶ
    expect(mocks.actions.importInputRef.current).toBe(fileInput);
    const clickSpy = vi.spyOn(fileInput!, "click");

    fireEvent.click(screen.getByRole("menuitem", { name: /エクスポート/ }));
    expect(mocks.actions.exportVisits).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("menuitem", { name: /インポート/ }));
    expect(clickSpy).toHaveBeenCalledTimes(1);

    fireEvent.change(fileInput!, { target: { files: [] } });
    expect(mocks.actions.handleImportData).toHaveBeenCalledTimes(1);
  });

  it("local モードではログアウトを出さない", () => {
    mocks.ui.isMobileMenuOpen = true;
    render(
      <DesktopSidebar>
        <p>一覧</p>
      </DesktopSidebar>,
    );

    expect(screen.queryByRole("menuitem", { name: /ログアウト/ })).not.toBeInTheDocument();
  });

  it("api モードではログイン中のメールアドレスとログアウトを出し、logout を呼ぶ", () => {
    mocks.ui.isMobileMenuOpen = true;
    mocks.status.dataSource = "api";
    mocks.status.user = { email: "user@example.com" };
    render(
      <DesktopSidebar>
        <p>一覧</p>
      </DesktopSidebar>,
    );

    expect(screen.getByText("user@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: /ログアウト/ }));
    expect(mocks.actions.logout).toHaveBeenCalledTimes(1);
  });
});
