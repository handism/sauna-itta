import { describe, expect, it } from "vitest";
import { readVisitIdParam, withVisitIdParam } from "./visitUrl";

describe("visitUrl", () => {
  it("URL から記録の ID を読む。無い・空なら null", () => {
    expect(readVisitIdParam("?id=v1")).toBe("v1");
    expect(readVisitIdParam("?id=")).toBeNull();
    expect(readVisitIdParam("?tag=x")).toBeNull();
  });

  it("basePath・ほかのパラメータ・ハッシュを残して ID だけを付け外しする", () => {
    expect(withVisitIdParam("https://example.com/sauna-itta/?tag=x#top", "v 1")).toBe("/sauna-itta/?tag=x&id=v+1#top");
    expect(withVisitIdParam("https://example.com/sauna-itta/?tag=x&id=v1", null)).toBe("/sauna-itta/?tag=x");
    expect(withVisitIdParam("https://example.com/?id=v1", null)).toBe("/");
  });
});
