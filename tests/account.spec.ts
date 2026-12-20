import { test, expect, Page } from "@playwright/test";

const stamp = Date.now() % 1e5;
async function register(page: Page, n: number) {
  const mobile = "9" + String(stamp * 10 + n).padStart(9, "0");
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Meera Test" + n);
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByLabel("Email").fill(`m${stamp}-${n}@example.com`);
  await page.getByLabel("Password").fill("passw0rd!");
  await page.getByRole("button", { name: "Send verification codes" }).click();
  for (const [channel, name] of [
    ["email", "Email"],
    ["mobile", "Mobile"],
  ]) {
    const sample = await page.getByTestId("sample-" + channel).innerText();
    await page.getByLabel(name + " code").fill(sample.slice(-6));
    await page.getByRole("button", { name: "Verify " + channel }).click();
  }
  await page.waitForURL("**/account");
  return mobile;
}
const balance = (page: Page) => page.locator(".hero h1");

test("sign up, save a payment, log out and log in again", async ({ page }) => {
  const mobile = await register(page, 1);
  await page.getByLabel("City").fill("Bengaluru");
  await page.getByLabel("Date of birth").fill("2000-01-01");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved");
  await expect(page.getByText("62%")).toBeVisible();

  await page.getByRole("link", { name: "Open my wallet" }).click();
  await expect(balance(page)).toContainText("₹10,015");
  await expect(page.locator("button.user")).toContainText("Meera");
  await page.getByRole("button", { name: "Scan & Pay" }).last().click();
  await page.getByRole("button", { name: "Bengaluru Cafe" }).click();
  await page.getByRole("dialog").getByLabel("Amount ₹").fill("250");
  await page.getByRole("button", { name: "Review payment" }).click();
  await page.getByRole("button", { name: /Confirm & Pay/ }).click();
  // A new account has no history, so the first payee gets an extra review.
  await expect(page.getByRole("dialog")).toContainText("New or unknown payee");
  const saved = page.waitForResponse(
    (r) => r.request().postData()?.includes('"k":"Pay"') ?? false,
  );
  await page.getByRole("button", { name: /I checked/ }).click();
  expect((await saved).status()).toBe(200);
  expect(
    await page.evaluate(() => localStorage.getItem("pocket-studio-preview")),
  ).toBeNull();

  await page.goto("/account");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(balance(page)).toContainText("₹10,000");
  await page.goto("/account");
  await page.waitForURL("**/login");
  await page.getByLabel("Mobile number or email").fill(mobile);
  await page.getByLabel("Password").fill("passw0rd!");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL("**/account");
  await page.goto("/");
  await expect(balance(page)).toContainText("₹9,765");
});

test("one user cannot see or forge another's data", async ({ browser }) => {
  const a = await (await browser.newContext()).newPage(),
    b = await (await browser.newContext()).newPage(),
    guest = await (await browser.newContext()).newPage();
  await register(a, 2);
  await register(b, 3);
  const mine = await (await b.request.get("/api/profile")).json();
  expect(mine.name).toBe("Meera Test3");
  expect(JSON.stringify(mine)).not.toContain("Test2");
  for (const url of ["/api/profile", "/api/wallet"])
    expect((await guest.request.get(url)).status()).toBe(401);
  const forged = await b.request.post("/api/wallet", {
    data: { action: { k: "Milestone", id: "MS-100", name: "100", u: "Arjun" } },
  });
  expect(forged.status()).toBe(403);
  const crossSite = await b.request.post("/api/wallet", {
    data: { reset: true },
    headers: { Origin: "https://evil.example" },
  });
  expect(crossSite.status()).toBe(403);
});

test("forgot password sets a new one with a code", async ({ page }) => {
  await register(page, 4);
  await page.context().clearCookies();
  await page.goto("/forgot");
  const email = `m${stamp}-4@example.com`;
  await page.getByLabel("Mobile number or email").fill(email);
  await page.getByRole("button", { name: "Send reset code" }).click();
  await page.getByLabel("New password").fill("another99");
  const sample = await page.getByTestId("sample-email").innerText();
  await page.getByLabel("Email code").fill(sample.slice(-6));
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByRole("status").first()).toContainText("changed");
  await page.goto("/login");
  await page.getByLabel("Mobile number or email").fill(email);
  await page.getByRole("button", { name: "Log in with OTP" }).click();
  const code = await page.getByTestId("sample-email").innerText();
  await page.getByLabel("Email code").fill(code.slice(-6));
  await page.getByRole("button", { name: "Verify email" }).click();
  await page.waitForURL("**/account");
});

test("adding money needs the account password", async ({ page }) => {
  await register(page, 5);
  await page.goto("/");
  await page.getByRole("button", { name: "Add Money" }).click();
  await page.getByRole("dialog").getByLabel("Amount ₹").fill("100");
  await page.getByRole("button", { name: "Preview" }).click();
  const password = page.getByLabel("Your Pocket AI password");
  await password.fill("wrong-pass1");
  await page.getByRole("button", { name: "Confirm & Apply" }).click();
  await expect(page.getByRole("alert")).toContainText("Incorrect password");
  await password.fill("passw0rd!");
  await page.getByRole("button", { name: "Confirm & Apply" }).click();
  await expect(balance(page)).toContainText("₹10,105");
});

test("a signed-in transfer needs the password and is saved", async ({
  page,
}) => {
  await register(page, 6);
  await page.goto("/");
  await page.getByRole("button", { name: "Send Money" }).click();
  await page.getByRole("button", { name: /Priya/ }).first().click();
  await page.getByRole("button", { name: "Enter amount" }).click();
  for (const k of "100")
    await page.getByRole("button", { name: k, exact: true }).click();
  await page.getByRole("button", { name: "Review payment" }).click();
  const password = page.getByLabel("Your Pocket AI password");
  await password.fill("wrong-pass1");
  await page.getByRole("button", { name: "Confirm demo payment" }).click();
  await expect(page.getByText("Incorrect password").first()).toBeVisible();
  await password.fill("passw0rd!");
  await page.getByRole("button", { name: "Confirm demo payment" }).click();
  await expect(page.locator(".result h3")).toContainText("successful");
  await page.reload();
  // ₹10,000 + ₹5 sign-up reward − ₹100
  await expect(balance(page)).toContainText("₹9,905");
});
