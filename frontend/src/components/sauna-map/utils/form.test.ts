import { describe, it, expect } from "vitest";
import {
  canAutoFillArea,
  fillAreaFromLocation,
  fillFormFromPlace,
  getDefaultForm,
  getSubmitBlockedReason,
  getSubmitFixTarget,
  isFormChanged,
  toFormState,
  toRevisitFormState,
  validateVisitForm,
  toNormalizedTags,
  withAppendHistory,
} from "./form";
import { getTodayDate } from "./date";
import { buildHistoryUpdate } from "./visitHistory";
import { SaunaVisit, VisitFormState } from "../types";

describe("getDefaultForm", () => {
  it("returns the default form state with an empty date when no date is provided", () => {
    const form = getDefaultForm();
    expect(form).toEqual({
      name: "",
      comment: "",
      image: "",
      date: "",
      rating: 0,
      tagsText: "",
      status: "visited",
      area: "",
      appendHistory: false,
    });
  });

  it("returns the default form state with the provided date", () => {
    const date = "2024-03-15";
    const form = getDefaultForm(date);
    expect(form).toEqual({
      name: "",
      comment: "",
      image: "",
      date: "2024-03-15",
      rating: 0,
      tagsText: "",
      status: "visited",
      area: "",
      appendHistory: false,
    });
  });
});

describe("buildHistoryUpdate", () => {
  const twoVisits = {
    id: "1",
    name: "Test Sauna",
    lat: 0,
    lng: 0,
    date: "2023-03-01",
    comment: "3月",
    rating: 4,
    history: [
      { date: "2023-01-01", comment: "1月", rating: 3 },
      { date: "2023-03-01", comment: "3月", rating: 4 },
    ],
  } as SaunaVisit;

  it("過去の日付の訪問を追加しても、最新の訪問は日付の最も新しい履歴のままにする（apiモードと同じ）", () => {
    const result = buildHistoryUpdate(twoVisits, {
      date: "2023-02-01",
      comment: "2月",
      rating: 5,
      appendHistory: true,
    });

    expect(result.history!.map((entry) => entry.date)).toEqual(["2023-01-01", "2023-02-01", "2023-03-01"]);
    expect(result.date).toBe("2023-03-01");
    expect(result.comment).toBe("3月");
    expect(result.visitCount).toBe(3);
  });

  it("修正で最新の訪問の日付を前へずらすと、履歴の並びも日付順に入れ替える", () => {
    const result = buildHistoryUpdate(twoVisits, {
      date: "2022-12-01",
      comment: "3月→12月",
      rating: 4,
      appendHistory: false,
    });

    expect(result.history!.map((entry) => entry.date)).toEqual(["2022-12-01", "2023-01-01"]);
    expect(result.date).toBe("2023-01-01");
    expect(result.comment).toBe("1月");
  });

  it("should append a new history entry when appendHistory is true", () => {
    const visit = {
      id: "1",
      name: "Test Sauna",
      lat: 0,
      lng: 0,
      date: "2023-01-01",
      comment: "First visit",
      rating: 3,
      history: [
        { date: "2023-01-01", comment: "First visit", rating: 3 },
      ],
    } as SaunaVisit;

    const form = {
      date: "2023-02-01",
      comment: "Second visit",
      rating: 4,
      image: "new.jpg",
      appendHistory: true,
    } as VisitFormState;

    const result = buildHistoryUpdate(visit, form);

    expect(result.history).toHaveLength(2);
    expect(result.history![1]).toEqual({
      date: "2023-02-01",
      comment: "Second visit",
      rating: 4,
      image: "new.jpg",
    });
    expect(result.comment).toBe("Second visit");
    expect(result.date).toBe("2023-02-01");
    expect(result.rating).toBe(4);
    expect(result.image).toBe("new.jpg");
    expect(result.visitCount).toBe(2);
  });

  it("should update the latest history entry when appendHistory is false", () => {
    const visit = {
      id: "1",
      name: "Test Sauna",
      lat: 0,
      lng: 0,
      date: "2023-01-01",
      comment: "First visit",
      rating: 3,
      history: [
        { date: "2023-01-01", comment: "First visit", rating: 3 },
        { date: "2023-02-01", comment: "Second visit", rating: 4 },
      ],
    } as SaunaVisit;

    const form = {
      date: "2023-02-05",
      comment: "Second visit updated",
      rating: 5,
      image: "updated.jpg",
      appendHistory: false,
    } as VisitFormState;

    const result = buildHistoryUpdate(visit, form);

    expect(result.history).toHaveLength(2);
    expect(result.history![0]).toEqual({ date: "2023-01-01", comment: "First visit", rating: 3 });
    expect(result.history![1]).toEqual({
      date: "2023-02-05",
      comment: "Second visit updated",
      rating: 5,
      image: "updated.jpg",
    });
    expect(result.comment).toBe("Second visit updated");
    expect(result.date).toBe("2023-02-05");
    expect(result.rating).toBe(5);
    expect(result.visitCount).toBe(2);
  });

  it("should use fallback values for date and rating when form values are falsy", () => {
    const visit = {
      id: "1",
      name: "Test Sauna",
      lat: 0,
      lng: 0,
      date: "2023-01-01",
      comment: "First visit",
      history: [],
    } as SaunaVisit;

    const form = {
      date: "", // Falsy date
      comment: "Fallback test",
      rating: 0, // Falsy rating
      image: undefined,
      appendHistory: true,
    } as unknown as VisitFormState;

    const result = buildHistoryUpdate(visit, form);

    expect(result.history).toHaveLength(2);
    expect(result.history![1].date).toBe(getTodayDate());
    expect(result.history![1].rating).toBe(0);
    expect(result.history![1].comment).toBe("Fallback test");
  });

  it("should calculate visitCount correctly when it is missing or large", () => {
    const visit = {
      id: "1",
      name: "Test Sauna",
      lat: 0,
      lng: 0,
      date: "2023-01-01",
      comment: "First visit",
      visitCount: 5, // Larger than history
      history: [{ date: "2023-01-01", comment: "First visit", rating: 3 }],
    } as SaunaVisit;

    const form = {
      date: "2023-02-01",
      comment: "Second visit",
      rating: 4,
      appendHistory: true,
    } as VisitFormState;

    const result = buildHistoryUpdate(visit, form);

    expect(result.visitCount).toBe(5);
  });
});

describe("toFormState", () => {
  it("converts a basic SaunaVisit without history to VisitFormState", () => {
    const visit: SaunaVisit = {
      id: "1",
      name: "Test Sauna",
      lat: 35.0,
      lng: 135.0,
      date: "2023-10-01",
      comment: "Nice place",
      rating: 4,
      image: "test.jpg",
      tags: ["relaxing", "hot"],
      status: "wishlist",
      area: "Tokyo",
    };

    const formState = toFormState(visit);

    expect(formState).toEqual({
      name: "Test Sauna",
      comment: "Nice place",
      image: "test.jpg",
      date: "2023-10-01",
      rating: 4,
      tagsText: "relaxing, hot",
      status: "wishlist",
      area: "Tokyo",
      appendHistory: false,
    });
  });

  it("uses the latest history entry when a history array is present", () => {
    const visit: SaunaVisit = {
      id: "1",
      name: "History Sauna",
      lat: 35.0,
      lng: 135.0,
      date: "2022-01-01", // Old date
      comment: "Old comment", // Old comment
      history: [
        {
          date: "2023-01-01",
          comment: "First visit",
          rating: 3,
          image: "old.jpg",
        },
        {
          date: "2023-11-01",
          comment: "Latest visit",
          rating: 5,
          image: "new.jpg",
        },
      ],
      tags: ["sauna"],
      status: "visited",
      area: "Osaka",
    };

    const formState = toFormState(visit);

    expect(formState).toEqual({
      name: "History Sauna",
      comment: "Latest visit",
      image: "new.jpg",
      date: "2023-11-01",
      rating: 5,
      tagsText: "sauna",
      status: "visited",
      area: "Osaka",
      appendHistory: false,
    });
  });

  it("handles missing optional fields by providing default values", () => {
    const visit: SaunaVisit = {
      id: "1",
      name: "Minimal Sauna",
      lat: 35.0,
      lng: 135.0,
      date: "2023-10-01",
      comment: "",
    };

    const formState = toFormState(visit);

    expect(formState).toEqual({
      name: "Minimal Sauna",
      comment: "",
      image: "",
      date: "2023-10-01",
      rating: 0,
      tagsText: "",
      status: "visited",
      area: "",
      appendHistory: false,
    });
  });

  it("transforms tags array into a comma-separated string", () => {
    const visit: SaunaVisit = {
      id: "1",
      name: "Tags Sauna",
      lat: 35.0,
      lng: 135.0,
      date: "2023-10-01",
      comment: "",
      tags: ["a", "b", "c"],
    };

    const formState = toFormState(visit);
    expect(formState.tagsText).toBe("a, b, c");
  });
});

describe("validateVisitForm", () => {
  it("validates valid form state successfully", () => {
    const validForm: VisitFormState = {
      name: "サウナしきじ",
      comment: "聖地巡礼",
      image: "",
      date: "2026-07-24",
      rating: 5,
      tagsText: "水風呂, 薬草サウナ",
      status: "visited",
      area: "静岡",
      appendHistory: false,
    };

    const result = validateVisitForm(validForm);
    expect(result.success).toBe(true);
  });

  it("returns error when the date does not exist", () => {
    const invalidForm: VisitFormState = {
      name: "サウナしきじ",
      comment: "",
      image: "",
      date: "2026-02-30",
      rating: 4,
      tagsText: "",
      status: "visited",
      area: "",
      appendHistory: false,
    };

    const result = validateVisitForm(invalidForm);
    expect(result).toEqual({ success: false, errors: ["日付の形式が正しくありません。"] });
  });

  it("returns error when sauna name is empty", () => {
    const invalidForm: VisitFormState = {
      name: "   ",
      comment: "",
      image: "",
      date: "2026-07-24",
      rating: 4,
      tagsText: "",
      status: "visited",
      area: "",
      appendHistory: false,
    };

    const result = validateVisitForm(invalidForm);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toContain("サウナ名を入力してください。");
    }
  });

  it("returns error when date format is invalid", () => {
    const invalidForm: VisitFormState = {
      name: "ウェルビー栄",
      comment: "",
      image: "",
      date: "2026/07/24", // Invalid format
      rating: 5,
      tagsText: "",
      status: "visited",
      area: "名古屋",
      appendHistory: false,
    };

    const result = validateVisitForm(invalidForm);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toContain("日付の形式が正しくありません。");
    }
  });

  it("returns error when rating is out of range", () => {
    const invalidForm: VisitFormState = {
      name: "北欧",
      comment: "",
      image: "",
      date: "2026-07-24",
      rating: 6, // Invalid rating
      tagsText: "",
      status: "visited",
      area: "上野",
      appendHistory: false,
    };

    const result = validateVisitForm(invalidForm);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toContain("満足度は5以下で指定してください。");
    }
  });
});

describe("toNormalizedTags", () => {
  it("returns an empty array for an empty string", () => {
    expect(toNormalizedTags("")).toEqual([]);
  });

  it("returns an array with a single tag for a single word", () => {
    expect(toNormalizedTags("sauna")).toEqual(["sauna"]);
  });

  it("trims whitespace around tags", () => {
    expect(toNormalizedTags("  hot  , relaxing ")).toEqual(["hot", "relaxing"]);
  });

  it("filters out empty values caused by consecutive or trailing commas", () => {
    expect(toNormalizedTags("a,,b,")).toEqual(["a", "b"]);
  });

  it("returns an empty array for strings with only spaces or commas", () => {
    expect(toNormalizedTags("  , ,  ")).toEqual([]);
  });

  it("全角カンマと読点も区切りとして扱う", () => {
    expect(toNormalizedTags("外気浴、水風呂，ソロ向き")).toEqual(["外気浴", "水風呂", "ソロ向き"]);
  });

  it("重複したタグは最初の 1 つだけ残す", () => {
    expect(toNormalizedTags("外気浴, 水風呂, 外気浴")).toEqual(["外気浴", "水風呂"]);
  });
});

describe("getSubmitBlockedReason", () => {
  const sampleLocation = { lat: 35.6812, lng: 139.7671 };

  it("returns reason when location is not selected", () => {
    expect(getSubmitBlockedReason(null, "サウナしきじ", false)).toBe(
      "場所が未選択です（地図をクリック、または下の検索で選択）",
    );
    expect(getSubmitBlockedReason(undefined, "サウナしきじ", false)).toBe(
      "場所が未選択です（地図をクリック、または下の検索で選択）",
    );
  });

  it("returns reason when name is empty or undefined", () => {
    expect(getSubmitBlockedReason(sampleLocation, "", false)).toBe(
      "サウナ名を入力してください",
    );
    expect(getSubmitBlockedReason(sampleLocation, "   ", false)).toBe(
      "サウナ名を入力してください",
    );
    expect(getSubmitBlockedReason(sampleLocation, undefined, false)).toBe(
      "サウナ名を入力してください",
    );
  });

  it("returns reason when image is uploading", () => {
    expect(getSubmitBlockedReason(sampleLocation, "サウナしきじ", true)).toBe(
      "画像の処理が終わるまでお待ちください",
    );
  });

  it("returns null when form is ready to submit", () => {
    expect(getSubmitBlockedReason(sampleLocation, "サウナしきじ", false)).toBeNull();
  });
});

describe("toNormalizedTags", () => {
  it("should split a comma-separated string into an array of tags", () => {
    expect(toNormalizedTags("sauna, relax, water")).toEqual(["sauna", "relax", "water"]);
  });

  it("should trim extra spaces around tags", () => {
    expect(toNormalizedTags("  hot  , cold bath ,  steam  ")).toEqual(["hot", "cold bath", "steam"]);
  });

  it("should return an empty array for an empty string", () => {
    expect(toNormalizedTags("")).toEqual([]);
  });

  it("should handle consecutive commas and trailing/leading commas by filtering empty tags", () => {
    expect(toNormalizedTags(",sauna,,relax,")).toEqual(["sauna", "relax"]);
  });

  it("should return an empty array for a string with only spaces and commas", () => {
    expect(toNormalizedTags("  , ,  , ")).toEqual([]);
  });

  it("should handle a single tag without commas", () => {
    expect(toNormalizedTags("sauna")).toEqual(["sauna"]);
  });
});

describe("fillFormFromPlace", () => {
  const place = { name: "サウナ東京", addressText: "東京都 港区", lat: 35.6, lng: 139.7 };

  it("空のサウナ名・エリアを検索結果で補う", () => {
    const filled = fillFormFromPlace(getDefaultForm(), place);
    expect(filled.name).toBe("サウナ東京");
    expect(filled.area).toBe("東京都 港区");
  });

  it("入力済みの値は上書きしない", () => {
    const filled = fillFormFromPlace({ ...getDefaultForm(), name: "自分で付けた名前", area: "港区" }, place);
    expect(filled.name).toBe("自分で付けた名前");
    expect(filled.area).toBe("港区");
  });

  it("前の場所から自動で補ったエリアは、選び直した場所のものに置き換える", () => {
    const osaka = { name: "サウナ大阪", addressText: "大阪府 大阪市", lat: 34.7, lng: 135.5 };
    const filled = fillFormFromPlace(fillFormFromPlace(getDefaultForm(), place), osaka);
    expect(filled.area).toBe("大阪府 大阪市");
  });
});

describe("canAutoFillArea / fillAreaFromLocation", () => {
  const tokyo = { lat: 35.6, lng: 139.7 };
  const osaka = { lat: 34.7, lng: 135.5 };

  it("エリアが空なら補い、場所が未選択なら補わないこと", () => {
    expect(canAutoFillArea(getDefaultForm(), tokyo)).toBe(true);
    expect(canAutoFillArea(getDefaultForm(), null)).toBe(false);
  });

  it("自動で補ったエリアは、別の場所へ選び直したときだけ補い直すこと", () => {
    const filled = fillAreaFromLocation(getDefaultForm(), "東京都港区", tokyo);
    expect(canAutoFillArea(filled, tokyo)).toBe(false);
    expect(canAutoFillArea(filled, osaka)).toBe(true);
    expect(fillAreaFromLocation(filled, "大阪府大阪市", osaka).area).toBe("大阪府大阪市");
  });

  it("利用者が書き換えたエリアは場所を選び直しても残すこと", () => {
    const edited = { ...fillAreaFromLocation(getDefaultForm(), "東京都港区", tokyo), area: "六本木" };
    expect(canAutoFillArea(edited, osaka)).toBe(false);
    expect(fillAreaFromLocation(edited, "大阪府大阪市", osaka).area).toBe("六本木");
  });
});

describe("toRevisitFormState", () => {
  const visited: SaunaVisit = {
    id: "v1",
    name: "かるまる",
    lat: 35.7,
    lng: 139.7,
    comment: "前回の感想",
    image: "data:image/png;base64,AAA",
    date: "2026-01-01",
    rating: 4,
    tags: ["水風呂", "外気浴"],
    status: "visited",
    area: "東京都豊島区",
    history: [{ date: "2026-01-01", comment: "前回の感想", rating: 4, image: "data:image/png;base64,AAA" }],
  };

  it("行った記録は今日の訪問を新しく追加する状態で開くこと", () => {
    const form = toRevisitFormState(visited);
    expect(form).toEqual({
      name: "かるまる",
      comment: "",
      image: "",
      date: getTodayDate(),
      rating: 0,
      tagsText: "水風呂, 外気浴",
      status: "visited",
      area: "東京都豊島区",
      appendHistory: true,
    });
  });

  it("行きたい記録は行ったへ切り替え、履歴を追加せず書き換えること（訪問回数を 1 から始める）", () => {
    const form = toRevisitFormState({ ...visited, status: "wishlist", rating: undefined });
    expect(form.status).toBe("visited");
    expect(form.appendHistory).toBe(false);
    expect(form.date).toBe(getTodayDate());

    const update = buildHistoryUpdate({ ...visited, status: "wishlist" }, form);
    expect(update.history).toHaveLength(1);
    expect(update.visitCount).toBe(1);
  });
});

describe("getSubmitFixTarget", () => {
  it("場所が無ければ場所、サウナ名が空白だけならサウナ名、そろっていれば null を返すこと", () => {
    expect(getSubmitFixTarget(null, "かるまる")).toBe("location");
    expect(getSubmitFixTarget({ lat: 1, lng: 2 }, "   ")).toBe("name");
    expect(getSubmitFixTarget({ lat: 1, lng: 2 }, "かるまる")).toBeNull();
  });
});

describe("withAppendHistory", () => {
  const previousImage = "/api/v1/images/abc";
  const editingForm: VisitFormState = {
    ...getDefaultForm("2026-10-01"),
    name: "テストサウナ",
    image: previousImage,
    appendHistory: false,
  };

  it("追加へ切り替えると前回の写真を外す（新しい訪問へ前回の写真を引き継がない）", () => {
    const result = withAppendHistory(editingForm, true, previousImage);

    expect(result.appendHistory).toBe(true);
    expect(result.image).toBe("");
  });

  it("追加へ切り替えても、選び直した写真は残す", () => {
    const result = withAppendHistory({ ...editingForm, image: "data:image/png;base64,AAA" }, true, previousImage);

    expect(result.image).toBe("data:image/png;base64,AAA");
  });

  it("修正へ戻すと、空の写真を前回の写真へ戻す（修正の保存で既存の写真を消さない）", () => {
    const appended = withAppendHistory(editingForm, true, previousImage);

    const result = withAppendHistory(appended, false, previousImage);

    expect(result.appendHistory).toBe(false);
    expect(result.image).toBe(previousImage);
  });

  it("修正へ戻しても、選び直した写真は残す", () => {
    const result = withAppendHistory(
      { ...editingForm, image: "data:image/png;base64,BBB", appendHistory: true },
      false,
      previousImage,
    );

    expect(result.image).toBe("data:image/png;base64,BBB");
  });

  it("前回の写真が無い記録では写真を空のままにする", () => {
    expect(withAppendHistory({ ...editingForm, image: "" }, true, undefined).image).toBe("");
    expect(withAppendHistory({ ...editingForm, image: "" }, false, undefined).image).toBe("");
  });
});

describe("isFormChanged", () => {
  const initial: VisitFormState = { ...getDefaultForm("2026-01-01"), name: "サウナ", tagsText: "外気浴, 水風呂" };

  it("開いたときの内容のままなら変更なしとする", () => {
    expect(isFormChanged({ ...initial }, initial)).toBe(false);
  });

  it.each<Partial<VisitFormState>>([
    { name: "別のサウナ" },
    { comment: "よかった" },
    { image: "data:image/png;base64,AA" },
    { date: "2026-01-02" },
    { rating: 3 },
    { status: "wishlist" },
    { appendHistory: true },
    { tagsText: "外気浴" },
    { area: "東京都台東区" },
  ])("%o を変えたら変更ありとする", (change) => {
    expect(isFormChanged({ ...initial, ...change }, initial)).toBe(true);
  });

  it("場所から自動で補ったエリアと、タグの区切り方の違いは数えない", () => {
    const filled = fillAreaFromLocation(initial, "東京都台東区", { lat: 35, lng: 139 });
    expect(isFormChanged(filled, initial)).toBe(false);
    expect(isFormChanged({ ...filled, area: "東京都台東区上野" }, initial)).toBe(true);
    expect(isFormChanged({ ...initial, tagsText: "外気浴,水風呂" }, initial)).toBe(false);
  });
});
