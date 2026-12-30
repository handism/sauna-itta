import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { useSelectedVisitUrl } from "./useSelectedVisitUrl";
import { SaunaVisit } from "../types";

const makeVisit = (id: string): SaunaVisit => ({ id, name: id, lat: 35, lng: 139, comment: "", date: "2026-01-01" });
const visits = [makeVisit("a"), makeVisit("b")];

function useHarness(list: SaunaVisit[]) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onSelect] = useState(() => (visit: SaunaVisit) => setSelectedId(visit.id));
  const [onClose] = useState(() => () => setSelectedId(null));
  useSelectedVisitUrl({ visits: list, selectedId, onSelect, onClose });
  return { selectedId, onSelect, onClose };
}

const setup = async (url: string, initial = visits) => {
  window.history.replaceState(null, "", url);
  const hook = renderHook(({ list }) => useHarness(list), { initialProps: { list: initial } });
  await act(async () => {});
  return hook;
};
const search = () => window.location.search;
const popstate = () => new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));

describe("useSelectedVisitUrl", () => {
  beforeEach(() => {
    vi.spyOn(window.history, "pushState");
    vi.spyOn(window.history, "back");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("URL で指定された記録を、記録が読み込まれてから開く", async () => {
    const { result, rerender } = await setup("/?id=b", []);
    expect(result.current.selectedId).toBeNull();
    expect(search()).toBe("?id=b");

    rerender({ list: visits });
    await act(async () => {});
    expect(result.current.selectedId).toBe("b");

    // 直接開いた詳細は履歴を積んでいないので、閉じても前の画面へ戻らない
    act(() => result.current.onClose());
    expect(window.history.back).not.toHaveBeenCalled();
    expect(search()).toBe("");
  });

  it("存在しない記録の指定は URL から外す", async () => {
    const { result } = await setup("/?id=missing&tag=x");
    expect(result.current.selectedId).toBeNull();
    expect(search()).toBe("?tag=x");
  });

  it("開くと履歴を 1 つ積み、切り替えでは積まず、閉じると戻す", async () => {
    const { result } = await setup("/?tag=x");
    act(() => result.current.onSelect(visits[0]));
    act(() => result.current.onSelect(visits[1]));
    expect(search()).toBe("?tag=x&id=b");
    expect(window.history.pushState).toHaveBeenCalledTimes(1);

    const popped = popstate();
    act(() => result.current.onClose());
    await act(async () => void (await popped));
    expect(search()).toBe("?tag=x");
    expect(result.current.selectedId).toBeNull();
  });

  it("ブラウザの「戻る」で閉じ、「進む」で開き直す", async () => {
    const { result } = await setup("/");
    act(() => result.current.onSelect(visits[0]));

    let popped = popstate();
    window.history.back();
    await act(async () => void (await popped));
    expect(result.current.selectedId).toBeNull();

    popped = popstate();
    window.history.forward();
    await act(async () => void (await popped));
    expect(result.current.selectedId).toBe("a");
  });
});
