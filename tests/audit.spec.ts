import { test, expect } from "@playwright/test";
for (const width of [360, 390, 1363]) {
  test("simulation notice and CSP at width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() =>
      document.addEventListener("securitypolicyviolation", (e) =>
        console.error("CSP blocked", e.violatedDirective),
      ),
    );
    page.on("console", (msg) => {
      if (msg.text().includes("CSP blocked")) errors.push(msg.text());
    });
    const nonces = new Set();
    for (const route of ["/", "/login", "/signup", "/forgot"]) {
      const res = await page.goto(route);
      const csp = res?.headers()["content-security-policy"] || "";
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("strict-dynamic");
      nonces.add(csp.match(/nonce-([^']+)/)?.[1]);
      await expect(
        page.getByRole("note").filter({ hasText: "Simulated wallet" }),
      ).toBeInViewport();
      if (route === "/") await expect(page.locator(".hero h1")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    expect(nonces.size).toBe(4);
    expect(errors).toEqual([]);
  });
}
test("declining a raw question keeps it on the device", async ({ page }) => {
  let count = 0;
  await page.route("**/api/guide", (r) => {
    count++;
    return r.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Ramya AI" }).last().click();
  const input = page.getByLabel("Ask Ramya AI");
  await input.fill("How does Paytm work?");
  const dialog = page.waitForEvent("dialog");
  const press = input.press("Enter");
  await (await dialog).dismiss();
  await press;
  await expect(input).toHaveValue("How does Paytm work?");
  expect(count).toBe(0);
});
