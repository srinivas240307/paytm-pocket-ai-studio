import { NextRequest } from "next/server";
import {
  AuthError,
  logout,
  otpStart,
  passwordLogin,
  resend,
  signup,
  verify,
} from "../../../../server/auth";
import {
  body,
  COOKIE,
  currentUser,
  handle,
  ipLimit,
  json,
  signIn,
  signOut,
} from "../../../../server/http";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  return handle(async () => {
    const data = await body(req);
    if (action === "logout") {
      await logout(req.cookies.get(COOKIE)?.value);
      return signOut(json({ ok: true }));
    }
    await ipLimit(req);
    switch (action) {
      case "signup":
        return json(await signup(data));
      case "otp":
        return json(await otpStart("login", data));
      case "forgot":
        return json(await otpStart("reset", data));
      case "resend":
        return json(await resend(data));
      case "login":
        return signIn(json({ done: true }), await passwordLogin(data));
      case "verify": {
        const { token, ...result } = await verify(data, await currentUser(req));
        return token ? signIn(json(result), token) : json(result);
      }
    }
    throw new AuthError("Unknown action", 404);
  });
}
