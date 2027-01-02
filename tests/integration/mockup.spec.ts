import { test, expect, type Page, type Route } from "@playwright/test";

const fixture = [
  { bookId: "1", bookName: "旅行英語", wordCount: 3 },
  { bookId: "2", bookName: "日常会話", wordCount: 2 },
  { bookId: "3", bookName: "旧版" },
];
const details = {
  bookName: "旅行英語",
  words: [
    { word: "boarding pass", translated: "搭乗券" },
    { word: "departure", translated: "出発" },
  ],
};
const json = (route: Route, value: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(value),
  });
type Handler = (route: Route, path: string) => Promise<void> | void;
async function setup(page: Page, handler?: Handler, authenticated = true) {
  if (authenticated)
    await page.addInitScript(() => {
      localStorage.setItem("userId", "7");
      localStorage.setItem("token", "test-token");
      localStorage.setItem("userName", "まなび");
    });
  await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    if (handler) return handler(route, path);
    if (path === "/home") return json(route, {});
    if (path === "/book-list") return json(route, fixture);
    if (path === "/book") return json(route, details);
    return json(route, {});
  });
}
async function fillLogin(page: Page) {
  await page.getByLabel("ユーザー名", { exact: true }).fill("まなび");
  await page.getByLabel("パスワード", { exact: true }).fill("secret");
}
async function addWord(page: Page) {
  await page.getByRole("button", { name: "＋ 単語を追加" }).click();
  await page.getByLabel("単語", { exact: true }).fill("apple");
  await page.getByLabel("翻訳", { exact: true }).fill("りんご");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "保存", exact: true })
    .click();
}

test("FI-07 ホームはモックの一覧・表紙・単語数と無効ボタンを表示する", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/home");
  await expect(
    page.getByRole("heading", { name: "ホーム", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".section-heading")).toContainText("3 件");
  await expect(page.locator(".book-tile")).toHaveCount(3);
  await expect(page.locator(".tile-cover span")).toHaveCount(9);
  await expect(page.locator(".book-tile").nth(0)).toContainText("3 語");
  await expect(page.locator(".book-tile").nth(1)).toContainText("2 語");
  await expect(page.locator(".book-tile").nth(2).locator("small")).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "復習を始める" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "編集を始める" }),
  ).toBeDisabled();
  await expect(page.locator(".preview-bar")).toHaveCount(0);
  await page.locator(".book-tile").first().click();
  await expect(page).toHaveURL(/\/book\/1$/);
});
for (const empty of [null, []])
  test(`FI-07 一覧 ${JSON.stringify(empty)} は空表示`, async ({ page }) => {
    await setup(page, (route, path) =>
      json(route, path === "/book-list" ? empty : {}),
    );
    await page.goto("/home");
    await expect(page.getByText("単語帳はまだありません。")).toBeVisible();
    await expect(page.locator(".book-tile")).toHaveCount(0);
    await expect(page.locator(".book-list li")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "単語帳を作成する" }),
    ).toBeVisible();
  });

test("FI-08 511/510px の初期開閉、狭幅リンク選択と見出しフォーカス", async ({
  page,
}) => {
  await page.setViewportSize({ width: 511, height: 844 });
  await setup(page);
  await page.goto("/home");
  const menu = page.getByRole("button", {
    name: "単語帳メニュー",
    exact: true,
  });
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 510, height: 844 });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#sidebar")).toBeHidden();
  await menu.click();
  await expect(page.locator("#sidebar")).toBeVisible();
  await page
    .locator("#sidebar")
    .getByRole("link", { name: "旅行英語" })
    .click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#book-title")).toBeFocused();
  await expect(page.locator(".flashcard")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.reload();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

for (const [path, title] of [
  ["/login", "ログイン / サインイン"],
  ["/unauthorized", "認証エラー"],
  ["/forbidden", "権限エラー"],
]) {
  test(`FI-09 ${path} は共通ナビを持たない独立パネル`, async ({ page }) => {
    await setup(page);
    await page.goto(path);
    await expect(
      page
        .locator(".auth-panel")
        .getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.locator(".app-header")).toHaveCount(0);
    await expect(page.locator("#sidebar")).toHaveCount(0);
  });
}

test("FI-09 単語帳・アカウント削除確認は取消と Esc で要求せず起点へ戻る", async ({
  page,
}) => {
  let deletions = 0;
  await setup(page, (route, path) => {
    if (route.request().method() === "DELETE") deletions++;
    return json(
      route,
      path === "/book-list" ? fixture : path === "/book" ? details : {},
    );
  });
  await page.goto("/book/1");
  const bookDelete = page
    .locator("main")
    .getByRole("button", { name: "削除", exact: true });
  await expect(bookDelete).toBeEnabled();
  for (const escape of [false, true]) {
    await bookDelete.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("旅行英語を削除しますか？");
    await expect(
      dialog.getByRole("button", { name: "キャンセル" }),
    ).toBeFocused();
    if (escape) await page.keyboard.press("Escape");
    else await dialog.getByRole("button", { name: "キャンセル" }).click();
    await expect(dialog).toBeHidden();
    await expect(bookDelete).toBeFocused();
  }
  const account = page.getByRole("button", { name: "まなび" });
  for (const escape of [false, true]) {
    await account.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("まなびの単語帳も削除されます");
    await expect(
      dialog.getByRole("button", { name: "キャンセル" }),
    ).toBeFocused();
    if (escape) await page.keyboard.press("Escape");
    else await dialog.getByRole("button", { name: "キャンセル" }).click();
    await expect(dialog).toBeHidden();
    await expect(account).toBeFocused();
  }
  expect(deletions).toBe(0);
});

test("FI-10 編集取消は下書きを保持し、単語なし保存は API を呼ばない", async ({
  page,
}) => {
  let saves = 0;
  await setup(page, (route, path) => {
    if (route.request().method() === "POST") saves++;
    return json(route, path === "/book-list" ? [] : {});
  });
  await page.goto("/create");
  await page.getByLabel("単語帳名", { exact: true }).fill("fruit");
  await page
    .locator(".create-form")
    .getByRole("button", { name: "保存", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "単語と翻訳を1組以上追加してください。",
  );
  expect(saves).toBe(0);
  await addWord(page);
  await page.getByRole("button", { name: "appleを編集" }).click();
  await page.getByLabel("単語", { exact: true }).fill("banana");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "キャンセル" })
    .click();
  await expect(page.locator(".draft-list")).toContainText("appleりんご");
  await expect(page.locator(".draft-list")).not.toContainText("banana");
  await expect(page.getByRole("button", { name: "appleを編集" })).toBeFocused();
});

test("FI-02 空欄の追加を防ぎ、422 失敗後も入力と下書きを保持する", async ({
  page,
}) => {
  let posts = 0;
  let lists = 0;
  await setup(page, (route, path) => {
    if (path === "/book-list") {
      lists++;
      return json(route, []);
    }
    if (path === "/book" && route.request().method() === "POST") {
      posts++;
      return json(route, {}, 422);
    }
    return json(route, {});
  });
  await page.goto("/create");
  await page.getByLabel("単語帳名", { exact: true }).fill("fruit");
  await addWord(page);
  await page.getByRole("button", { name: "＋ 単語を追加" }).click();
  await page.getByLabel("単語", { exact: true }).fill("banana");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "保存", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "キャンセル" })
    .click();
  await expect(page.locator(".draft-list li")).toHaveCount(1);
  await page
    .locator(".create-form")
    .getByRole("button", { name: "保存", exact: true })
    .click();
  await expect(page.locator(".create-form .form-error")).toBeVisible();
  await expect(page).toHaveURL(/\/create$/);
  await expect(page.getByLabel("単語帳名", { exact: true })).toHaveValue(
    "fruit",
  );
  await expect(page.locator(".draft-list")).toContainText("appleりんご");
  expect(posts).toBe(1);
  expect(lists).toBe(1);
});

test("FI-06 戻ると作成せず、再訪で下書きを破棄する", async ({ page }) => {
  let saves = 0;
  await setup(page, (route, path) => {
    if (route.request().method() === "POST") saves++;
    return json(route, path === "/book-list" ? [] : {});
  });
  await page.goto("/create");
  await page.getByLabel("単語帳名", { exact: true }).fill("fruit");
  await addWord(page);
  await page.getByRole("link", { name: "戻る", exact: true }).click();
  await page.getByRole("link", { name: "単語帳を作成する" }).click();
  await expect(page.getByLabel("単語帳名", { exact: true })).toHaveValue("");
  await expect(page.locator(".draft-list li")).toHaveCount(0);
  expect(saves).toBe(0);
});

test("FI-04 個人単語帳を削除しても共通教材を一覧に維持する", async ({
  page,
}) => {
  let deleted = false;
  const shared = {
    bookId: "99",
    bookName: "基本英単語",
    wordCount: 12,
    isShared: true,
  };
  await setup(page, (route, path) => {
    if (path === "/book-delete") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    return json(
      route,
      path === "/book-list"
        ? deleted
          ? [shared]
          : [shared, fixture[0]]
        : path === "/book"
          ? { ...details, isShared: false }
          : {},
    );
  });
  await page.goto("/book/1");
  await expect(page.locator(".book-list li")).toHaveCount(2);
  await page
    .getByRole("main")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".book-list li")).toHaveCount(1);
  await expect(
    page
      .getByRole("complementary")
      .getByRole("link", { name: /基本英単語.*共通教材/ }),
  ).toBeVisible();
  const library = page.getByRole("region", { name: "単語帳", exact: true });
  await expect(library.getByRole("link")).toHaveCount(1);
  await expect(library.getByRole("link")).toContainText("基本英単語");
  await expect(page.getByText("単語帳はまだありません。")).toHaveCount(0);
});

test("FI-04 最後の単語帳削除後に null 一覧を反映する", async ({ page }) => {
  let deleted = false;
  await setup(page, (route, path) => {
    if (path === "/book-delete") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    return json(
      route,
      path === "/book-list"
        ? deleted
          ? null
          : [fixture[0]]
        : path === "/book"
          ? details
          : {},
    );
  });
  await page.goto("/book/1");
  await expect(page.locator(".book-list li")).toHaveCount(1);
  await page
    .locator("main")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".book-list li")).toHaveCount(0);
  await expect(page.getByText("単語帳はまだありません。")).toBeVisible();
});

test("FI-03 切替時に先頭単語へ戻り、遅れた古い応答を無視する", async ({
  page,
}) => {
  let held: Route | undefined;
  let holdB = false;
  await setup(page, async (route, path) => {
    if (path === "/book-list") return json(route, fixture);
    if (path === "/book") {
      const id = new URL(route.request().url()).searchParams.get("bookId");
      if (id === "2" && holdB) {
        held = route;
        return;
      }
      return json(
        route,
        id === "1"
          ? details
          : {
              bookName: id === "2" ? "日常会話" : "旧版",
              words: [
                { word: id === "2" ? "hello" : "latest", translated: "最新" },
              ],
            },
      );
    }
    return json(route, {});
  });
  await page.goto("/book/1");
  await page.getByRole("button", { name: "次へ →" }).click();
  await page.locator(".flashcard").click();
  await expect(page.locator(".card-word")).toHaveText("出発");
  await page
    .locator("#sidebar")
    .getByRole("link", { name: "日常会話" })
    .click();
  await expect(page.locator(".card-word")).toHaveText("hello");
  await expect(page.locator(".position")).toHaveText("1 / 1");
  await expect(page.locator(".card-label")).toHaveText("単語");
  await page
    .locator("#sidebar")
    .getByRole("link", { name: "旅行英語" })
    .click();
  await expect(page.locator(".card-word")).toHaveText("boarding pass");
  holdB = true;
  await page
    .locator("#sidebar")
    .getByRole("link", { name: "日常会話" })
    .click();
  await expect.poll(() => !!held).toBeTruthy();
  await page.locator("#sidebar").getByRole("link", { name: "旧版" }).click();
  await expect(page.locator(".card-word")).toHaveText("latest");
  await json(held!, {
    bookName: "stale",
    words: [{ word: "stale", translated: "古い" }],
  });
  await expect(page.locator("#book-title")).toHaveText("旧版");
  await expect(page.locator(".card-word")).toHaveText("latest");
});

for (const status of [400, 409, 500])
  test(`FI-05 登録 ${status} でも資格情報を保存せず入力を保持する`, async ({
    page,
  }) => {
    await setup(page, (route) => json(route, {}, status), false);
    await page.goto("/login");
    await fillLogin(page);
    await page.getByRole("button", { name: "サインイン", exact: true }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel("ユーザー名", { exact: true })).toHaveValue(
      "まなび",
    );
    await expect(page.getByLabel("パスワード", { exact: true })).toHaveValue(
      "secret",
    );
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBeNull();
  });

test("FI-01 ログイン401は入力を保持し、ホーム401は認証エラーへ進む", async ({
  page,
}) => {
  await setup(page, (route) => json(route, {}, 401), false);
  await page.goto("/login");
  await fillLogin(page);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "ユーザー名・パスワードに誤りがあります。",
  );
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("パスワード")).toHaveValue("secret");
  await page.evaluate(() => {
    localStorage.setItem("token", "expired");
    localStorage.setItem("userId", "7");
    localStorage.setItem("userName", "まなび");
  });
  // 両エンドポイントが401でも、ホーム固有の認証エラーが一覧取得と競合しない。
  await page.goto("/home");
  await expect(page).toHaveURL(/\/unauthorized$/);
});
for (const [status, destination] of [
  [401, "login"],
  [403, "forbidden"],
] as const)
  test(`FI-01 通常 API ${status} は ${destination} へ進む`, async ({
    page,
  }) => {
    await setup(page, (route, path) =>
      json(
        route,
        path === "/book-list" ? fixture : {},
        path === "/book" ? status : 200,
      ),
    );
    await page.goto("/book/1");
    await expect(page).toHaveURL(new RegExp(`/${destination}$`));
    if (status === 401)
      expect(
        await page.evaluate(() =>
          ["token", "userId", "userName"].map((k) => localStorage.getItem(k)),
        ),
      ).toEqual([null, null, null]);
  });

for (const status of [401, 403])
  test(`FI-03 古い詳細取得の ${status} は現在の画面と認証を変えない`, async ({
    page,
  }) => {
    let old: Route | undefined;
    await setup(page, (route, path) => {
      if (path === "/book-list") return json(route, fixture);
      if (path === "/book") {
        const id = new URL(route.request().url()).searchParams.get("bookId");
        if (id === "2") {
          old = route;
          return;
        }
        return json(route, details);
      }
      return json(route, {});
    });
    await page.goto("/book/1");
    await expect(page.locator(".flashcard")).toBeVisible();
    await page
      .locator("#sidebar")
      .getByRole("link", { name: "日常会話" })
      .click();
    await expect.poll(() => !!old).toBeTruthy();
    const aborted = page.waitForEvent("requestfailed", (request) =>
      request.url().includes("bookId=2"),
    );
    await page
      .locator("#sidebar")
      .getByRole("link", { name: "旅行英語" })
      .click();
    await aborted;
    await json(old!, {}, status);
    await expect(page.locator(".card-word")).toHaveText("boarding pass");
    await expect(page).toHaveURL(/\/book\/1$/);
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
      "test-token",
    );
  });

test("FI-04 削除成功後の一覧失敗でもホームへ戻り削除済み項目を残さない", async ({
  page,
}) => {
  let deleted = false;
  await setup(page, (route, path) => {
    if (path === "/book-delete") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    if (path === "/book-list")
      return json(route, deleted ? {} : [fixture[0]], deleted ? 500 : 200);
    return json(route, path === "/book" ? details : {});
  });
  await page.goto("/book/1");
  await expect(page.locator(".book-list li")).toHaveCount(1);
  await page
    .locator("main")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".book-list li")).toHaveCount(0);
  await expect(page.locator(".book-tile")).toHaveCount(0);
});

test("FI-02 作成成功後の一覧失敗でも再保存させずホームへ戻る", async ({
  page,
}) => {
  let created = false;
  let saves = 0;
  await setup(page, (route, path) => {
    if (path === "/book" && route.request().method() === "POST") {
      saves++;
      created = true;
      return json(route, { bookId: "9" });
    }
    if (path === "/book-list")
      return json(route, created ? {} : [], created ? 500 : 200);
    return json(route, {});
  });
  await page.goto("/create");
  await page.getByLabel("単語帳名", { exact: true }).fill("fruit");
  await addWord(page);
  await page
    .locator(".create-form")
    .getByRole("button", { name: "保存", exact: true })
    .click();
  await expect(page).toHaveURL(/\/home$/);
  expect(saves).toBe(1);
});

for (const action of ["login", "register"] as const) {
  for (const accountName of [" 旅行者 ", "   "]) {
    test(`FI-12 ${action} は資格情報 ${JSON.stringify(accountName)} を変更せず、送信時の名前を保存する`, async ({
      page,
    }) => {
      let pending: Route | undefined;
      await setup(
        page,
        (route, path) => {
          if (path === `/${action}`) {
            pending = route;
            return;
          }
          return json(route, path === "/book-list" ? [] : {});
        },
        false,
      );
      await page.goto("/login");
      await page.getByLabel("ユーザー名", { exact: true }).fill(accountName);
      await page.getByLabel("パスワード", { exact: true }).fill(" secret ");
      await page
        .getByRole("button", {
          name: action === "login" ? "ログイン" : "サインイン",
          exact: true,
        })
        .click();
      await expect.poll(() => !!pending).toBeTruthy();
      expect(pending!.request().postDataJSON()).toEqual({
        userName: accountName,
        password: " secret ",
      });
      await page.getByLabel("ユーザー名", { exact: true }).fill("入力中の別名");
      await page
        .getByLabel("パスワード", { exact: true })
        .fill("another password");
      await json(pending!, { userId: 7, token: "credential-token" });
      await expect(page).toHaveURL(/\/home$/);
      await expect(page.locator("#account-name")).toHaveText(accountName);
      expect(await page.evaluate(() => localStorage.getItem("userName"))).toBe(
        accountName,
      );
    });
  }
}

for (const status of [204, 500, 401, 403]) {
  test(`FI-13 A削除の${status}応答を待つ間に履歴でBへ戻ると、Bの画面を維持する`, async ({
    page,
  }) => {
    let pending: Route | undefined;
    let deletions = 0;
    await setup(page, (route, path) => {
      if (path === "/book-delete") {
        deletions++;
        pending = route;
        return;
      }
      if (path === "/book-list") return json(route, fixture.slice(0, 2));
      if (path === "/book")
        return json(
          route,
          new URL(route.request().url()).searchParams.get("bookId") === "1"
            ? details
            : {
                bookName: "日常会話",
                words: [{ word: "hello", translated: "こんにちは" }],
              },
        );
      return json(route, {});
    });
    await page.goto("/book/2");
    await expect(page.locator(".card-word")).toHaveText("hello");
    await page
      .locator("#sidebar")
      .getByRole("link", { name: "旅行英語" })
      .click();
    await expect(page.locator(".card-word")).toHaveText("boarding pass");
    await page
      .locator("main")
      .getByRole("button", { name: "削除", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "削除", exact: true }).click();
    await expect.poll(() => !!pending).toBeTruthy();
    expect(pending!.request().postDataJSON()).toEqual({ bookId: 1 });
    expect(pending!.request().headers()["token"]).toBe("test-token");
    await expect(
      dialog.getByRole("button", { name: "削除", exact: true }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "キャンセル" }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    expect(deletions).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/book\/2$/);
    await expect(page.locator(".card-word")).toHaveText("hello");
    await pending!.fulfill({
      status,
      contentType: "application/json",
      body: status === 204 ? undefined : "{}",
    });
    await expect(
      page.locator("main").getByRole("button", { name: "削除", exact: true }),
    ).toBeEnabled();
    await expect(page).toHaveURL(/\/book\/2$/);
    await expect(page.locator("#book-title")).toHaveText("日常会話");
    await expect(
      page.locator("#sidebar").getByRole("link", { name: "日常会話" }),
    ).toBeVisible();
    await expect(
      page.locator("#sidebar").getByRole("link", { name: "旅行英語" }),
    ).toHaveCount(status === 204 ? 0 : 1);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
      "test-token",
    );
  });
}
