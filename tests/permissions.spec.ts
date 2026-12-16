import { test, expect, Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const see = (p: Page, t: string) =>
  expect(p.getByText(t, { exact: false }).first()).toBeVisible();
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("/");
  await see(p, "₹10,000");
});
test("mandate block, manual exit, execution and revoke", async ({
  page: p,
}) => {
  await click(p, "Mandates");
  await click(p, "Grant mandate");
  await click(p, "Run agent payment");
  await see(p, "Exceeds ₹200");
  await click(p, "Review manually");
  await click(p, "Close");
  await p.getByLabel("Purchase ₹").fill("150");
  await click(p, "Run agent payment");
  await see(p, "Payment successful");
  await click(p, "Done");
  await p.screenshot({ path: "screenshots/mandate.png" });
  await click(p, "Revoke Mandate");
  await click(p, "Run agent payment");
  await see(p, "Permission revoked");
  await click(p, "AI Action Log");
  await see(p, "EXECUTED_VIA_MANDATE");
  await click(p, "Home");
  await see(p, "₹9,850");
});
test("voice, urgent and unknown QR extra review", async ({ page: p }) => {
  await click(p, "Scan & Pay");
  await click(p, "Voice to confirm");
  await click(p, "తెలుగు");
  await p.getByRole("button", { name: /బెంగళూరు/ }).click();
  await see(p, "Voice parsed intent only");
  await p.screenshot({ path: "screenshots/voice.png" });
  await click(p, "Close");
  await click(p, "Home");
  await see(p, "₹10,000");
  await click(p, "Scan & Pay");
  await click(p, "Try interoperable QR");
  await p.getByLabel("Amount ₹").fill("100");
  await p
    .getByRole("combobox", { name: "Pocket", exact: true })
    .selectOption("Food");
  await p.getByLabel("Simulate urgent QR").check();
  await click(p, "Review payment");
  await click(p, "Confirm & Pay ₹100");
  await expect(p.getByRole("dialog")).toContainText("Urgent or high-pressure");
  await expect(p.getByRole("dialog")).toContainText("New or unknown");
  await click(p, "Cancel payment");
  await click(p, "Home");
  await see(p, "₹10,000");
});
test("circle exception declined", async ({ page: p }) => {
  await click(p, "Pocket Circle");
  await click(p, "Parent view");
  await click(p, "Allow delegated spending");
  await click(p, "Switch to Arjun");
  await click(p, "Attempt delegated payment");
  await click(p, "Ask Parent");
  await click(p, "Parent view");
  await click(p, "Decline request");
  await click(p, "AI Action Log");
  await see(p, "Parent declined");
  await click(p, "Home");
  await see(p, "₹27,000");
});
test("consent receipt, revocation, reserve", async ({ page: p }) => {
  await click(p, "Compliance & Consent");
  await p.getByLabel("Merchant offer personalisation").check();
  const download = p.waitForEvent("download");
  await p.getByText("Download consent receipt").click();
  expect((await download).suggestedFilename()).toBe("pocket-consent.json");
  await click(p, "Home");
  await see(p, "Your merchant picks");
  await click(p, "Compliance & Consent");
  await p.getByLabel("Merchant offer personalisation").uncheck();
  await click(p, "Home");
  await expect(p.getByText("Your merchant picks")).toHaveCount(0);
  await click(p, "Why? ↗");
  await click(p, "Manage subscriptions");
  await click(p, "Reserve ₹499");
  await click(p, "Home");
  await see(p, "₹325.05");
});
