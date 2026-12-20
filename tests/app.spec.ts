import { test, expect, Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const see = (p: Page, t: string) =>
  expect(p.getByText(t, { exact: false }).first()).toBeVisible();
async function shop(p: Page, name = "Bengaluru Cafe") {
  await click(p, "Scan & Pay");
  await click(p, name);
  await click(p, "Review payment");
}
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("console", (m) => {
    if (m.type() === "error") throw Error(m.text().slice(0, 200));
  });
  await p.goto("/");
  await see(p, "₹10,000");
});
test("payment", async ({ page: p }) => {
  await shop(p);
  await see(p, "merchant-funded reward");
  await p.screenshot({ path: "screenshots/payment.png" });
  await click(p, "Confirm & Pay ₹250");
  await see(p, "Payment successful");
  await see(p, "₹100");
  const download = p.waitForEvent("download");
  await p.getByText("Download receipt").click();
  expect((await download).suggestedFilename()).toContain("PA-");
  await click(p, "Done");
  await p.reload();
  await see(p, "₹9,750");
  await shop(p);
  await click(p, "Confirm & Pay ₹250");
  await see(p, "Duplicate blocked");
  await click(p, "Close");
  await click(p, "Activity");
  await p.getByText("Bengaluru Cafe").first().click();
  await click(p, "Refund Transaction");
  await click(p, "Home");
  await see(p, "₹10,000");
});
test("warning", async ({ page: p }) => {
  for (const name of [
    "Create a Savings Goal",
    "Adjust My Budget",
    "Remind Me Next Month",
    "Review Payment Options",
  ]) {
    await shop(p, "D-Mart");
    await see(p, "shopping budget by ₹1,000");
    await p.screenshot({ path: "screenshots/alert.png" });
    await click(p, name);
    if (name.startsWith("Create")) await click(p, "Save goal");
    if (name.startsWith("Adjust")) {
      await click(p, "Preview transfer");
      await click(p, "Close");
    }
    if (name.startsWith("Remind")) await click(p, "Close");
    if (name.startsWith("Review")) {
      await click(p, "Preview split");
      await click(p, "Confirm & Pay ₹2,500");
      await click(p, "I checked · Confirm payment");
      await see(p, "Payment successful");
    }
  }
});
test("tour", async ({ page: p }) => {
  await click(p, "Menu");
  await click(p, "Launch Demo");
  await click(p, "Next");
  await click(p, "Confirm & Apply");
  await click(p, "Next");
  await click(p, "Next");
  await click(p, "Confirm & Pay ₹250");
  const reference = (await p.locator("pre").innerText()).split("\n")[3];
  await click(p, "Next");
  await see(p, "1/5");
  await click(p, "Next");
  await click(p, "Next");
  await click(p, "Review Payment Options");
  await click(p, "Cancel");
  await click(p, "Next");
  await see(p, "Today’s collections");
  await see(p, reference);
  await p.screenshot({ path: "screenshots/merchant.png" });
  await click(p, "Next");
  await click(p, "Financial Growth");
  await click(p, "Next");
  await see(p, "Hypothetical");
  for (let i = 0; i < 9; i++) await click(p, "Previous");
  await click(p, "Restart Demo");
  await click(p, "Skip");
  await see(p, "₹10,000");
});
test("profiles", async ({ page: p }) => {
  await click(p, "A");
  await click(p, "Ramesh · Merchant");
  await click(p, "Create Campaign");
  await click(p, "View as Arjun");
  await see(p, "Lunch club");
  await click(p, "Menu");
  await click(p, "Family Wallet");
  await click(p, "Request funds");
  await click(p, "Parent view");
  await click(p, "Approve");
  await click(p, "Confirm allowance");
  await click(p, "Menu");
  await click(p, "Platform");
  await click(p, "Confirm ₹1,250 split");
  await click(p, "Confirm batch");
  await see(p, "Paid");
});
test("coach and discovery", async ({ page: p }) => {
  await click(p, "Ramya AI");
  await click(p, "Help me save ₹2,000 next month.");
  await click(p, "Apply Plan");
  await click(p, "Menu");
  await click(p, "Financial Growth");
  await p.getByRole("checkbox").first().check();
  await see(p, "Reserve balance");
  await p.getByRole("checkbox").first().uncheck();
  await click(p, "Menu");
  await click(p, "Analytics");
  await see(p, "Monthly expenditure");
});
test("sizes", async ({ page: p }) => {
  for (const width of [1440, 768, 390, 360]) {
    await p.setViewportSize({ width, height: 900 });
    for (const mode of ["Dark", "Light"]) {
      await p.screenshot({
        animations: "disabled",
        path:
          "screenshots/home-" +
          width +
          (mode === "Dark" ? "Light" : "Dark") +
          ".png",
      });
      expect(await p.evaluate(() => document.body.scrollWidth)).toBe(width);
      await click(p, "Switch to " + mode.toLowerCase() + " mode");
    }
  }
});
test("failed retry and reset", async ({ page: p }) => {
  await click(p, "Menu");
  await click(p, "Failure Lab");
  await click(p, "Fail next payment");
  await shop(p);
  await click(p, "Confirm & Pay ₹250");
  await click(p, "Retry");
  await see(p, "Payment successful");
  await click(p, "Done");
  await click(p, "Menu");
  await click(p, "Reset Demo State");
  await click(p, "Reset All Data");
  await see(p, "₹10,000");
  await p.evaluate(() => localStorage.setItem("pocket-v2", "invalid"));
  await p.reload();
  await see(p, "₹10,000");
});
test("forecasts, monitor and sliders", async ({ page: p }) => {
  await click(p, "What If");
  await see(p, "₹7,500");
  await see(p, "₹225");
  await shop(p);
  await click(p, "Confirm & Pay ₹250");
  await click(p, "Done");
  await click(p, "Home");
  await click(p, "What If");
  await see(p, "₹212.50");
  await click(p, "Menu");
  await click(p, "Judge's Demo & Architecture");
  await click(p, "Try to break it");
  await see(p, "Double refund");
  await click(p, "Business Impact");
  await p.getByRole("slider").first().fill("70");
  await see(p, "B 7,000");
});
test("offline localized coach and payments", async ({ page: p }) => {
  test.setTimeout(75000);
  await p.context().setOffline(true);
  for (const lang of [1, 2, 3, 0]) {
    await p.getByLabel("Language").selectOption(String(lang));
    await p.locator("nav button").nth(3).click();
    for (let n = 0; n < 8; n++) {
      const count = await p
        .getByText("Smart Rule Engine (Demo)", { exact: true })
        .count();
      await p.locator(".scroll > button.alt").nth(n).click();
      await expect(
        p.getByText("Smart Rule Engine (Demo)", { exact: true }),
      ).toHaveCount(count + 1);
    }
    await p.locator("nav button").nth(2).click();
    await click(p, "Bengaluru Cafe");
    await p.getByRole("dialog").locator(".btn").click();
    await see(p, "₹2,750");
    await click(p, "Close");
  }
});
test("transfer, settings and top-up", async ({ page: p }) => {
  await click(p, "Add Money");
  await p.getByLabel("Amount ₹").fill("100.50");
  await click(p, "Preview");
  await p
    .getByLabel("Confirmation code")
    .fill(await p.getByTestId("add-code").innerText());
  await click(p, "Confirm & Apply");
  await see(p, "₹10,100.50");
  await click(p, "Send Money");
  await p.getByLabel("Search name, mobile or UPI ID").fill("Priya");
  await p.getByRole("button", { name: /Priya/ }).click();
  await click(p, "Enter amount");
  for (const k of "50") await click(p, k);
  await click(p, "Review payment");
  await p
    .getByLabel("Confirmation code")
    .fill(await p.getByTestId("send-code").innerText());
  await click(p, "Confirm demo payment");
  await see(p, "Demo payment successful");
  await click(p, "Home");
  await see(p, "₹10,050.50");
  await click(p, "Pockets");
  await click(p, "Create pocket");
  await p.getByLabel("Pocket name").fill("Holiday");
  await click(p, "Create");
  await p.getByText("Holiday").first().click();
  await click(p, "Transfer");
  await p.getByLabel("Amount ₹").fill("10");
  await click(p, "Preview");
  await click(p, "Confirm & Apply");
  await see(p, "₹10,050.50");
  await click(p, "Home");
  await click(p, "Menu");
  await click(p, "Simple mode");
  await click(p, "Close");
  await see(p, "Smart Pockets");
});
test("theme persistence and RBI restrictions", async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await click(p, "Switch to dark mode");
  await p.reload();
  await expect(
    p.getByRole("button", { name: "Switch to light mode" }),
  ).toBeVisible();
  await click(p, "RBI wallet limits");
  await see(p, "₹2,00,000");
  await click(p, "Simulate small PPI");
  await click(p, "Send Money");
  await p.getByRole("button", { name: /Priya/ }).click();
  await click(p, "Enter amount");
  for (const k of "100") await click(p, k);
  await click(p, "Review payment");
  await p
    .getByLabel("Confirmation code")
    .fill(await p.getByTestId("send-code").innerText());
  await click(p, "Confirm demo payment");
  await see(p, "Sending money is blocked");
  await click(p, "Home");
  await click(p, "RBI wallet limits");
  await see(p, "₹1,20,000");
  await click(p, "Simulate full KYC");
  await click(p, "Switch to light mode");
});
test("live limit preview is non-mutating", async ({ page: p }) => {
  await click(p, "RBI wallet limits");
  await click(p, "Transfers");
  await p.getByRole("slider").fill("1100000");
  await see(p, "Blocked");
  await p.screenshot({
    path: "screenshots/limits.png",
    animations: "disabled",
  });
  await click(p, "Close");
  await see(p, "₹10,000");
  await click(p, "RBI wallet limits");
  await click(p, "Simulate small PPI");
  await click(p, "RBI wallet limits");
  await click(p, "Monthly load");
  await see(p, "100%");
});
