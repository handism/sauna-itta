import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { VisitDetailView, type VisitDetailViewProps } from "./VisitDetail";
import type { SaunaVisit } from "../../types";

const PNG = "data:image/png;base64,iVBORw0KGgo=";

const visit: SaunaVisit = {
  id: "s1",
  name: "天空サウナ",
  area: "東京都渋谷区",
  lat: 35.68,
  lng: 139.69,
  date: "2026-07-24",
  comment: "3回目の感想",
  rating: 5,
  image: PNG,
  tags: ["外気浴"],
  status: "visited",
  history: [
    { id: "h1", date: "2026-01-02", comment: "1回目の感想", rating: 3, image: PNG },
    { id: "h2", date: "2026-04-05", comment: "2回目の感想", rating: 0 },
    { id: "h3", date: "2026-07-24", comment: "3回目の感想", rating: 5, image: PNG },
  ],
};

function setup(overrides: Partial<VisitDetailViewProps> = {}) {
  const props: VisitDetailViewProps = {
    visit,
    isMobile: false,
    onClose: vi.fn(),
    onEdit: vi.fn(),
    onSelectTag: vi.fn(),
    ...overrides,
  };
  render(<VisitDetailView {...props} />);
  return props;
}

describe("VisitDetailView", () => {
  afterEach(cleanup);

  it("施設の情報と最新の訪問を出し、見出しへフォーカスを移す", () => {
    setup();

    const heading = screen.getByRole("heading", { name: "天空サウナ" });
    expect(heading).toHaveFocus();
    expect(screen.getByText("東京都渋谷区")).toBeInTheDocument();
    expect(screen.getByText("3回訪問")).toBeInTheDocument();
    expect(screen.getByText("初回")).toHaveTextContent("初回 2026/1/2");
    expect(screen.getByText("最終")).toHaveTextContent("最終 2026/7/24");
    expect(screen.getByRole("heading", { name: /最新の訪問 2026\/7\/24/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ここへ行く/ })).toHaveAttribute("target", "_blank");
  });

  it("以前の訪問を新しい順に並べ、最新の訪問は重ねて出さない", () => {
    setup();

    expect(screen.getByRole("heading", { name: "以前の訪問（2回）" })).toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("time")?.textContent)).toEqual(["2026/4/5", "2026/1/2"]);
    expect(within(items[0]).getByText("未評価")).toBeInTheDocument();
    expect(screen.getAllByText("3回目の感想")).toHaveLength(1);
  });

  it("1回だけの施設では、日付と回数を繰り返さない", () => {
    setup({ visit: { ...visit, history: undefined } });

    expect(screen.getByText("1回訪問")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /行った日 2026\/7\/24/ })).toBeInTheDocument();
    expect(screen.queryByText("最終")).toBeNull();
    expect(screen.queryByRole("heading", { name: /以前の訪問/ })).toBeNull();
  });

  it("履歴より訪問回数が多い古い記録では、初回を出さず、残っていない回数を伝える", () => {
    setup({ visit: { ...visit, visitCount: 5 } });

    expect(screen.getByText("5回訪問")).toBeInTheDocument();
    expect(screen.queryByText("初回")).toBeNull();
    expect(screen.getByRole("heading", { name: "以前の訪問（4回）" })).toBeInTheDocument();
    expect(screen.getByText("2回分は、日付と感想の記録がありません。")).toBeInTheDocument();
  });

  it("行きたい施設では日付・満足度・履歴を出さず、主な操作を「行った！」にする", () => {
    const { onEdit, visit: wishlist } = setup({
      visit: { ...visit, status: "wishlist", tags: ["行きたい", "外気浴"], comment: "いつか行く" },
    });

    expect(screen.getByRole("heading", { name: /天空サウナ.*行きたい/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "メモ" })).toBeInTheDocument();
    expect(screen.queryByText(/回訪問/)).toBeNull();
    expect(screen.queryByRole("img", { name: /満足度/ })).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button", { name: "行きたい" })).toBeNull();

    const button = screen.getByRole("button", { name: "天空サウナに行った記録をつける" });
    expect(button).toHaveTextContent("行った！");
    fireEvent.click(button);
    expect(onEdit).toHaveBeenCalledWith(wishlist, { revisit: true });
  });

  it("編集・また行った・タグ・戻るを、それぞれの操作へつなぐ", () => {
    const { onEdit, onSelectTag, onClose } = setup();

    fireEvent.click(screen.getByRole("button", { name: "天空サウナの記録を編集" }));
    expect(onEdit).toHaveBeenLastCalledWith(visit);
    fireEvent.click(screen.getByRole("button", { name: "天空サウナにまた行った記録をつける" }));
    expect(onEdit).toHaveBeenLastCalledWith(visit, { revisit: true });
    fireEvent.click(screen.getByRole("button", { name: "外気浴" }));
    expect(onSelectTag).toHaveBeenCalledWith("外気浴");
    fireEvent.click(screen.getByRole("button", { name: "一覧へ戻る" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("モバイルでは「詳細を閉じる」にする（地図から開くこともあるため）", () => {
    const { onClose } = setup({ isMobile: true });
    expect(screen.queryByRole("button", { name: "一覧へ戻る" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "詳細を閉じる" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("最新と以前の写真を、パネルの外（body 直下）へ拡大表示する。危険な URL は出さない", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "天空サウナの写真（2026年1月2日（金））を拡大表示" }));
    expect(screen.getByRole("dialog", { name: "写真拡大表示" }).parentElement?.parentElement).toBe(document.body);
    cleanup();

    setup({ visit: { ...visit, image: "javascript:alert(1)", history: undefined } });
    expect(screen.queryByRole("button", { name: /写真を拡大表示/ })).toBeNull();
  });
});
