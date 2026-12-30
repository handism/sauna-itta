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

test("一覧から施設の詳細を開き、「戻る」で元の一覧へ戻れる", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "一覧", exact: true }).click();
  // 下へ読み進めた位置の行を開き、戻ったときに同じ行が見えることを確かめる
  const row = page.locator("[data-visit-id] h3 button").nth(12);
  await row.scrollIntoViewIfNeeded();
  const name = (await row.locator(".sauna-compact-title").textContent()) ?? "";
  await row.click();

  const detail = page.getByRole("region", { name: "施設の詳細" });
  await expect(detail.getByRole("heading", { level: 2, name })).toBeVisible();
  // 下の一覧の固定した検索欄が、詳細の上に重ならない
  const covered = await detail.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
    return steps.every((y) => el.contains(document.elementFromPoint(left + width / 2, top + height * y)));
  });
  expect(covered).toBe(true);
  // 半分の位置でも、下端の主な操作がシートの見えている範囲に収まる
  await expect(detail.getByRole("button", { name: /行った記録をつける$/ })).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL(/[?&]id=/);

  await page.goBack();
  await expect(detail).toHaveCount(0);
  await expect(row).toBeInViewport();
  await expect(page).not.toHaveURL(/[?&]id=/);
});
