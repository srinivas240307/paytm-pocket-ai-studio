import { test, expect } from "@playwright/test";

test("the guide follows the screen, streams an answer and can be hidden", async ({
  page,
}) => {
  let sent: { page?: string; summary?: string } = {};
  // Stubbed: the suite must not call Google.
  await page.route("**/api/guide", (route) => {
    sent = route.request().postDataJSON();
    route.fulfill({ contentType: "text/plain", body: "Tap a pocket." });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Pockets" }).last().click();
  await page.getByRole("button", { name: "Guide", exact: true }).click();
  const guide = page.getByRole("dialog", { name: "AI guide" });
  await expect(guide).toContainText("AI guide · Pockets");
  page.once("dialog", (d) => d.accept());
  await guide
    .getByRole("button", { name: "Walk me through this page" })
    .click();
  await expect(guide).toContainText("Tap a pocket.");
  expect(sent).toMatchObject({ page: "Pockets", summary: "" });
  await guide.getByRole("button", { name: /Hide guide/ }).click();
  await page.reload();
  await expect(page.locator(".hero h1")).toBeVisible();
  await expect(page.locator(".guideButton")).toHaveCount(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Show AI guide" }).click();
  await expect(page.locator(".guideButton")).toHaveCount(1);
});

test("the guide rejects empty and cross-site requests", async ({ request }) => {
  expect((await request.post("/api/guide", { data: {} })).status()).toBe(400);
  const res = await request.post("/api/guide", {
    data: { question: "hi" },
    headers: { Origin: "https://evil.example" },
  });
  expect(res.status()).toBe(403);
});
