import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import type { SaunaVisit, VisitStats } from "../types";

// コンテナが Context の開閉状態と絞り込み結果を View へ渡すかを確かめるため、Context のフックだけ差し替える
const mocks = vi.hoisted(() => ({
  ui: { isShareViewOpen: false, closeShareView: vi.fn() },
  filters: {
    stats: {
      total: 1,
      avgRating: 0,
      firstDate: null,
      lastDate: null,
      visitedCount: 1,
      wishlistCount: 0,
      totalVisits: 1,
      repeatVisitedCount: 0,
      uniqueAreas: 0,
      prefectures: [],
      prefectureCount: 0,
    } as VisitStats,
    filteredVisits: [
      { id: "a", name: "絞り込み後のサウナ", lat: 35, lng: 139, date: "2026-08-02", comment: "", status: "visited" },
    ] as SaunaVisit[],
  },
}));

vi.mock("../context", () => ({
  useSaunaUI: () => mocks.ui,
  useVisitFiltersContext: () => mocks.filters,
}));

import { ShareModal } from "./ShareModal";

describe("ShareModal（コンテナ）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ui.isShareViewOpen = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("シェアビューが閉じているときは描画しない", () => {
    render(<ShareModal />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("開いているときは絞り込み後の記録を出し、閉じる操作を closeShareView へつなぐ", () => {
    mocks.ui.isShareViewOpen = true;
    render(<ShareModal />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("絞り込み後のサウナ")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(mocks.ui.closeShareView).toHaveBeenCalledTimes(1);
  });
});
