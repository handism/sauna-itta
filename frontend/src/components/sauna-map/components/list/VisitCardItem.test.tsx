import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { VisitCardItem } from "./VisitCardItem";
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

describe("Keyboard Accessibility for Card Items", () => {
  afterEach(() => {
    cleanup();
  });

  describe("VisitCardItem Accessibility", () => {
    it("見出し内のネイティブボタンで詳細を開け、カード自体は role=button にしないこと", () => {
      const handleSelect = vi.fn();
      const { container } = render(
        <VisitCardItem
          visit={mockVisit}
          isHovered={false}
          onSelectVisit={handleSelect}
          onEdit={vi.fn()}
          setFilters={vi.fn()}
          onOpenImage={vi.fn()}
        />
      );

      // 対話要素の入れ子を避けるため、カード本体は role="button" を持たない
      expect(container.querySelector(".sauna-card")).not.toHaveAttribute("role");

      const selectBtn = screen.getByRole("button", { name: "天空サウナ" });
      expect(selectBtn.tagName).toBe("BUTTON");
      // ネイティブ button なので tabindex を付けなくてもフォーカスできる
      expect(selectBtn).not.toHaveAttribute("tabindex");
      expect(selectBtn.closest("h3")).not.toBeNull();

      fireEvent.click(selectBtn);
      expect(handleSelect).toHaveBeenCalledWith(mockVisit);
    });

    it("handles image preview button keyboard focus and click", () => {
      const handleOpenImage = vi.fn();
      render(
        <VisitCardItem
          visit={mockVisit}
          isHovered={false}
          onSelectVisit={vi.fn()}
          onEdit={vi.fn()}
          setFilters={vi.fn()}
          onOpenImage={handleOpenImage}
        />
      );

      const imgBtn = screen.getByRole("button", { name: "天空サウナの写真を拡大表示" });
      expect(imgBtn).toBeInTheDocument();

      fireEvent.click(imgBtn);
      expect(handleOpenImage).toHaveBeenCalledWith(mockVisit.image);
    });
  });

  describe("VisitCardItem の操作", () => {
    it("カードのホバーを伝え、クリックで詳細を開く", () => {
      const handleHover = vi.fn();
      const handleSelect = vi.fn();
      const { container } = render(
        <VisitCardItem
          visit={mockVisit}
          isHovered={false}
          onHoverVisit={handleHover}
          onSelectVisit={handleSelect}
          onEdit={vi.fn()}
          setFilters={vi.fn()}
          onOpenImage={vi.fn()}
        />
      );
      const card = container.querySelector(".sauna-card") as HTMLElement;

      fireEvent.mouseEnter(card);
      expect(handleHover).toHaveBeenCalledWith("sauna-1");

      fireEvent.mouseLeave(card);
      expect(handleHover).toHaveBeenLastCalledWith(null);

      fireEvent.click(card);
      expect(handleSelect).toHaveBeenCalledWith(mockVisit);
    });

    it("編集ボタンはカードのクリックを伝播させない", () => {
      const handleSelect = vi.fn();
      const handleEdit = vi.fn();
      render(
        <VisitCardItem
          visit={mockVisit}
          isHovered={false}
          onSelectVisit={handleSelect}
          onEdit={handleEdit}
          setFilters={vi.fn()}
          onOpenImage={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /編集/ }));

      expect(handleEdit).toHaveBeenCalledWith(mockVisit);
      expect(handleSelect).not.toHaveBeenCalled();
    });

    it("タグをクリックするとタグの絞り込みへ反映する（文字の検索にはしない）", () => {
      const setFilters = vi.fn((updater) => updater({ search: "" }));
      render(
        <VisitCardItem
          visit={mockVisit}
          isHovered={false}
          onSelectVisit={vi.fn()}
          onEdit={vi.fn()}
          setFilters={setFilters}
          onOpenImage={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /外気浴/ }));

      expect(setFilters).toHaveBeenCalledOnce();
      expect(setFilters.mock.results[0].value).toEqual({ search: "", selectedTag: "外気浴" });
    });

    it("行きたい記録には行きたいチップを出す", () => {
      render(
        <VisitCardItem
          visit={{ ...mockVisit, status: "wishlist" }}
          isHovered={false}
          onSelectVisit={vi.fn()}
          onEdit={vi.fn()}
          setFilters={vi.fn()}
          onOpenImage={vi.fn()}
        />
      );

      expect(screen.getByText("行きたい")).toBeInTheDocument();
    });
  });
});
