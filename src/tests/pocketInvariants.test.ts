import { test, expect } from "vitest";
import { seed, day, State, shops, total, people } from "../data/seedData";
import { apply, balance, Action } from "../engine/walletEngine";
import { monitor } from "../engine/invariants";
import { stats } from "../engine/safeToSpend";
import {
  usage,
  commands,
  personalised,
  receipt,
  pendingRequests,
  friction,
} from "../engine/mandateEngine";
const u = "Arjun",
  s = seed(),
  permission = {
    pocket: "Food",
    categories: ["Food"],
    expires: s.t + 2 * day,
    cap: 20000,
  };
function act(z: State, a: Omit<Action, "id" | "u"> & { u?: string }) {
  const next = apply(z, { u, id: "case-" + z.log.length, ...a });
  expect(Object.values(monitor(next)).every(Boolean)).toBe(true);
  return next;
}
const granted = act(s, { k: "Grant", permission }),
  ref = granted.log.at(-1)!.id;
const pay = { k: "Agent" as const, ref, x: 15000, name: shops[0] };
const all = (z: State) => Object.keys(z.meta).map((q) => balance(z, q));
test("every rejection records reason and leaves all funds unchanged", () => {
  for (const [z, a, why] of [
    [granted, { ...pay, x: 25000 }, "daily"],
    [
      act(granted, { k: "Edit", name: "Food", meta: { lock: true } }),
      pay,
      "locked",
    ],
    [act(granted, { k: "Time", x: day * 2 }), pay, "expired"],
    [act(granted, { k: "Revoke", ref }), pay, "revoked"],
    [granted, { ...pay, name: shops[1] }, "category"],
  ] as const) {
    const next = act(z, a);
    expect(next.log.at(-1)?.audit?.type).toBe("BLOCKED");
    expect(next.log.at(-1)?.audit?.reason).toContain(why);
    expect(all(next)).toEqual(all(z));
  }
  expect(() =>
    act(s, { k: "Grant", permission: { ...permission, pocket: "Emergency" } }),
  ).toThrow();
});
test("daily usage resets at exactly midnight IST", () => {
  const paid = act(granted, pay);
  expect(paid.log.at(-1)?.audit?.type).toBe("EXECUTED_VIA_MANDATE");
  const before = act(paid, { k: "Time", x: 13 * 3600000 - 1 });
  expect(usage(before, ref)).toBe(15000);
  expect(act(before, pay).log.at(-1)?.audit?.type).toBe("BLOCKED");
  const next = act(before, { k: "Time", x: 1 });
  expect(usage(next, ref)).toBe(0);
  expect(usage(act(next, pay), ref)).toBe(15000);
});
test("voice only proposes in all languages", () => {
  for (const name of commands) {
    const next = act(s, { k: "Voice", name });
    expect(all(next)).toEqual(all(s));
    expect(next.log.at(-1)?.audit?.type).toBe("PROPOSED");
  }
});
test("reserved subscription reduces today and remains excluded after rollover", () => {
  const z = act(s, { k: "Reserve", name: "Study pass", x: 49900 });
  expect(stats(z, u)).toMatchObject({
    free: 650100,
    left: 32505,
    subscriptions: 49900,
  });
  expect(stats(act(z, { k: "Time", x: day }), u).left).toBe(
    Math.floor(650100 / 19),
  );
});
test("over-cap delegation, ask, decline and single approval", () => {
  const parent = "Sunita",
    g = act(s, {
      k: "Grant",
      u: parent,
      permission: { ...permission, member: u },
    }),
    q = { ref: g.log.at(-1)!.id, name: shops[0], x: 25000 };
  const blocked = act(g, { k: "Circle", ...q });
  expect(blocked.log.at(-1)?.audit?.type).toBe("BLOCKED");
  const asked = act(blocked, { k: "AskParent", ...q }),
    ref = pendingRequests(asked)[0].id;
  const denied = act(asked, { k: "Deny", u: parent, ref });
  expect(all(denied)).toEqual(all(s));
  expect(pendingRequests(denied)).toHaveLength(0);
  expect(denied.log.at(-1)?.audit?.reason).toContain("declined");
  const approved = act(asked, { k: "ParentPay", u: parent, ref });
  expect(balance(approved, parent).Food).toBe(375000);
  expect(() => act(approved, { k: "ParentPay", u: parent, ref })).toThrow();
});
test("revocation hides offers preserving auditable history", () => {
  const a = act(granted, { k: "Preference", name: "offers", flag: true }),
    b = act(a, { k: "Preference", name: "offers", flag: false });
  expect(personalised(a, u)).toBe(true);
  expect(personalised(b, u)).toBe(false);
  expect(b.log.slice(0, -1)).toEqual(a.log);
  expect(receipt(b, u).history).toHaveLength(2);
});
test("ledger reconciles across permissions, attempts and manual refunds", () => {
  const paid = act(granted, pay),
    refund = act(paid, { k: "Refund", ref: paid.log.at(-1)!.id });
  for (const z of [s, granted, paid, refund])
    for (const q of people)
      expect(total(balance(z, q))).toBe(
        z.log.filter((e) => e.u === q).reduce((a, e) => a + e.principal, 0),
      );
});
test("unknown, outlier and pressure each require extra review", () => {
  for (const [name, x, urgent] of [
    ["Other", 25000, false],
    [shops[0], 90000, false],
    [shops[0], 25000, true],
  ] as const) {
    const a = { k: "Pay" as const, x, name, urgent, parts: { Food: x } };
    expect(friction(s, u, name, x, urgent)).not.toHaveLength(0);
    expect(() => act(s, a)).toThrow(/again/);
    expect(balance(act(s, { ...a, reviewed: true }), u).Food).toBe(300000 - x);
  }
});

import { forecast } from "../engine/forecast";
test("forecast needs consent, respects locks and conserves principal", () => {
  const z = seed();
  expect(forecast(z, u)).toEqual([]);
  z.prefs[u + "forecast"] = true;
  const { p, amount, expected } = forecast(z, u)[0];
  expect(amount).toBeGreaterThan(0);
  expect(amount * 2 + expected).toBeLessThanOrEqual(balance(z, u)[p]);
  const next = apply(z, {
    u,
    id: "save-model",
    k: "Move",
    parts: { [p]: -amount, Savings: amount },
  });
  expect(total(balance(next, u))).toBe(total(balance(z, u)));
  z.meta[u][p] = { lock: true };
  expect(forecast(z, u).some((x) => x.p === p)).toBe(false);
  z.prefs[u + "forecast"] = false;
  expect(forecast(z, u)).toEqual([]);
});
