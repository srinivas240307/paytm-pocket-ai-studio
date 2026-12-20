import { test, expect, Page } from "@playwright/test";

const stamp = Date.now() % 1e8;
async function register(page: Page, n: number) {
  const mobile = "7" + String(stamp * 10 + n).padStart(9, "0");
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Otp Tester");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByLabel("Email").fill(`o${stamp}-${n}@example.com`);
  await page.getByLabel("Password").fill("passw0rd!");
  await page.getByRole("button", { name: "Send verification codes" }).click();
  for (const channel of ["email", "mobile"]) {
    const sample = await page.getByTestId("sample-" + channel).innerText();
    await page
      .getByLabel(new RegExp(channel + " code", "i"))
      .fill(sample.slice(-6));
    await page.getByRole("button", { name: "Verify " + channel }).click();
  }
  await page.waitForURL("**/account");
  await page.context().clearCookies();
  return mobile;
}

test("number only: the simulated code fills itself and signs in", async ({
  page,
}) => {
  const mobile = await register(page, 1);
  await page.goto("/login");
  await page.getByLabel("Mobile number or email").fill(mobile);
  await page.getByRole("button", { name: "Log in with OTP" }).click();
  await page.waitForURL("**/login/otp");
  await expect(page.getByLabel("Mobile number")).toHaveValue(mobile);
  await page.getByRole("button", { name: "Get OTP" }).click();
  await page.waitForURL("**/account");
});

test("a real SMS code is taken from the phone through WebOTP", async ({
  page,
}) => {
  const mobile = await register(page, 2);
  let code = "";
  // Behave like real delivery: the response carries no code.
  await page.route("**/api/auth/otp", async (route) => {
    const response = await route.fetch(),
      { simulated, ...rest } = await response.json();
    code = simulated.mobile;
    await route.fulfill({ response, json: rest });
  });
  await page.exposeFunction("sms", () => code);
  await page.addInitScript(() => {
    const w = window as unknown as {
      OTPCredential: unknown;
      sms: () => Promise<string>;
    };
    w.OTPCredential = class {};
    navigator.credentials.get = async () =>
      ({ code: await w.sms() }) as unknown as Credential;
  });
  await page.goto("/login/otp");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Get OTP" }).click();
  await page.waitForURL("**/account");
});
