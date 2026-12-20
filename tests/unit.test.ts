import { NextRequest } from "next/server";
import { test, expect } from "vitest";
import { seed, day, total } from "../src/data/seedData";
import {
  apply,
  Action,
  balance,
  parse,
  rewards,
} from "../src/engine/walletEngine";
import { stats } from "../src/engine/safeToSpend";
import { monitor, probes } from "../src/engine/invariants";
import { readUpi, readQr, crc16, upiLink } from "../src/engine/upi";
const u = "Arjun",
  a: Action = {
    k: "Pay",
    id: "1",
    name: "Bengaluru Cafe",
    u,
    x: 25000,
    parts: { Food: 25000 },
  },
  s = seed(),
  p = apply(s, a),
  refund: Action = { k: "Refund", id: "2", ref: "1", u };
test("paise", () => {
  expect(parse("10000")).toBe(1e6);
  expect(parse("250.00")).toBe(25000);
  for (const x of ["0", "-3", "1.555", "1e3", "99999999999999999999"])
    expect(() => parse(x)).toThrow();
});
test("forecast and refund", () => {
  expect(stats(s, u, 250000)).toMatchObject({
    left: 35000,
    after: 750000,
    forecast: 22500,
    gap: 250000,
  });
  expect(stats(p, u, 250000)).toMatchObject({
    left: 10000,
    rate: 33750,
    after: 725000,
    forecast: 21250,
  });
  expect(rewards(p, u).due).toBe(1000);
  for (const z of [p, apply(p, { k: "Redeem", id: "3", u })]) {
    const v = apply(z, refund);
    expect(stats(v, u).wallet).toBe(1e6);
    expect(rewards(v, u).due).toBe(0);
    expect(() => apply(v, { ...refund, id: "4" })).toThrow();
  }
});
test("time, replay and failure", () => {
  expect(probes()).not.toContain("Unexpected success");
  expect(() => apply({ ...p, t: p.t + 59000 }, { ...a, id: "b" })).toThrow();
  expect(() =>
    apply({ ...p, t: p.t + 60000 }, { ...a, id: "b" }),
  ).not.toThrow();
  expect(stats({ ...p, t: p.t + day }, u).days).toBe(19);
  expect(stats({ ...p, t: p.t + 20 * day }, u).days).toBe(0);
  expect(balance(apply(apply(s, { ...a, k: "Fail", id: "f" }), a), u)).toEqual(
    balance(p, u),
  );
});
test("random transfers", () => {
  let z = s;
  for (let i = 0; i < 100; i++) {
    const x = Math.floor(Math.random() * 10000) - 5000;
    z = apply(z, {
      u,
      id: "z" + i,
      k: "Move",
      parts: { Food: x, Shopping: -x },
    });
    expect(Object.values(monitor(z)).every(Boolean)).toBe(true);
    expect(total(balance(z, u))).toBe(1e6);
  }
});
import { advise, chips, intent } from "../src/engine/aiAdvisor";
import { POST } from "../src/app/api/coach/route";
test("four language coach chips and proposal version", () => {
  for (let l = 0; l < 4; l++)
    chips.forEach((c, i) => {
      expect(intent(c[l])).toBe(i);
      expect(advise(s, u, l, i).answer).toBeTruthy();
    });
  const rule = advise(s, u, 0, 3).action!;
  expect(() => apply(p, { ...rule, u, id: "plan" })).toThrow(/expired/);
  const saved = apply(s, { ...rule, u, id: "plan" });
  expect(balance(saved, u)).toEqual(balance(s, u));
  const funded = apply(
    { ...saved, t: s.t + 20 * day },
    { k: "Fund", id: "f", u },
  );
  expect(balance(funded, u).Savings).toBe(400000);
  expect(funded.rules.Arjun).toEqual({});
});
test("provider fallback without consent", async () => {
  const res = await POST(
    new NextRequest("http://localhost", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
  );
  expect(await res.json()).toEqual({ live: false });
});
test("split and locked source", () => {
  const split = {
    reviewed: true,
    ...a,
    name: "D-Mart",
    x: 250000,
    parts: { Shopping: 150000, Entertainment: 100000 },
  };
  const z = apply(s, split);
  expect(balance(apply(z, refund), u)).toEqual(balance(s, u));
  expect(() =>
    apply(s, { ...split, parts: { Emergency: 100000, Shopping: 150000 } }),
  ).toThrow(/Protected/);
  expect(() => apply(s, { ...split, parts: { Shopping: 150000 } })).toThrow(
    /Split/,
  );
});
test("voucher and spent rewards", () => {
  let z = s;
  for (let n = 1; n <= 5; n++)
    z = apply({ ...z, t: z.t + 60000 }, { ...a, id: String(n) });
  expect(rewards(z, u).vouchers).toBe(1);
  expect(rewards(apply(z, { ...refund, id: "back" }), u).vouchers).toBe(0);
  const paid = apply(
    { ...z, t: z.t + 60000 },
    { ...a, id: "6", flag: true, parts: { Food: 20000 } },
  );
  expect(rewards(paid, u).vouchers).toBe(0);
  const cashed = apply(p, { u, k: "Redeem", id: "cash" });
  const used = apply(cashed, {
    ...a,
    id: "buy",
    x: 1000,
    name: "Uber",
    parts: { "Reward Cash": 1000 },
  });
  const reversed = apply(used, refund);
  expect(rewards(reversed, u).due).toBe(-1000);
  expect(
    rewards(apply({ ...reversed, t: s.t + 60000 }, { ...a, id: "again" }), u)
      .due,
  ).toBe(0);
});
test("batch retry, platform and family", () => {
  const batch: Action = { u: "Platform", id: "batch", k: "Batch", flag: true };
  const z = apply(s, batch);
  expect(() => apply(z, batch)).toThrow();
  const retry: Action = { ...batch, id: "retry", ref: "batch", k: "Retry" };
  const settled = apply(z, retry);
  expect(() => apply(settled, { ...retry, id: "again" })).toThrow();
  expect(Object.values(monitor(settled)).every(Boolean)).toBe(true);
  const fam = apply(s, { k: "Family", id: "fam", u: "Sunita", flag: true });
  expect(() =>
    apply(fam, { ...a, parts: { "Family Travel": 25000 } }),
  ).toThrow();
  const asked = apply(fam, { k: "Ask", id: "ask", u, x: 20000 });
  for (const k of ["Approve", "Decline"] as const) {
    const answered = apply(asked, { k, u: "Sunita", id: "ans", ref: "ask" });
    expect(stats(answered, u).wallet).toBe(k === "Approve" ? 1520000 : 1500000);
    expect(() =>
      apply(answered, { k, u: "Sunita", id: "again", ref: "ask" }),
    ).toThrow();
  }
});
test("RBI PPI balance, monthly load, transfers and refund exception", () => {
  const small = apply(s, {
    u,
    k: "Preference",
    name: "smallPPI",
    flag: true,
    id: "small",
  });
  const send: Action = {
    k: "Send",
    u,
    id: "send",
    x: 100,
    name: "Priya",
    ref: "Food",
  };
  expect(() => apply(small, send)).toThrow(/purchases only/);
  const lunch = apply(small, a);
  expect(() => apply(lunch, { u, k: "Add", x: 100, id: "load" })).toThrow(
    /load limit/,
  );
  expect(() => apply(small, { u: "Sunita", k: "Family", id: "fam" })).toThrow(
    /receive/,
  );
  const next = { ...lunch, t: lunch.t + day * 18 };
  expect(
    balance(apply(next, { u, k: "Add", x: 25000, id: "load" }), u).Unallocated,
  ).toBe(25000);
  const full = apply(p, { u, k: "Add", x: 19025000, id: "fill" });
  expect(() => apply(full, { u, k: "Add", x: 1, id: "overflow" })).toThrow(
    /balance cannot/,
  );
  expect(total(balance(apply(full, refund), u))).toBe(20025000);
  const transfer = apply(full, { ...send, x: 1000000, ref: "Unallocated" });
  expect(() => apply(transfer, { ...send, id: "another" })).toThrow(
    /transfer limit/,
  );
});
import {
  groupShares,
  group,
  proposals,
  predict,
  recurring,
  streak,
  sweep,
} from "../src/engine/lab";
test("studio rules preview, approval, no duplicate", () => {
  let z = apply(s, {
    k: "Preference",
    u,
    id: "auto",
    name: "round",
    flag: true,
  });
  z = apply(z, a);
  const q = proposals(z, u)[0];
  expect(q.parts.Savings).toBe(5000);
  expect(balance(z, u).Savings).toBe(100000);
  z = apply(z, { u, id: "approved", k: "Move", ...q });
  expect(proposals(z, u)).toHaveLength(0);
  expect(balance(z, u).Savings).toBe(105000);
  expect(() => apply(z, { u, id: "twice", k: "Move", ...q })).toThrow();
});
test("sweeps, merchant reward, pause", () => {
  let z = p;
  for (let i = 0; i < 3; i++)
    z = apply(z, {
      u,
      id: "sweep" + i,
      k: "Sweep",
      x: sweep(z, u, "Savings").x,
      name: "Savings",
    });
  expect(streak(z, u)).toBe(3);
  expect(rewards(z, u).due).toBe(2500);
  expect(total(balance(z, u))).toBe(975000);
  expect(streak({ ...z, t: z.t + day }, u)).toBe(0);
});
test("group settlement reconciles paise", () => {
  let z = s;
  for (const q of ["Arjun", "Priya", "Sunita"])
    z = apply(z, { k: "Pool", u: q, x: 50000, id: q });
  expect(() =>
    apply(z, { u: group, k: "Settle", id: "too", x: 150001 }),
  ).toThrow();
  z = apply(z, { u: group, k: "Settle", id: "settle", x: 120001 });
  expect(total(groupShares(z))).toBe(29999);
  expect(Object.values(monitor(z)).every(Boolean)).toBeTruthy();
});
test("recurring and reserve forecast", () => {
  const bill = recurring(s, u)[0];
  expect(bill).toBeTruthy();
  const z = apply(s, {
    u,
    k: "Reserve",
    name: bill.name,
    x: bill.amount,
    id: "res",
  });
  expect(stats(z, u).locked).toBe(300000 + bill.amount);
  expect(predict(z, u, 7).b[bill.pocket]).toBe(bill.amount);
  expect(predict(z, u, 7).wallet).toBe(total(predict(z, u, 7).b));
});
test("UPI QR reading and payment link", () => {
  const open = readUpi("upi://pay?pa=shop@okbank&pn=Tea%20Stall")!;
  expect(open).toMatchObject({ payee: "shop@okbank", name: "Tea Stall" });
  expect(upiLink(open, "12.5")).toBe(open.text + "&am=12.50&cu=INR");
  expect(upiLink(open, "")).toBe("");
  const fixed = readUpi("upi://pay?pa=shop@okbank&am=40&sign=abc")!;
  expect(upiLink(fixed, "999")).toBe(fixed.text);
  for (const bad of ["https://x.test", "upi://pay?pa=nobody", "javascript:1"])
    expect(readUpi(bad)).toBeNull();
});
test("QR formats are identified safely", () => {
  const upi = (q: string) => readQr(q).upi!;
  expect(upi("upi://pay?pa=m@paytm&pn=Shop&mc=5411&am=99&tr=A1")).toMatchObject(
    { merchant: true, dynamic: true, amount: "99" },
  );
  expect(upi("phonepe://pay?pa=a@ybl&pn=Asha")).toMatchObject({
    merchant: false,
    dynamic: false,
  });
  expect(upi("tez://upi/pay?pa=a@okaxis").text).toBe("upi://pay?pa=a@okaxis");
  const tlv = (id: string, v: string) =>
    id + String(v.length).padStart(2, "0") + v;
  const body =
    tlv("00", "01") +
    tlv("26", tlv("00", "A000000524") + tlv("01", "shop@icici")) +
    tlv("53", "356") +
    tlv("54", "40.50") +
    tlv("59", "Kirana") +
    "6304";
  expect(upi(body + crc16(body))).toMatchObject({
    payee: "shop@icici",
    amount: "40.50",
    name: "Kirana",
  });
  expect(readQr(body + "0000").error).toContain("altered");
  for (const [bad, why] of [
    ["https://pay.example", "web link"],
    ["upi://mandate?pa=a@b", "mandate"],
    ["upi://pay?pa=a@b&pa=c@d", "repeats"],
    ["upi://pay?pa=a@b&cu=USD", "rupee"],
    ["hello", "not a UPI"],
  ])
    expect(readQr(bad).error).toContain(why);
  expect(upi("upi://pay?pa=a@b&pn=KYC+refund").warnings).toHaveLength(1);
});
