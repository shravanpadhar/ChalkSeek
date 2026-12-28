import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGES = ["/", "/ask", "/ask?demo=1-alpha-beta", "/lectures", "/lectures/06", "/results", "/how-it-works"];

/** CI never contacts YouTube or archive.org. */
test.beforeEach(async ({ context }) => {
  await context.route(/youtube-nocookie\.com|archive\.org/, (route) => route.abort());
});

async function fakeAsk(page: Page, status: number, body: string, type = "application/json") {
  await page.route("**/api/ask", (route) => route.fulfill({ status, body, contentType: type }));
}
async function askSomething(page: Page) {
  await page.goto("/ask");
  await page.getByLabel("Your question about the course").fill("What is boosting?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
}

for (const path of PAGES) {
  test(`${path} is accessible and never scrolls sideways`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra).toBeLessThanOrEqual(0);
  });
}

test("a saved example plays a cited moment in two taps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /alpha-beta/ }).click();
  await page.getByRole("button", { name: /^Play lecture/ }).first().click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/.*start=\d+/);
  await expect(page.getByRole("link", { name: /Watch on archive\.org/ })).toBeVisible();
});

test("a blocked video says so and offers the other copy", async ({ page }) => {
  await page.goto("/ask?demo=1-alpha-beta");
  await page.getByRole("button", { name: /^Play lecture/ }).first().click();
  await expect(page.getByText("The video didn't load.")).toBeVisible({ timeout: 15_000 });
});

test("a shared link fills in the question but does not ask it", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/ask", (route) => { calls++; return route.abort(); });
  await page.goto("/ask?q=What%20is%20boosting%3F");
  await expect(page.getByLabel("Your question about the course")).toHaveValue("What is boosting?");
  await page.waitForTimeout(500);
  expect(calls).toBe(0);
});

test("asking from the home page runs the question, by keyboard", async ({ page }) => {
  await fakeAsk(page, 429, JSON.stringify({ error: { code: "RATE_LIMITED", message: "Try again in 24 minutes.", retryAfter: 1440 } }));
  await page.goto("/");
  const box = page.getByLabel("Your question about the course");
  await box.fill("What is boosting?");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/ask\?q=/);
  await expect(page.locator("main").getByText("Try again in 24 minutes.").last()).toBeVisible();
  await expect(page.getByLabel("Your question about the course")).toHaveValue("What is boosting?");
});

test("a question outside the course is refused", async ({ page }) => {
  const moments = { moments: [], candidates: [], notices: [], timings: { translateMs: 0, embedMs: 1, searchMs: 1, rerankMs: 1 } };
  const answer = { status: "not_covered", sentences: [], model: null, cached: false, removed: 0, key: "0".repeat(64) };
  await fakeAsk(page, 200, `event: moments\ndata: ${JSON.stringify(moments)}\n\nevent: answer\ndata: ${JSON.stringify(answer)}\n\nevent: done\ndata: {"totalMs":5}\n\n`, "text/event-stream");
  await askSomething(page);
  await expect(page.getByText("The lectures don't seem to cover this.")).toBeVisible();
});

test("going offline keeps the question", async ({ page, context }) => {
  await page.goto("/ask");
  await page.getByLabel("Your question about the course").fill("What is boosting?");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.locator("main").getByText("You're offline. Your question is still here.").last()).toBeVisible();
  await expect(page.getByLabel("Your question about the course")).toHaveValue("What is boosting?");
});

test("notes survive a reload", async ({ page }) => {
  await page.goto("/ask?demo=1-alpha-beta");
  await page.getByRole("button", { name: /to notes$/ }).first().click();
  await page.getByPlaceholder("Add a note").fill("remember this");
  await page.reload();
  await expect(page.getByPlaceholder("Add a note")).toHaveValue("remember this");
});
