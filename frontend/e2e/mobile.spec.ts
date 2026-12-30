import { expect, test } from "@playwright/test";

test("モバイルでボトムシートを開閉して追加フォームへ移動できる", async ({ page }) => {
  await page.goto("./");

  const handle = page.getByRole("button", { name: "パネルを開く" });
  await expect(handle).toBeVisible();
  await handle.click();
  await expect(page.getByRole("button", { name: "パネルを最大化する" })).toBeVisible();

  await page.getByRole("button", { name: "サウナ追加" }).click();
  await expect(page.getByText("地図をタップして場所を選択")).toBeVisible();
  await page.getByRole("button", { name: "場所の選択をやめる" }).click();
  await expect(page.getByRole("button", { name: "サウナ追加" })).toBeVisible();
});

test("統計画面の下部ナビから一覧と登録を開ける", async ({ page }) => {
  await page.goto("./stats");
  const nav = page.getByRole("navigation", { name: "モバイルナビゲーション" });

  await nav.getByRole("link", { name: "一覧" }).click();
  await expect(page.getByRole("heading", { name: /サウナ一覧/ })).toBeInViewport();
  await expect(page).not.toHaveURL(/view=/);

  await nav.getByRole("link", { name: "統計" }).click();
  await expect(page.getByRole("heading", { name: "統計ダッシュボード" })).toBeVisible();
  await nav.getByRole("link", { name: "サウナ追加" }).click();
  await expect(page.getByText("地図をタップして場所を選択")).toBeVisible();
});

test("登録の途中で場所を選び直しても入力が残る", async ({ page }) => {
  await page.route("https://nominatim.openstreetmap.org/**", (route) => route.abort());
  await page.goto("./");
  await page.getByRole("button", { name: "サウナ追加" }).click();
  await page.locator(".leaflet-container").click({ position: { x: 40, y: 420 } });
  await page.getByLabel("サウナ名").fill("テストサウナ");

  await page.getByRole("button", { name: "場所を変更" }).click();
  await page.getByRole("button", { name: "場所の変更をやめて入力に戻る" }).click();
  await expect(page.getByLabel("サウナ名")).toHaveValue("テストサウナ");

  await page.getByRole("button", { name: "場所を変更" }).click();
  await page.locator(".leaflet-container").click({ position: { x: 60, y: 460 } });
  await expect(page.getByText("場所を選択しました")).toBeVisible();
  await expect(page.getByLabel("サウナ名")).toHaveValue("テストサウナ");
});
