import { NextRequest } from "next/server";
import {
  AuthError,
  confirmPassword,
  resetWallet,
  saveWallet,
  sessionUser,
  view,
  wallet,
} from "../../../server/auth";
import { apply } from "../../../engine/walletEngine";
import { body, COOKIE, handle, json, requireUser } from "../../../server/http";

export const GET = (req: NextRequest) =>
  handle(() => {
    const user = requireUser(req),
      { name, profile } = view(user);
    return json({ state: wallet(user), name, language: profile.language });
  });

// The server replays each action with the same ledger rules as the browser.
export const POST = (req: NextRequest) =>
  handle(async () => {
    const who = requireUser(req);
    const { action, reset, password } = await body(req);
    if (["Add", "Send", "BankSend"].includes(action?.k))
      await confirmPassword(who, password);
    // Read after the await so no other request can slip in before the write.
    const user = sessionUser(req.cookies.get(COOKIE)?.value)!;
    if (reset === true) {
      resetWallet(user.id);
      return json({ ok: true });
    }
    const s = wallet(user);
    if (action?.k === "Milestone") throw new AuthError("Not allowed", 403);
    if (action?.version !== s.log.length && action?.k !== "Agent")
      throw new AuthError("Wallet changed elsewhere. Reloaded.", 409);
    if (s.log.length > 5000)
      throw new AuthError("History is full. Reset the wallet.", 413);
    let next;
    try {
      next = apply(s, action);
    } catch (e) {
      throw new AuthError((e as Error).message, 409);
    }
    saveWallet(user.id, next);
    return json({ ok: true, entries: next.log.length });
  });
