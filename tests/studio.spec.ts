import { test, expect, Page } from "@playwright/test";
function click(p: Page, t: string) {
  return p.getByRole("button", { name: t, exact: true }).first().click();
}
function tool(p: Page, t: string) {
  return p.locator(".studioGrid button").filter({ hasText: t }).click();
}
async function shot(p: Page, n: string) {
  await p.screenshot({
    path: "screenshots/studio-" + n + ".png",
    animations: "disabled",
  });
}
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (err) => {
    throw err;
  });
  await p.goto("/#studio");
  await expect(p.locator(".studioGrid button")).toHaveCount(8, {
    timeout: 12000,
  });
});
test("studio proof and timeline", async ({ page: p }) => {
  await shot(p, "menu");
  await tool(p, "Trust Ledger");
  await click(p, "Try to break it");
  await expect(p.locator(".scroll")).toContainText("Double refund");
  await shot(p, "trust");
  await click(p, "All studio tools");
  await tool(p, "Time scrubber");
  await p.getByLabel("Days ahead").fill("9");
  await shot(p, "forecast");
});
test("studio group, sweep and bills", async ({ page: p }) => {
  await tool(p, "Goa trip");
  for (const q of ["Arjun", "Priya", "Sunita"]) {
    await p.locator(".scroll select").selectOption(q);
    await click(p, "Confirm as " + q);
  }
  await click(p, "Settle ₹1,200");
  await expect(p.locator(".forecastHero")).toContainText("₹300");
  await click(p, "All studio tools");
  await tool(p, "Daily sweep");
  for (let i = 0; i < 3; i++)
    await p.getByRole("button", { name: /Sweep ₹/ }).click();
  await expect(p.locator(".scroll")).toContainText("3 day streak");
  await click(p, "All studio tools");
  await tool(p, "Bills");
  await p
    .getByRole("button", { name: /Reserve ₹/ })
    .first()
    .click();
  await expect(p.locator(".scroll")).toContainText("reserved");
});
test("studio cooling and campaign", async ({ page: p }) => {
  await click(p, "Scan & Pay");
  await click(p, "D-Mart");
  await click(p, "Review payment");
  await click(p, "Wait 24 hours");
  await click(p, "Simulate 24 hours");
  await expect(p.locator(".scroll")).toContainText("Ready to reconsider");
  await click(p, "All studio tools");
  await tool(p, "Merchant copilot");
  await click(p, "Which campaign should I run this week?");
  await click(p, "Approve & Launch Campaign");
  await click(p, "View as Arjun");
  await expect(p.locator(".scroll")).toContainText("Come back this week");
});
test("studio incoming rules and cafe", async ({ page: p }) => {
  await tool(p, "Pocket Rules");
  await p.getByRole("checkbox").first().check();
  await p.getByRole("checkbox").last().check();
  await click(p, "Open wallet");
  await click(p, "Add Money");
  await p.getByLabel("Amount ₹").fill("1000");
  await click(p, "Preview");
  await p
    .getByLabel("Confirmation code")
    .fill(await p.getByTestId("add-code").innerText());
  await click(p, "Confirm & Apply");
  await click(p, "Approve rule");
  await click(p, "Scan & Pay");
  await click(p, "Bengaluru Cafe");
  await click(p, "Review payment");
  await click(p, "Confirm & Pay ₹250");
  await click(p, "Review round-up");
  await click(p, "Approve rule");
  await click(p, "Home");
  await expect(p.locator(".hero")).toContainText("₹10,750");
});
