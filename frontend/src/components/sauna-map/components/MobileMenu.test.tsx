import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";

// コンテナが Context から集めた値をメニューの操作へ正しくつなぐかを確かめるため、Context のフックだけ差し替える
const mocks = vi.hoisted(() => ({
  ui: {
    isMobileMenuOpen: true,
    mobileMenuRef: { current: null as HTMLDivElement | null },
    toggleMobileMenu: vi.fn(),
    closeMobileMenu: vi.fn(),
    theme: "light" as "light" | "dark",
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
}));

vi.mock("../context", () => ({
  useSaunaUI: () => mocks.ui,
  useVisitsActions: () => mocks.actions,
  useVisitsStatus: () => mocks.status,
}));

import { MobileMenu } from "./MobileMenu";

describe("MobileMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ui.isMobileMenuOpen = true;
    mocks.ui.theme = "light";
    mocks.status.dataSource = "local";
    mocks.status.user = null;
  });

  afterEach(cleanup);

  it("閉じているときはボタンだけを出し、押すと開閉を呼ぶ", () => {
    mocks.ui.isMobileMenuOpen = false;
    render(<MobileMenu />);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "メニュー" }));
    expect(mocks.ui.toggleMobileMenu).toHaveBeenCalledTimes(1);
  });

  it("local モードではテーマ・シェア・データの出し入れを並べ、ログアウトは出さない", () => {
    render(<MobileMenu />);

    const order = Array.from(screen.getByRole("menu").children).map((el) =>
      el.getAttribute("role") === "separator" ? "---" : el.textContent?.trim()
    );
    expect(order).toEqual([
      "ダークモードに切り替え",
      "---",
      "シェア用ビュー",
      "---",
      "エクスポート",
      "インポート",
    ]);
  });

  it("各項目をテーマ・シェア用ビュー・エクスポート・ファイル選択へつなぐ", () => {
    const { container } = render(<MobileMenu />);
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(mocks.actions.importInputRef.current).toBe(fileInput);
    const clickSpy = vi.spyOn(fileInput!, "click");

    fireEvent.click(screen.getByRole("menuitem", { name: "ダークモードに切り替え" }));
    expect(mocks.ui.toggleTheme).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("menuitem", { name: "シェア用ビュー" }));
    expect(mocks.ui.openShareView).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("menuitem", { name: "エクスポート" }));
    expect(mocks.actions.exportVisits).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("menuitem", { name: "インポート" }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(mocks.ui.closeMobileMenu).toHaveBeenCalledTimes(4);

    fireEvent.change(fileInput!, { target: { files: [] } });
    expect(mocks.actions.handleImportData).toHaveBeenCalledTimes(1);
  });

  it("ダークテーマではライトモードへの切り替えを出す", () => {
    mocks.ui.theme = "dark";
    render(<MobileMenu />);
    expect(screen.getByRole("menuitem", { name: "ライトモードに切り替え" })).toBeInTheDocument();
  });

  it("api モードではログイン中のメールアドレスとログアウトを出し、logout を呼ぶ", () => {
    mocks.status.dataSource = "api";
    mocks.status.user = { email: "user@example.com" };
    render(<MobileMenu />);

    const logoutItem = screen.getByRole("menuitem", { name: /ログアウト/ });
    expect(logoutItem).toHaveTextContent("user@example.com");
    fireEvent.click(logoutItem);
    expect(mocks.actions.logout).toHaveBeenCalledTimes(1);
  });

  it("メニューの外側を覆う面は mobileMenuRef の中に置き、押すと閉じる", () => {
    const { container } = render(<MobileMenu />);
    const backdrop = container.querySelector(".list-menu-backdrop");
    // 外に置くと useUIState の pointerdown で先に消え、続く click が下の行へ届く
    expect(mocks.ui.mobileMenuRef.current).toContainElement(backdrop as HTMLElement);
    fireEvent.click(backdrop!);
    expect(mocks.ui.closeMobileMenu).toHaveBeenCalledTimes(1);
  });
});
