import { test, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";

const uri = "upi://pay?pa=teststall@okbank&pn=Test%20Stall";

test("camera reads a UPI QR and offers the phone's UPI app", async ({
  page,
}) => {
  const svg = renderToStaticMarkup(
    createElement(QRCodeSVG, { value: uri, size: 400, marginSize: 4 }),
  );
  // Stand in for the camera with a video stream of the QR.
  await page.addInitScript(
    (markup) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const img = new Image();
        img.src = "data:image/svg+xml," + encodeURIComponent(markup);
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 400;
        const draw = () => canvas.getContext("2d")!.drawImage(img, 0, 0);
        draw();
        setInterval(draw, 100);
        return canvas.captureStream(10);
      };
    },
    svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Scan & Pay" }).last().click();
  // Redirected to the amount step with the recipient filled in.
  await expect(page.getByText("Paying Test Stall")).toBeVisible();
  for (const k of "25")
    await page.getByRole("button", { name: k, exact: true }).click();
  await page.getByRole("button", { name: "Review payment" }).click();
  await expect(page.locator(".send")).toContainText("teststall@okbank");
  await expect(page.locator(".send")).toContainText("Personal");
  await expect(
    page.getByRole("link", { name: "Open UPI app" }),
  ).toHaveAttribute("href", uri + "&am=25.00&cu=INR");
});
