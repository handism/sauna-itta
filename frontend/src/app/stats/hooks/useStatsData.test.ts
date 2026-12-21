import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { SaunaVisit } from "@/components/sauna-map/types";

const mockVisits: SaunaVisit[] = [
  {
    id: "visited-1",
    name: "サウナしきじ",
    lat: 34.96,
    lng: 138.41,
    date: "2026-03-01",
    comment: "2 回目",
    rating: 5,
    status: "visited",
    history: [
      { date: "2026-01-15", comment: "初訪問", rating: 4 },
      { date: "2026-03-01", comment: "2 回目", rating: 5 },
    ],
  },
  {
    id: "visited-2",
    name: "北欧",
    lat: 35.71,
    lng: 139.77,
    date: "2026-01-15",
    comment: "",
    rating: 3,
    status: "visited",
  },
  {
    id: "wishlist-1",
    name: "ウェルビー栄",
    lat: 35.16,
    lng: 136.9,
    date: "2026-02-01",
    comment: "",
    rating: 0,
    status: "wishlist",
  },
];

import { getVisitRepository } from "@/components/sauna-map/repositories";

vi.mock("@/components/sauna-map/repositories", async (importOriginal) => {
  // RepositoryError など実装側が参照する値はそのまま残し、Repository の生成だけ差し替える
  const actual = await importOriginal<typeof import("@/components/sauna-map/repositories")>();
  return {
    ...actual,
    getVisitRepository: vi.fn(() => ({
      dataSource: "local",
      getSession: vi.fn().mockResolvedValue({ authenticated: true, user: null, csrfToken: null }),
      list: vi.fn().mockResolvedValue(mockVisits),
    })),
  };
});

const { useStatsData } = await import("./useStatsData");

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, "localStorage", {
  value: localStorageMock,
  writable: true,
});

/** useStatsData は setTimeout(0) 経由でマウント後の初期化を行うため、それを進める */
async function renderMounted() {
  const rendered = renderHook(() => useStatsData());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  return rendered;
}

describe("useStatsData", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom 31.1 以降は matchMedia が標準実装され既定が light になるため、
    // 保存値なしの初期テーマを dark 前提に固定する。
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("マウント後に訪問データとテーマを読み込むこと", async () => {
    const { result } = await renderMounted();

    expect(result.current.mounted).toBe(true);
    expect(result.current.visits).toHaveLength(3);
    expect(result.current.theme).toBe("dark");
  });

  it("visitedEntries が履歴を平坦化し、行きたい記録を除外すること", async () => {
    const { result } = await renderMounted();

    // しきじ 2 件 + 北欧 1 件。wishlist の記録は含まれない
    expect(result.current.visitedEntries).toHaveLength(3);
    expect(result.current.visitedEntries.every((e) => e.status === "visited")).toBe(true);
    expect(result.current.visitedEntries.map((e) => e.date)).toEqual([
      "2026-01-15",
      "2026-03-01",
      "2026-01-15",
    ]);
    expect(
      result.current.visitedEntries.some((e) => e.visitId === "wishlist-1"),
    ).toBe(false);
  });

  it("年を選ぶと、その年の訪問だけで集計し直すこと", async () => {
    const multiYear: SaunaVisit[] = [
      ...mockVisits,
      {
        id: "visited-old",
        name: "かるまる",
        lat: 35.73,
        lng: 139.71,
        date: "2025-11-20",
        comment: "",
        rating: 4,
        status: "visited",
      },
    ];
    vi.mocked(getVisitRepository).mockReturnValueOnce({
      dataSource: "local",
      getSession: vi.fn().mockResolvedValue({ authenticated: true, user: null, csrfToken: null }),
      list: vi.fn().mockResolvedValue(multiYear),
    } as unknown as ReturnType<typeof getVisitRepository>);

    const { result } = await renderMounted();

    expect(result.current.years).toEqual(["2026", "2025"]);
    expect(result.current.year).toBeNull();
    expect(result.current.stats.totalVisits).toBe(4);

    act(() => result.current.setYear("2025"));

    expect(result.current.year).toBe("2025");
    expect(result.current.stats.totalVisits).toBe(1);
    expect(result.current.visitedEntries.map((e) => e.visitId)).toEqual(["visited-old"]);
    // 行きたい記録は期間に関係しないため残る
    expect(result.current.stats.wishlistCount).toBe(1);
  });

  it("visitedEntries が同一参照で安定し、再レンダリングで再計算されないこと", async () => {
    const { result, rerender } = await renderMounted();

    const first = result.current.visitedEntries;
    rerender();

    expect(result.current.visitedEntries).toBe(first);
  });

  it("rankedVisits が訪問回数順に並び、行きたい記録を除外すること", async () => {
    const { result } = await renderMounted();

    // しきじは履歴 2 件で 2 回、北欧は 1 回。wishlist は順位付けの対象外
    expect(result.current.rankedVisits.map(({ visit, count }) => [visit.id, count])).toEqual([
      ["visited-1", 2],
      ["visited-2", 1],
    ]);
  });

  it("rankedVisits が同一参照で安定し、再レンダリングで並べ替え直されないこと", async () => {
    const { result, rerender } = await renderMounted();

    const first = result.current.rankedVisits;
    rerender();

    expect(result.current.rankedVisits).toBe(first);
  });

  it("visitDates が訪問済みの日付ごとの件数を返すこと", async () => {
    const { result } = await renderMounted();

    const dates = result.current.visitDates;
    // 同日 (2026-01-15) にしきじ初訪問と北欧の 2 件
    expect(dates.get(new Date("2026/01/15").toDateString())).toBe(2);
    expect(dates.get(new Date("2026/03/01").toDateString())).toBe(1);
    // 行きたい記録の日付は含まれない
    expect(dates.has(new Date("2026/02/01").toDateString())).toBe(false);
  });

  it("toggleTheme がテーマを切り替えて保存すること", async () => {
    const { result } = await renderMounted();

    act(() => {
      result.current.toggleTheme();
    });

    expect(result.current.theme).toBe("light");
    expect(document.documentElement.classList.contains("light-theme")).toBe(true);
  });

  it("初期読み込み時にエラーが発生した場合、loadErrorが設定されること", async () => {
    vi.mocked(getVisitRepository).mockReturnValueOnce({
      dataSource: "local",
      getSession: vi.fn().mockResolvedValue({ authenticated: true, user: null, csrfToken: null }),
      list: vi.fn().mockRejectedValue(new Error("ネットワークエラー")),
    } as unknown as ReturnType<typeof getVisitRepository>);

    const { result } = await renderMounted();

    expect(result.current.mounted).toBe(true);
    expect(result.current.loadError).toBe("ネットワークエラー");
  });

  it("初期読み込み時にError以外のエラーが発生した場合、デフォルトのloadErrorが設定されること", async () => {
    vi.mocked(getVisitRepository).mockReturnValueOnce({
      dataSource: "local",
      getSession: vi.fn().mockResolvedValue({ authenticated: true, user: null, csrfToken: null }),
      list: vi.fn().mockRejectedValue("不明なエラー"), // Not an Error object
    } as unknown as ReturnType<typeof getVisitRepository>);

    const { result } = await renderMounted();

    expect(result.current.mounted).toBe(true);
    expect(result.current.loadError).toBe("記録の読み込みに失敗しました。");
  });
});
