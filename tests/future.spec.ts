import { test, expect } from "@playwright/test";
test("financial future interactions and mobile layout", async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("/");
  const click = async (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const fill = async (title: string, v: string) => p.getByLabel(title).fill(v);
  await p
    .getByRole("button", { name: /AI Financial Future Simulator/ })
    .click({ timeout: 15000 });
  await p.getByText("Financial Overview").waitFor({ timeout: 10000 });
  await fill("Expected monthly", "10000");
  await fill("Monthly essential expenses", "4000");
  await fill("Monthly discretionary expenses", "2000");
  await fill("Remaining expenses", "6000");
  await click("Try a ₹40,000 laptop");
  await expect(p.locator(".decisionVerdict")).toContainText(
    "Projected shortage",
  );
  await click("Reset scenarios");
  await p.getByLabel(/Delay next salary/).press("End");
  await expect(p.locator(".decisionVerdict")).toContainText("Before payday");
  await p.getByLabel(/Monthly income decrease/).press("ArrowRight");
  await p.getByLabel(/Monthly expense increase/).press("ArrowRight");
  await fill("Emergency expense", "10000");
  await fill("Extra savings", "2000");
  await expect(p.locator(".decisionVerdict")).toContainText(
    "Emergency savings fall",
  );
  await click("Reset scenarios");
  await click("Enable expense predictions");
  await p.getByLabel("Spending category").selectOption("Groceries");
  await expect(p.getByText(/cannot confirm market inflation/)).toBeVisible();
  await p.getByLabel(/Music Plus/).check();
  await p.getByText(/Financial goal · optional/).click();
  await fill("Goal name", "Goa");
  await fill("Goal target", "50000");
  await fill("Usual monthly", "500");
  for (const n of [1, 6, 3, 12]) {
    await click(n + " mo");
    await expect(p.getByLabel("Inspect month").locator("option")).toHaveCount(
      n + 1,
    );
  }
  for (const v of [
    "expenses",
    "progress",
    "deposit",
    "income",
    "saved",
    "available",
  ]) {
    await p.getByLabel("Compare metric").selectOption(v);
    await expect(p.locator(".future .recharts-line").first()).toBeVisible();
  }
  await p.getByLabel("Inspect month").selectOption({ index: 1 });
  await expect(p.locator(".decisionVerdict")).toContainText(
    "Stopping selected payments",
  );
  for (const width of [320, 390, 1100]) {
    await p.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        p.locator(".future").evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBeLessThan(3);
  }
});
