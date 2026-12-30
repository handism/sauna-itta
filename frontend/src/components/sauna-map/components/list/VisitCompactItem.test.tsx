import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { VisitCompactItem } from "./VisitCompactItem";
import { SaunaVisit } from "../../types";

const mockVisit: SaunaVisit = {
  id: "sauna-1",
  name: "天空サウナ",
  area: "東京",
  lat: 35.6895,
  lng: 139.6917,
  date: "2026-07-24",
  comment: "最高のととのい",
  rating: 5,
  tags: ["外気浴", "水風呂"],
  image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  status: "visited",
  visitCount: 2,
};

describe("VisitCompactItem Accessibility", () => {
  afterEach(() => {
    cleanup();
  });

  const compactProps = {
    visit: mockVisit,
    isHovered: false,
    onEdit: vi.fn(),
    setFilters: vi.fn(),
    onOpenImage: vi.fn(),
  };

  it("行は見出し内のネイティブボタンで詳細を開き、編集ボタンと入れ子にならないこと", () => {
    const handleSelect = vi.fn();
    const handleEdit = vi.fn();
    render(
      <VisitCompactItem
        {...compactProps}
        onSelectVisit={handleSelect}
        onEdit={handleEdit}
      />
    );

    const openBtn = screen.getByRole("button", { name: /^天空サウナ.*東京.*2回/ });
    expect(openBtn.tagName).toBe("BUTTON");
    // ネイティブ button なので tabindex を付けなくてもフォーカスできる
    expect(openBtn).not.toHaveAttribute("tabindex");
    expect(openBtn.closest("h3")).not.toBeNull();

    const editBtn = screen.getByRole("button", { name: "天空サウナの記録を編集" });
    // ボタンの入れ子は ARIA 上不正なため、必ず兄弟要素であること
    expect(openBtn.contains(editBtn)).toBe(false);

    fireEvent.click(openBtn);
    expect(handleSelect).toHaveBeenCalledWith(mockVisit);

    fireEvent.click(editBtn);
    expect(handleEdit).toHaveBeenCalledWith(mockVisit);
  });
});

describe("VisitCompactItem の操作", () => {
  afterEach(() => {
    cleanup();
  });

  const compactProps = {
    visit: mockVisit,
    isHovered: false,
    onEdit: vi.fn(),
    setFilters: vi.fn(),
    onOpenImage: vi.fn(),
  };

  it("行の出入りでホバー状態を伝える", () => {
    const handleHover = vi.fn();
    const { container } = render(
      <VisitCompactItem
        {...compactProps}
        onSelectVisit={vi.fn()}
        onHoverVisit={handleHover}
      />
    );
    const row = container.querySelector(".sauna-compact-item") as HTMLElement;

    fireEvent.mouseEnter(row);
    expect(handleHover).toHaveBeenCalledWith("sauna-1");

    fireEvent.mouseLeave(row);
    expect(handleHover).toHaveBeenLastCalledWith(null);
  });

  it("行きたい記録には行きたいチップを出す", () => {
    render(
      <VisitCompactItem
        {...compactProps}
        visit={{ ...mockVisit, status: "wishlist" }}
        onSelectVisit={vi.fn()}
      />
    );

    expect(screen.getByText("行きたい")).toBeInTheDocument();
  });

  it("エリアがない場合エリア情報を表示しないこと", () => {
    render(
      <VisitCompactItem
        {...compactProps}
        visit={{ ...mockVisit, area: "" }}
      />
    );

    expect(screen.queryByText("東京")).not.toBeInTheDocument();
  });

  it("サムネイル画像がない場合画像要素を描画しないこと", () => {
    const { container } = render(
      <VisitCompactItem
        {...compactProps}
        visit={{ ...mockVisit, image: "" }}
      />
    );

    // .sauna-compact-thumb が描画されていないことを確認
    expect(container.querySelector(".sauna-compact-thumb")).toBeNull();
  });

  it("行に訪問回数と最終訪問日を表示すること", () => {
    const { container } = render(<VisitCompactItem {...compactProps} />);

    const visits = container.querySelector(".sauna-compact-visits");
    expect(visits).toHaveTextContent(/^2回 · 最終 2026\/7\/24$/);
    // モバイルで画面から省くのは「最終」だけで、回数は残す
    expect(visits?.querySelectorAll(".sauna-compact-mobile-hidden")).toHaveLength(1);
  });

  it("1 回だけの記録は、モバイルで回数も画面から省く（読み上げには残す）", () => {
    const { container } = render(
      <VisitCompactItem {...compactProps} visit={{ ...mockVisit, visitCount: 1, history: undefined }} />
    );

    const visits = container.querySelector(".sauna-compact-visits");
    expect(visits).toHaveTextContent(/^1回 · 最終 2026\/7\/24$/);
    expect(visits?.querySelectorAll(".sauna-compact-mobile-hidden")).toHaveLength(2);
  });

  it("行きたい記録は訪問回数・日付を出さず、状態を星と同じ右側の位置に出すこと", () => {
    const { container } = render(
      <VisitCompactItem
        {...compactProps}
        visit={{ ...mockVisit, status: "wishlist" }}
      />
    );

    // 状態は行った記録の星と同じ右側の列に置き、2 行目はエリアだけにする
    const meta = container.querySelector(".sauna-compact-meta");
    expect(meta).toHaveTextContent(/^東京$/);
    expect(container.querySelector(".sauna-compact-side-info")).toHaveTextContent("行きたい");
    expect(container.querySelector(".sauna-compact-visits")).toBeNull();
  });

  it("施設名は 1 行目に単独で置き、エリアは 2 行目に回すこと", () => {
    const { container } = render(<VisitCompactItem {...compactProps} />);

    expect(container.querySelector(".sauna-compact-title")).toHaveTextContent(/^天空サウナ$/);
    expect(container.querySelector(".sauna-compact-meta")).toHaveTextContent("東京2回 · 最終 2026/7/24");
  });

  it("行きたい記録は評価が残っていても星を出さない（行った→行きたいへ切り替えた記録）", () => {
    const { unmount } = render(
      <VisitCompactItem {...compactProps} onSelectVisit={vi.fn()} />
    );
    expect(screen.getByRole("img", { name: "満足度: 5/5" })).toBeInTheDocument();
    unmount();

    render(
      <VisitCompactItem
        {...compactProps}
        visit={{ ...mockVisit, status: "wishlist" }}
        onSelectVisit={vi.fn()}
      />
    );
    expect(screen.queryByRole("img", { name: /満足度/ })).toBeNull();
  });
});
