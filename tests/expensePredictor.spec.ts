import { test, expect } from "@playwright/test";
test("expense prediction dashboard", async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("/");
  await p
    .getByRole("button", { name: /AI Expense Predictor/ })
    .click({ timeout: 15000 });
  await p.getByText("Enable expense predictions").click({ timeout: 10000 });
  const hero = p.locator(".expenseHero h2");
  await expect(hero).toBeVisible();
  const first = await hero.innerText();
  await p.getByLabel("Prediction month").selectOption("February 2027");
  await expect(hero).not.toHaveText(first);
  await p.getByLabel("Spending limit").fill("2000");
  await expect(p.locator(".expenseWarn")).toContainText("over budget");
  await p.getByLabel("Compare category").selectOption("Bills");
  await expect(p.getByText(/₹299 in likely repeats/)).toBeVisible();
  await p.getByRole("button", { name: /Food ₹/ }).click();
  await expect(p.getByLabel("Compare category")).toHaveValue("Food");
  await p.getByLabel("Reduce spending in").selectOption("Travel");
  await p.getByRole("slider").press("End");
  await expect(p.getByRole("slider")).toHaveValue("100");
  await p.getByText("Reset reduction").click();
  await expect(p.getByRole("slider")).toHaveValue("0");
  await expect(p.locator(".expenses .recharts-bar").first()).toBeVisible();
  for (const width of [320, 390, 1000]) {
    await p.setViewportSize({ width, height: 844 });
    expect(
      await p
        .locator(".expenses")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(3);
  }
  const click = async (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Scan & Pay");
  await click("Bengaluru Cafe");
  await click("Review payment");
  await click("Confirm & Pay ₹250");
  await click("Done");
  await click("Home");
  await p.getByRole("button", { name: /AI Expense Predictor/ }).click();
  await expect(hero).not.toHaveText(first);
  await expect(p.getByLabel("Spending limit")).toHaveValue("2000");
  await click("Activity");
  await p.getByText("Bengaluru Cafe").first().click();
  await click("Refund Transaction");
  await click("Home");
  await p.getByRole("button", { name: /AI Expense Predictor/ }).click();
  await expect(hero).toHaveText(first);
  await p.getByText("Turn off expense predictions").click();
  await expect(hero).toHaveCount(0);
});
