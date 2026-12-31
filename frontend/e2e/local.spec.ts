import { expect, test } from "@playwright/test";

test("localモードでテーマと統計画面の導線が動作する", async ({ page }) => {
  await page.goto("./");

  await expect(page.getByRole("heading", { name: "サウナイッタ" })).toBeVisible();
  await page.getByRole("button", { name: /モードに切り替え/ }).click();
  const savedTheme = await page.evaluate(() => localStorage.getItem("sauna-itta_theme"));
  expect(savedTheme === "light" || savedTheme === "dark").toBe(true);

  await page.reload();
  if (savedTheme === "light") {
    await expect(page.locator("html")).toHaveClass(/light-theme/);
  } else {
    await expect(page.locator("html")).not.toHaveClass(/light-theme/);
  }

  await page.getByRole("link", { name: "統計ダッシュボード" }).click();
  await expect(page.getByRole("heading", { name: "統計ダッシュボード" })).toBeVisible();
  await expect(page.getByRole("link", { name: "マップに戻る" })).toBeVisible();
});

test("地点検索は入力だけでは送信せず、明示操作で一度だけ検索する", async ({ page }) => {
  let requestCount = 0;
  await page.route("https://nominatim.openstreetmap.org/search?**", async (route) => {
    requestCount += 1;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        {
          place_id: 1,
          lat: "35.6812",
          lon: "139.7671",
          display_name: "東京駅, 東京都, 日本",
          name: "東京駅",
          address: { state: "東京都", city: "千代田区", road: "丸の内" },
        },
      ]),
    });
  });

  await page.goto("./");
  await page.getByRole("button", { name: "記録する（新規ピンを立てる）" }).click();
  const input = page.getByRole("combobox", { name: "地点検索" });
  await input.fill("東京駅");
  await page.waitForTimeout(500);
  expect(requestCount).toBe(0);

  await page.getByRole("button", { name: "地点を検索" }).click();
  await expect(page.getByRole("option", { name: /東京駅/ })).toBeVisible();
  expect(requestCount).toBe(1);

  // 選んだら検索欄を畳み、次の入力欄へ進む。「検索で変更」で開き直すとそのまま入力できる
  await page.getByRole("option", { name: /東京駅/ }).click();
  await expect(input).toHaveCount(0);
  await expect(page.locator("#visit-name")).toBeFocused();
  await page.getByRole("button", { name: "検索で変更" }).click();
  await expect(input).toBeFocused();
});

test("地図のピンから施設の詳細を開き、また行った記録をつけると訪問が増える", async ({ page }) => {
  await page.goto("./");
  await page.getByPlaceholder(/サウナ名/).fill("サウナしきじ");
  await page.getByRole("button", { name: "サイドバーを折りたたむ" }).click();
  await page.locator(".leaflet-marker-icon[aria-label='サウナしきじ']").click();

  const detail = page.getByRole("region", { name: "施設の詳細" });
  await expect(detail.getByText("1回訪問")).toBeInViewport();

  await detail.getByRole("button", { name: "サウナしきじにまた行った記録をつける" }).click();
  await page.locator("#visit-comment").fill("また来た");
  await page.getByRole("button", { name: "更新する" }).click();

  await expect(detail.getByText("2回訪問")).toBeVisible();
  await expect(detail.getByRole("heading", { name: "以前の訪問（1回）" })).toBeVisible();
});

test("統計画面を最後までスクロールしても、末尾のカードが見えたままになる", async ({ page }) => {
  await page.goto("./stats");
  const lastContent = page.getByRole("list", { name: "地方ごとの制覇数" });
  await expect(lastContent).toBeVisible();

  // body の末尾に着いた後も送り続け、html 側に空のスクロールが残っていないことを確かめる
  await page.mouse.move(640, 360);
  for (let i = 0; i < 20; i += 1) {
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(50);
  }
  expect(await page.evaluate(() => document.body.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(0);
  await expect(lastContent).toBeInViewport();
});

test("編集中に統計へ移ろうとすると確認し、変更が無ければそのまま移る", async ({ page }) => {
  await page.goto("./");
  await page.locator("[data-visit-id] h3 button").first().click();
  const detail = page.getByRole("region", { name: "施設の詳細" });
  await detail.getByRole("button", { name: /編集/ }).click();
  await page.locator("#visit-comment").fill("書きかけ");
  await page.getByRole("link", { name: "統計ダッシュボード" }).click();

  const dialog = page.getByRole("dialog", { name: "入力内容を破棄しますか？" });
  await dialog.getByRole("button", { name: "入力を続ける" }).click();
  await expect(page.locator("#visit-comment")).toHaveValue("書きかけ");

  await page.getByRole("button", { name: "キャンセル" }).click();
  await dialog.getByRole("button", { name: "破棄する" }).click();
  await expect(detail).toBeVisible();

  await detail.getByRole("button", { name: /編集/ }).click();
  await page.getByRole("link", { name: "統計ダッシュボード" }).click();
  await expect(page.getByRole("heading", { name: "統計ダッシュボード" })).toBeVisible();
});
