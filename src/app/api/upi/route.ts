import { atomic } from "../../../server/db";
import { NextRequest } from "next/server";
import { AuthError } from "../../../server/auth";
import { upiStep, upiView } from "../../../server/upi";
import { body, handle, json, requireUser } from "../../../server/http";

const DEVICE = "pocket_device";

export const GET = (req: NextRequest) =>
  handle(async () =>
    json(await upiView(await requireUser(req), req.cookies.get(DEVICE)?.value)),
  );

export const POST = (req: NextRequest) =>
  handle(async () => {
    const data = await body(req);
    // UPI credentials must never reach this server.
    if ("pin" in data || "otp" in data || "password" in data)
      throw new AuthError("Never send a PIN, OTP or password here");
    return atomic(async () => {
      const user = await requireUser(req);
      const old = req.cookies.get(DEVICE)?.value;
      const { token } = await upiStep(user, data, old);
      const res = json(await upiView(user, token || old));
      if (token)
        res.cookies.set(DEVICE, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 180 * 86400,
        });
      return res;
    });
  });
