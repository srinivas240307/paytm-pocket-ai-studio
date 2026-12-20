import { test, expect, Page } from "@playwright/test";

const tap = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function start(p: Page) {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await tap(p, "Send Money");
  return errors;
}
async function amountAndReview(p: Page, amount: string) {
  await tap(p, "Enter amount");
  for (const k of amount) await tap(p, k);
  await tap(p, "Review payment");
}
async function confirm(p: Page) {
  await p
    .getByLabel("Confirmation code")
    .fill(await p.getByTestId("send-code").innerText());
  await tap(p, "Confirm demo payment");
}
const status = (p: Page) => p.locator(".result h3");
async function walletBalance(p: Page) {
  await tap(p, "← Back");
  await tap(p, "← Back");
  await tap(p, "Check Balance");
  return p.locator(".send");
}

test("UPI ID: failure and pending move nothing until completed once", async ({
  page: p,
}) => {
  const errors = await start(p);
  await p.getByLabel("Search name, mobile or UPI ID").fill("teststall@okbank");
  await tap(p, /teststall/);
  await amountAndReview(p, "200");
  await expect(p.getByRole("link", { name: "Open UPI app" })).toHaveAttribute(
    "href",
    /pa=teststall@okbank.*am=200\.00&cu=INR/,
  );
  await p.getByLabel("Demo result").selectOption("Failure");
  await tap(p, "Confirm demo payment");
  await expect(status(p)).toContainText("failed");
  await tap(p, "Repeat payment");
  await amountAndReview(p, "");
  await p.getByLabel("Demo result").selectOption("Pending");
  await confirm(p);
  await expect(status(p)).toContainText("pending");
  await tap(p, "Check status (demo: completes it)");
  await tap(p, "← Back");
  await expect(
    p.locator(".send .link").filter({ hasText: "Success" }),
  ).toHaveCount(1);
  await p.getByLabel("Status").selectOption("Failed");
  await expect(p.locator(".send .link")).toHaveCount(1);
  await tap(p, "← Back");
  await tap(p, "Check Balance");
  await expect(p.locator(".send")).toContainText("₹9,800");
  expect(errors).toEqual([]);
});

test("bank transfer validates input and leaves the wallet alone", async ({
  page: p,
}) => {
  await start(p);
  await tap(p, "Bank Account");
  await p.getByLabel("Account holder name").fill("Asha");
  await p.getByLabel("Account number", { exact: true }).fill("123456789012");
  await p.getByLabel("Re-enter account number").fill("123456789012");
  await p.getByLabel("IFSC").fill("BAD");
  await tap(p, "Continue");
  await expect(p.locator(".send [role=alert]")).toContainText("IFSC");
  await p.getByLabel("IFSC").fill("SBIN0001234");
  await tap(p, "Continue");
  await tap(p, "Add to favourites");
  await tap(p, "Enter amount");
  for (const k of "500") await tap(p, k);
  await p.getByLabel("Pay from").selectOption("Bank");
  await tap(p, "Review payment");
  await confirm(p);
  await expect(p.locator("pre")).toContainText("••••9012");
  await expect(p.locator("pre")).not.toContainText("123456789012");
  await tap(p, "Done");
  await expect(p.getByText("Favourites")).toBeVisible();
  await tap(p, "Check Balance");
  await expect(p.locator(".send")).toContainText("₹49,500");
  await expect(p.locator(".send")).toContainText("₹10,000");
});

test("split, request, QR upload and My QR", async ({ page: p }) => {
  await start(p);
  await tap(p, "Split Expenses");
  await p.getByLabel("Total bill ₹").fill("100");
  await p.getByLabel("Priya").check();
  await p.getByLabel("Ravi").check();
  await expect(p.locator(".send")).toContainText("₹33.34");
  await tap(p, "Send split requests");
  await expect(p.locator(".send .link")).toHaveCount(2);
  await tap(p, "← Back");
  await tap(p, "My QR Code");
  await expect(p.getByText("Demo QR · cannot be paid")).toBeVisible();
  await p.getByLabel("Your real UPI ID (optional)").fill("me@okbank");
  await expect(p.getByText("Receive with your UPI ID")).toBeVisible();
  const png = await p.locator(".qr").screenshot();
  await tap(p, "← Back");
  await tap(p, "Scan / Upload QR");
  await p
    .getByLabel("Upload a QR image")
    .setInputFiles({ name: "qr.png", mimeType: "image/png", buffer: png });
  await expect(p.locator(".send")).toContainText("me@okbank");
});
