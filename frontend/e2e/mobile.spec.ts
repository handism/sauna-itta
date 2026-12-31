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

test("検索の結果が地図に見えていないときだけ、結果の範囲へ移動できる", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "一覧", exact: true }).click();
  const fit = page.getByRole("button", { name: /結果の範囲へ移動/ });
  const pins = page.locator(".leaflet-marker-icon");
  await expect(pins.first()).toBeAttached();
  await expect(fit).toHaveCount(0);

  await page.getByPlaceholder(/サウナ名/).fill("沖縄");
  await expect(fit).toHaveAccessibleName("結果の範囲へ移動（3件）");
  await fit.click();
  await expect(fit).toHaveCount(0);

  // 半分の位置のシートに隠れず、見えている範囲に結果のピンが来る
  const sheetTop = (await page.locator(".bottom-sheet").boundingBox())!.y;
  const boxes = await pins.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(sheetTop);
  }

  // 絞り込みを解いたら出さない
  await page.getByRole("button", { name: "検索のクリア" }).click();
  await expect(fit).toHaveCount(0);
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

test("一覧の行には編集ボタンを出さず、施設の詳細から編集できる", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "一覧", exact: true }).click();
  const row = page.locator("[data-visit-id]").first();
  await expect(row.getByRole("button")).toHaveCount(1);

  await row.getByRole("button").click();
  await page.locator(".visit-detail").getByRole("button", { name: /編集/ }).click();
  await expect(page.getByRole("heading", { name: "サウナの編集" })).toBeVisible();
});

test("一覧の「…」メニューからテーマの切り替えとエクスポートができ、外側のタップでは閉じるだけになる", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "一覧", exact: true }).click();
  const trigger = page.getByRole("button", { name: "メニュー", exact: true });
  const menu = page.getByRole("menu", { name: "メニュー" });

  // 半分の位置でも、最後の項目まで下部ナビに隠れず見える
  await trigger.tap();
  await expect(menu.getByRole("menuitem", { name: "インポート" })).toBeInViewport({ ratio: 1 });
  const covered = await menu.evaluate((el) => {
    const last = el.querySelector('[role="menuitem"]:last-of-type')!.getBoundingClientRect();
    return !el.contains(document.elementFromPoint(last.left + last.width / 2, last.top + last.height / 2));
  });
  expect(covered).toBe(false);

  // 外側（一覧の行の上）をタップしても、下の行の詳細は開かない
  const box = (await page.locator("[data-visit-id]").nth(1).boundingBox())!;
  await page.touchscreen.tap(box.x + 30, box.y + box.height / 2);
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("region", { name: "施設の詳細" })).toHaveCount(0);

  const wasLight = await page.locator("html").evaluate((el) => el.classList.contains("light-theme"));
  await trigger.tap();
  await menu.getByRole("menuitem", { name: /モードに切り替え/ }).tap();
  await expect(menu).toHaveCount(0);
  await expect.poll(() => page.locator("html").evaluate((el) => el.classList.contains("light-theme"))).toBe(!wasLight);

  await trigger.tap();
  const download = page.waitForEvent("download");
  await menu.getByRole("menuitem", { name: "エクスポート" }).tap();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});

test("入力中に離れようとすると確認し、続ければ入力が残り、破棄すると移動する", async ({ page }) => {
  await page.route("https://nominatim.openstreetmap.org/**", (route) => route.abort());
  await page.goto("./");
  const nav = page.getByRole("navigation", { name: "モバイルナビゲーション" });
  const dialog = page.getByRole("dialog", { name: "入力内容を破棄しますか？" });
  const openForm = async () => {
    await nav.getByRole("button", { name: "サウナ追加" }).click();
    await page.locator(".leaflet-container").click({ position: { x: 40, y: 420 } });
    await expect(page.getByText("場所を選択しました")).toBeVisible();
  };

  // 場所を選んだだけなら確認しない
  await openForm();
  await page.getByRole("button", { name: "キャンセル" }).click();
  await expect(page.locator("#visit-name")).toHaveCount(0);
  await expect(dialog).toHaveCount(0);

  await openForm();
  await page.locator("#visit-name").fill("書きかけ");
  for (const leave of [
    page.locator(".form-actions").getByRole("button", { name: "キャンセル" }),
    nav.getByRole("button", { name: "一覧" }),
    nav.getByRole("link", { name: "統計" }),
  ]) {
    await leave.click();
    await dialog.getByRole("button", { name: "入力を続ける" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("#visit-name")).toHaveValue("書きかけ");
  }

  await nav.getByRole("link", { name: "統計" }).click();
  await dialog.getByRole("button", { name: "破棄する" }).click();
  await expect(page.getByRole("heading", { name: "統計ダッシュボード" })).toBeVisible();
});
