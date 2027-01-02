import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const api = process.env.VOCABULARY_TEST_API_URL ?? "http://localhost/api";
const password = "ui-test-password";

function newUserName() {
  return `ui-${randomUUID()}`;
}

async function createUser(request: APIRequestContext) {
  const userName = newUserName();
  const response = await request.post(`${api}/register`, {
    data: { userName, password },
  });
  expect(response.ok()).toBe(true);
  const { userId, token } = (await response.json()) as {
    userId: number;
    token: string;
  };
  return { userName, userId, token };
}

async function createBook(
  request: APIRequestContext,
  user: Awaited<ReturnType<typeof createUser>>,
  bookName: string,
  words: { word: string; translated: string }[],
) {
  const response = await request.post(`${api}/book`, {
    headers: { Token: user.token },
    data: { userId: user.userId, bookName, words },
  });
  expect(response.ok()).toBe(true);
}

async function fillCredentials(page: Page, userName: string) {
  await page.goto("/login");
  await page.getByLabel("ユーザー名").fill(userName);
  await page.getByLabel("パスワード").fill(password);
}

async function login(page: Page, userName: string) {
  await fillCredentials(page, userName);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
}

function sidebar(page: Page) {
  return page.getByRole("complementary");
}

test("E-01 [P0] 新規登録し、別のブラウザーコンテキストから同じ資格情報でログインする", async ({
  page,
  browser,
}) => {
  const userName = newUserName();
  await fillCredentials(page, userName);
  await page.getByRole("button", { name: "サインイン", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(
    page.getByRole("button", { name: userName, exact: true }),
  ).toBeVisible();

  const secondContext = await browser.newContext({
    baseURL: "http://localhost:5173",
  });
  try {
    const secondPage = await secondContext.newPage();
    await login(secondPage, userName);
    await expect(
      secondPage.getByRole("button", { name: userName, exact: true }),
    ).toBeVisible();
  } finally {
    await secondContext.close();
  }
});

test("E-02 [P0] 画面で単語帳を作成し、再読み込み後も保存した単語を開ける", async ({
  page,
  request,
}) => {
  const user = await createUser(request);
  await login(page, user.userName);

  await page.getByRole("link", { name: "単語帳を作成する" }).click();
  await page.getByLabel("単語帳名").fill("fruit");
  await page.getByRole("button", { name: "単語を追加" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("単語", { exact: true }).fill("apple");
  await dialog.getByLabel("翻訳").fill("りんご");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(
    page.getByRole("main").getByRole("link", { name: /fruit.*1 語/ }),
  ).toBeVisible();
  await sidebar(page).getByRole("link", { name: "fruit" }).click();
  await expect(page).toHaveURL(/\/book\/\d+$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "fruit", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /apple.*押して翻訳を表示/ }).click();
  await expect(
    page.getByRole("button", { name: /りんご.*押して単語を表示/ }),
  ).toBeVisible();
});

test("E-03 [P0] 単語帳の削除を取り消せる。確定後は最後の1件も一覧から消える", async ({
  page,
  request,
}) => {
  const user = await createUser(request);
  await createBook(request, user, "delete-me", [
    { word: "remark", translated: "発言" },
  ]);
  await createBook(request, user, "keep-first", [
    { word: "copy", translated: "写し" },
  ]);
  await login(page, user.userName);
  const bookLink = sidebar(page).getByRole("link", { name: "delete-me" });
  await bookLink.click();
  const remove = page.getByRole("button", { name: "削除", exact: true });
  const dialog = page.getByRole("dialog", { name: /delete-me/ });
  await remove.click();
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(page.getByRole("button", { name: /remark/ })).toBeVisible();
  await expect(bookLink).toBeVisible();

  await remove.click();
  await dialog.getByRole("button", { name: "削除", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(bookLink).toHaveCount(0);
  const remainingBook = sidebar(page).getByRole("link", { name: "keep-first" });
  await expect(remainingBook).toBeVisible();
  await remainingBook.click();
  await expect(page.getByRole("button", { name: /copy/ })).toBeVisible();
  await remove.click();
  await page
    .getByRole("dialog", { name: /keep-first/ })
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(remainingBook).toHaveCount(0);
  await expect(
    sidebar(page).getByRole("link", { name: /基本英単語/ }),
  ).toBeVisible();
  await page.reload();
  await expect(remainingBook).toHaveCount(0);
  await expect(
    sidebar(page).getByRole("link", { name: /基本英単語/ }),
  ).toBeVisible();
  await expect(bookLink).toHaveCount(0);
});

test("E-04 [P0] アカウント削除を確定すると認証情報が消え、同じ資格情報ではログインできない", async ({
  page,
  request,
}) => {
  const user = await createUser(request);
  await createBook(request, user, "private", [
    { word: "page", translated: "ページ" },
  ]);
  await login(page, user.userName);
  const account = page.getByRole("button", {
    name: user.userName,
    exact: true,
  });
  const dialog = page.getByRole("dialog", {
    name: "アカウントを削除しますか？",
  });
  await account.click();
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(
    sidebar(page).getByRole("link", { name: "private" }),
  ).toBeVisible();
  await expect(account).toBeVisible();

  await account.click();
  await dialog.getByRole("button", { name: "削除", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  const credentials = await page.evaluate(() =>
    ["userId", "token", "userName"].map((key) => localStorage.getItem(key)),
  );
  expect(credentials).toEqual([null, null, null]);
  await fillCredentials(page, user.userName);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(
    page.getByText("ユーザー名・パスワードに誤りがあります。"),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("E-05 [P1] 前後移動と切り替えでは単語面に戻り、両端を越えない", async ({
  page,
  request,
}) => {
  const user = await createUser(request);
  const words = [
    { word: "sun", translated: "太陽" },
    { word: "moon", translated: "月" },
  ];
  await createBook(request, user, "sky", words);
  await createBook(request, user, "solo", [{ word: "sea", translated: "海" }]);
  await login(page, user.userName);
  await sidebar(page).getByRole("link", { name: "sky" }).click();

  const previous = page.getByRole("button", { name: /前へ/ });
  const next = page.getByRole("button", { name: /次へ/ });
  const front = page.getByRole("button", { name: /押して翻訳を表示/ });
  const back = page.getByRole("button", { name: /押して単語を表示/ });
  await expect(previous).toBeDisabled();
  const first = await front.innerText();
  const firstWord = first.includes("sun") ? words[0] : words[1];
  await expect(front).toContainText(firstWord.word);
  await front.click();
  await expect(back).toContainText(firstWord.translated);
  await back.click();
  await expect(front).toContainText(firstWord.word);
  await front.click();
  await next.click();
  await expect(front).toContainText(
    firstWord === words[0] ? words[1].word : words[0].word,
  );
  await expect(next).toBeDisabled();
  await front.click();
  await previous.click();
  await expect(front).toContainText(firstWord.word);
  await expect(previous).toBeDisabled();

  await front.click();
  await sidebar(page).getByRole("link", { name: "solo" }).click();
  await expect(front).toContainText("sea");
  await expect(previous).toBeDisabled();
  await expect(next).toBeDisabled();
  await expect(page.getByText("1 / 1")).toBeVisible();
});

test("E-06 [P1] 単語帳がない利用者もホームから作成へ進める", async ({
  page,
  request,
}) => {
  const user = await createUser(request);
  await login(page, user.userName);
  await expect(
    sidebar(page).getByRole("link", { name: /基本英単語/ }),
  ).toBeVisible();
  await expect(sidebar(page).getByRole("link")).toHaveCount(2);
  await page.getByRole("link", { name: "単語帳を作成する" }).click();
  await expect(page.getByLabel("単語帳名")).toBeEditable();
});

test("E-07 [P1] 未認証でホームを開くとエラーを表示し、ログインへ進める", async ({
  page,
}) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/unauthorized$/);
  await expect(page.getByRole("heading", { name: "認証エラー" })).toBeVisible();
  await page.getByRole("link", { name: "ログイン画面へ戻る" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("ユーザー名")).toBeEditable();
});

test("E-08 [P0] 新規利用者が共通教材の先頭カードで練習でき、削除操作がない", async ({
  page,
}) => {
  await fillCredentials(page, newUserName());
  await page.getByRole("button", { name: "サインイン", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  const first = page
    .getByRole("region", { name: "単語帳", exact: true })
    .getByRole("link")
    .first();
  await expect(first).toContainText("基本英単語");
  await expect(first).toContainText("共通教材");
  await expect(
    sidebar(page).getByRole("link", { name: /基本英単語.*共通教材/ }),
  ).toHaveCount(1);
  await first.click();
  await expect(page.locator(".card-word")).toHaveText("apple");
  await expect(page.locator(".position")).toHaveText("1 / 12");
  await expect(
    page.getByRole("main").getByRole("button", { name: "削除", exact: true }),
  ).toHaveCount(0);
  await page.locator(".flashcard").click();
  await expect(page.locator(".card-word")).toHaveText("りんご");
  await page.getByRole("button", { name: "次へ →" }).click();
  await expect(page.locator(".card-word")).toHaveText("water");
});

test("E-09 [P1] アカウント削除後も別の利用者が同じ共通教材を利用できる", async ({
  page,
  request,
}) => {
  const a = await createUser(request);
  const b = await createUser(request);
  await login(page, a.userName);
  const first = page
    .getByRole("region", { name: "単語帳", exact: true })
    .getByRole("link")
    .first();
  const sharedLink = await first.getAttribute("href");
  await page.getByRole("button", { name: a.userName, exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "削除", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, b.userName);
  await expect(page.locator(".book-tile")).toHaveCount(1);
  await expect(first).toHaveAttribute("href", sharedLink!);
  await sidebar(page)
    .getByRole("link", { name: /基本英単語.*共通教材/ })
    .click();
  await expect(page.locator(".card-word")).toHaveText("apple");
  await page.locator(".flashcard").click();
  await expect(page.locator(".card-word")).toHaveText("りんご");
});
