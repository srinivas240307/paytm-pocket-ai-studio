import { test, expect, Page } from "@playwright/test";

const stamp = Date.now() % 1e5;
async function register(page: Page, n: number) {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Upi Tester" + n);
  await page
    .getByLabel("Mobile number")
    .fill("8" + String(stamp * 10 + n).padStart(9, "0"));
  await page.getByLabel("Email").fill(`u${stamp}-${n}@example.com`);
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
}

test("onboarding reaches UPI ready without ever asking for a PIN", async ({
  page,
}) => {
  await register(page, 1);
  const upi = page.getByRole("region", { name: "UPI setup" });
  await expect(upi).toContainText("Demo mode");
  await expect(upi).toContainText("Add your date of birth and city");
  await page.getByLabel("Date of birth").fill("2000-01-01");
  await page.getByLabel("City").fill("Bengaluru");
  await page.getByRole("button", { name: "Save profile" }).click();
  await upi.getByRole("checkbox").check();
  await upi.getByRole("button", { name: "Verify this device" }).click();
  await upi.getByLabel("Find my bank account").selectOption("coop");
  await upi.getByRole("button", { name: "Link bank account" }).click();
  await expect(upi.getByRole("alert")).toContainText("not supported");
  await upi.getByLabel("Find my bank account").selectOption("sbi");
  await upi.getByRole("button", { name: "Link bank account" }).click();
  await upi.getByLabel("Choose your UPI ID").fill("tester" + stamp);
  await upi.getByRole("button", { name: "Create UPI ID" }).click();
  await upi.getByRole("button", { name: "Set UPI PIN with provider" }).click();
  await expect(upi.locator(".providerFlow input")).toHaveCount(0);
  await upi.getByRole("button", { name: /Finish simulated/ }).click();
  await expect(upi.getByRole("status")).toHaveText("UPI ready (demo)");
  await page.reload();
  await expect(upi).toContainText("Ready (demo)");

  // A PIN is refused, and an unbound browser cannot change the setup.
  const send = await page.request.post("/api/upi", {
    data: { step: "pin", pin: "1234" },
  });
  expect(send.status()).toBe(400);
  await page.context().clearCookies({ name: "pocket_device" });
  const unbound = await page.request.post("/api/upi", {
    data: { step: "primary", bank: "sbi" },
  });
  expect(unbound.status()).toBe(403);
});

test("UPI ids are unique and the API needs a login", async ({ browser }) => {
  const guest = await (await browser.newContext()).newPage();
  expect((await guest.request.get("/api/upi")).status()).toBe(401);
  const make = async (n: number) => {
    const page = await (await browser.newContext()).newPage();
    await register(page, n);
    await page.request.patch("/api/profile", {
      data: { name: "Upi Tester", dob: "2000-01-01", city: "Pune" },
    });
    const post = (data: object) => page.request.post("/api/upi", { data });
    await post({ step: "device", consent: true });
    await post({ step: "link", bank: "hdfc" });
    return post;
  };
  const a = await make(2),
    b = await make(3);
  expect((await a({ step: "vpa", name: "same" + stamp })).status()).toBe(200);
  expect((await b({ step: "vpa", name: "same" + stamp })).status()).toBe(409);
});
