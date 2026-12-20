import { NextRequest } from "next/server";
import {
  changeContact,
  sessionUser,
  updateProfile,
  view,
} from "../../../server/auth";
import {
  body,
  COOKIE,
  handle,
  ipLimit,
  json,
  requireUser,
} from "../../../server/http";

const fresh = (req: NextRequest) =>
  json(view(sessionUser(req.cookies.get(COOKIE)?.value)!));

export const GET = (req: NextRequest) =>
  handle(() => json(view(requireUser(req))));

export const PATCH = (req: NextRequest) =>
  handle(async () => {
    updateProfile(requireUser(req), await body(req));
    return fresh(req);
  });

// Starts a contact change: password now, then a code sent to the new contact.
export const POST = (req: NextRequest) =>
  handle(async () => {
    const user = requireUser(req),
      data = await body(req);
    ipLimit(req);
    return json(await changeContact(user, data));
  });
