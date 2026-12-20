import { test, expect, Page } from "@playwright/test";

const key = "pocket-studio-preview";
const balance = (page: Page) => page.locator(".hero h1");
async function pay(page: Page, shop: string, amount: string) {
  await page.getByRole("button", { name: "Scan & Pay" }).last().click();
  await page.getByRole("button", { name: shop }).click();
  await page.getByRole("dialog").getByLabel("Amount ₹").fill(amount);
  await page.getByRole("button", { name: "Review payment" }).click();
}

test("a second tab cannot overwrite the first tab's payment", async ({
  context,
}) => {
  const a = await context.newPage(),
    b = await context.newPage();
  await a.goto("/");
  await b.goto("/");
  await pay(a, "Bengaluru Cafe", "250");
  await a.getByRole("button", { name: /Confirm & Pay/ }).click();
  await expect(a.getByRole("dialog")).toContainText(
    "DEMO — NO MONEY TRANSFERRED",
  );
  await expect(balance(b)).toContainText("₹9,750");
  await pay(b, "Namma Metro", "100");
  await b.getByRole("button", { name: /Confirm & Pay/ }).click();
  await a.reload();
  await expect(balance(a)).toContainText("₹9,650");
});

test("corrupted stored state falls back to the seed wallet", async ({
  page,
}) => {
  await page.addInitScript(
    (k) =>
      localStorage.setItem(
        k,
        JSON.stringify({ version: 2, state: { prefs: null } }),
      ),
    key,
  );
  await page.goto("/");
  await expect(balance(page)).toContainText("₹10,000");
});

test("family requests stay with the student and parent", async ({ page }) => {
  await page.goto("/");
  const to = async (name: string) => {
    await page.locator("button.user").click();
    await page.getByRole("button", { name }).click();
  };
  await page.getByRole("button", { name: "Family Wallet" }).first().click();
  await page.getByRole("button", { name: "Request funds" }).click();
  await to("Priya · Professional");
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByRole("dialog")).not.toContainText("Family request");
});

test("a decimal amount can be put on cooling-off", async ({ page }) => {
  await page.goto("/");
  await pay(page, "D-Mart", "2500.57");
  await page.getByRole("button", { name: "Wait 24 hours" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Invalid amount")).toHaveCount(0);
});

test("coach answers for the amount that was asked", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ramya AI" }).last().click();
  await page.getByLabel("Ask Ramya AI").fill("Can I afford ₹500 shoes?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Short by ₹0 ·/ }),
  ).toBeVisible();
});

test("search metadata and security headers are served", async ({ request }) => {
  const res = await request.get("/"),
    html = await res.text();
  expect(html).toMatch(/<meta name="description"/);
  expect(html).toMatch(/<link rel="canonical"/);
  expect(html).toMatch(/property="og:image"/);
  expect(html.match(/<h1/g)).toHaveLength(1);
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
});

test("a recipient receipt shows only the money received", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Send Money" }).click();
  await page.getByRole("button", { name: /^Priya/ }).click();
  await page.getByRole("button", { name: "Enter amount" }).click();
  for (const k of "100")
    await page.getByRole("button", { name: k, exact: true }).click();
  await page.getByRole("button", { name: "Review payment" }).click();
  await page
    .getByLabel("Confirmation code")
    .fill(await page.getByTestId("send-code").innerText());
  await page.getByRole("button", { name: "Confirm demo payment" }).click();
  await page.locator("button.user").click();
  await page.getByRole("button", { name: "Priya · Professional" }).click();
  await page.getByRole("button", { name: "Activity" }).last().click();
  await page.getByRole("button", { name: /Send/ }).first().click();
  const receipt = page.getByRole("dialog").locator("pre");
  await expect(receipt).toContainText("From Arjun");
  await expect(receipt).toContainText("Unallocated ₹100");
  await expect(receipt).not.toContainText("₹-");
});

test("the brand reloads the app on its home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Activity" }).last().click();
  await Promise.all([
    page.waitForEvent("load"),
    page.getByRole("link", { name: "Paytm Pocket AI" }).click(),
  ]);
  await expect(balance(page)).toContainText("₹10,000");
});

test("an unread notification shows a red badge until opened", async ({
  page,
}) => {
  await page.goto("/");
  const badge = page.locator(".bell .badge");
  await expect(badge).toHaveCount(0);
  await page.getByRole("button", { name: "Family Wallet" }).first().click();
  await page.getByRole("button", { name: "Request funds" }).click();
  await page.locator("button.user").click();
  await page.getByRole("button", { name: "Sunita · Parent" }).click();
  await expect(badge).toHaveText("1");
  await page.getByRole("button", { name: "Notifications" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(badge).toHaveCount(0);
  await page.reload();
  await expect(balance(page)).toBeVisible();
  await page.locator("button.user").click();
  await page.getByRole("button", { name: "Sunita · Parent" }).click();
  await expect(badge).toHaveCount(0);
});

test("Ramya AI sends Paytm questions to Gemini in Paytm-only mode", async ({
  page,
}) => {
  const sent: { mode: string; question: string }[] = [];
  await page.route("**/api/guide", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ body: "A payment gateway moves money." });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Ramya AI" }).last().click();
  const input = page.getByLabel("Ask Ramya AI");
  page.once("dialog", (d) => d.accept());
  await input.fill("How does the Paytm payment gateway work?");
  await input.press("Enter");
  await expect(page.getByText("A payment gateway moves money.")).toBeVisible();
  await input.fill("Can I afford ₹500 shoes?");
  await input.press("Enter");
  await expect(
    page.getByText("Smart Rule Engine (Demo)", { exact: true }),
  ).toBeVisible();
  expect(sent).toEqual([expect.objectContaining({ mode: "paytm" })]);
});
