import { test, expect } from "@playwright/test";
test("live spend chart, motion preferences and reversal", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto("/");
  const today = p.locator(".daySelect button").last();
  await expect(today).toHaveAccessibleName(/spent ₹0$/);
  await expect(p.locator(".medallion").first()).toHaveCSS(
    "animation-name",
    "levitate",
  );
  await p.locator(".daySelect button").first().click();
  await expect(p.locator(".daySelect button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Pause animations");
  await p.reload();
  await expect(p.locator(".medallion").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await click("Resume animations");
  await click("Scan & Pay");
  await click("Bengaluru Cafe");
  await click("Review payment");
  await click("Confirm & Pay ₹250");
  await click("Done");
  await click("Home");
  await expect(today).toHaveAccessibleName(/spent ₹250$/);
  await click("Activity");
  await p.getByText("Bengaluru Cafe").first().click();
  await click("Refund Transaction");
  await click("Home");
  await expect(today).toHaveAccessibleName(/spent ₹0$/);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect(p.locator(".medallion").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(p.locator(".waveLine")).toHaveCSS("animation-name", "none");
});
test("coin opens the animated pocket breakdown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore pocket breakdown" }).click();
  await expect(page.locator(".wheel strong")).toHaveText("₹10,000");
  await page.locator(".wheelList button").filter({ hasText: "Food" }).click();
  await expect(page.getByText("30% of wallet")).toBeVisible();
  await page.screenshot({
    path: "screenshots/animated-pockets.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: /Open Food/ }).click();
  await expect(page.getByText("Food & Dining")).toBeVisible();
});
