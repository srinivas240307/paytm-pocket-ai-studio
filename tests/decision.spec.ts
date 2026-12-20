import { test, expect } from "@playwright/test";
test("compare spending decisions, wait, switch to forecasts and check responsive layouts", async ({
  page: p,
}) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("/");
  const click = async (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const fill = async (title: string, v: string) => p.getByLabel(title).fill(v);
  await p
    .getByRole("button", { name: /Can I Afford This/ })
    .click({ timeout: 15000 });
  await p.getByText("Plan a purchase").waitFor({ timeout: 10000 });
  await fill("Product or purchase", "Headphones");
  await fill("Purchase amount", "8500");
  await p.getByLabel("Payment method").selectOption("UPI");
  await fill("Expected monthly", "10000");
  await fill("Monthly essentials", "4000");
  await fill("Monthly discretionary", "2000");
  await fill("All remaining", "0");
  await expect(p.getByText("Essentials at risk")).toBeVisible();
  await click("Try January 2027");
  await expect(p.getByLabel("Purchase date")).toHaveValue("2027-01-01");
  await expect(p.getByText("This fits your spending plan")).toBeVisible();
  await fill("Purchase amount", "2500");
  await expect(p.locator(".decisionVerdict")).toContainText("₹2,500");
  await click("Feb");
  await expect(p.locator("table")).toContainText("₹12,500");
  await click("Enable expense predictions");
  await fill("Extra monthly", "500");
  await fill("Extra costs", "0");
  await expect(p.locator(".decisionVerdict")).toContainText("Forecast-based");
  await click("Mar");
  await expect(p.locator(".decision .recharts-line").first()).toBeVisible();
  await p.getByText("Why this estimate?").click();
  await expect(p.getByText("Education", { exact: true })).toBeVisible();
  for (const width of [320, 390, 1100]) {
    await p.setViewportSize({ width, height: 844 });
    expect(
      await p
        .locator(".decision")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(3);
  }
  await fill("Purchase amount", "-50");
  await expect(p.locator(".decisionVerdict")).toHaveCount(0);
});
