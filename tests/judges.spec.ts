import { test, expect } from "@playwright/test";
test("judge brief to local savings plan", async ({ page }) => {
  await page.goto("/#judges");
  await expect(
    page.getByText("Go only at +5 percentage points"),
  ).toBeAttached();
  await page.getByRole("button", { name: /Try the savings model/ }).click();
  await page.getByRole("button", { name: "Allow local forecast" }).click();
  await expect(page.getByText(/LOCAL ML/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm & Apply" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText(/Saved ·/)).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
