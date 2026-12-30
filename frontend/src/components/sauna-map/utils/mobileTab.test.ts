import { describe, expect, it } from "vitest";
import { getMobileTabHref, readMobileTabParam, removeMobileTabParam } from "./mobileTab";

describe("mobileTab", () => {
  it.each(["list", "add"] as const)("%s のリンク先から同じ状態を読み取れること", (tab) => {
    const { search } = new URL(getMobileTabHref(tab), "https://example.com");
    expect(readMobileTabParam(search)).toBe(tab);
  });

  it("指定が無い・不明な値なら null を返すこと", () => {
    expect(readMobileTabParam("")).toBeNull();
    expect(readMobileTabParam("?view=map")).toBeNull();
    expect(readMobileTabParam("?view=unknown")).toBeNull();
  });

  it("指定だけを取り除き、他の条件は残すこと", () => {
    expect(removeMobileTabParam("https://example.com/sauna-itta/?view=add&tag=絶景#a")).toBe(
      `/sauna-itta/?tag=${encodeURIComponent("絶景")}#a`,
    );
    expect(removeMobileTabParam("https://example.com/sauna-itta/?view=list")).toBe("/sauna-itta/");
  });
});
