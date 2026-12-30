import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SaunaMapProvider,
  useSaunaMapState,
  useVisitFiltersContext,
  useVisitsData,
} from "../../context/SaunaMapContext";
import { VisitDetail } from "./VisitDetail";

describe("VisitDetail", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  it("タグを押すと、そのタグで絞り込んだ一覧を見せて詳細を閉じる", () => {
    render(<Probe />, { wrapper: SaunaMapProvider });
    fireEvent.click(screen.getByRole("button", { name: "開く" }));
    fireEvent.click(screen.getByRole("button", { name: /薬草サウナ/ }));
    expect(screen.queryByRole("region", { name: "施設の詳細" })).toBeNull();
    expect(screen.getByRole("status", { name: "状態" }).textContent).toBe("薬草サウナ half");
  });
});

/** 選択中だけ詳細を描画する（SaunaMap と同じ条件） */
function Probe() {
  const { selectedVisit, snapPosition, handleSelectVisit } = useSaunaMapState();
  const { filters } = useVisitFiltersContext();
  const { visits } = useVisitsData();
  return (
    <>
      <button onClick={() => handleSelectVisit(visits.find((v) => v.name === "サウナしきじ")!)}>開く</button>
      <output aria-label="状態">{`${filters.selectedTag} ${snapPosition}`}</output>
      {selectedVisit && <VisitDetail visit={selectedVisit} />}
    </>
  );
}
