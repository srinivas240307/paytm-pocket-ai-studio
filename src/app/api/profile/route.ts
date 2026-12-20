import { atomic } from "../../../server/db";
import { NextRequest } from "next/server";
import { changeContact, updateProfile, view } from "../../../server/auth";
import { body, handle, ipLimit, json, requireUser } from "../../../server/http";

const fresh = async (req: NextRequest) => json(view(await requireUser(req)));

export const GET = (req: NextRequest) =>
  handle(async () => json(view(await requireUser(req))));

export const PATCH = (req: NextRequest) =>
  handle(async () => {
    const data = await body(req);
    return atomic(async () => {
      await updateProfile(await requireUser(req), data);
      return fresh(req);
    });
  });

// Starts a contact change: password now, then a code sent to the new contact.
export const POST = (req: NextRequest) =>
  handle(async () => {
    const user = await requireUser(req),
      data = await body(req);
    await ipLimit(req);
    return json(await changeContact(user, data));
  });
