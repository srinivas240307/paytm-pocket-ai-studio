import { groupShares, group } from "./lab";
import { State, total, seed } from "../data/seedData";
import { balance, apply, Action } from "./walletEngine";
export function monitor(s: State) {
  const users = Object.keys(s.meta);
  return {
    "Goa shares reconcile": total(groupShares(s)) === total(balance(s, group)),
    "Principal matches pockets": users.every(
      (u) =>
        total(balance(s, u)) ===
        s.log.reduce(
          (a, e) =>
            a +
            (e.u === u ? e.principal : 0) +
            (e.other === u || (e.k === "Batch" && e.name.split(",").includes(u))
              ? total(e.credit!)
              : 0),
          0,
        ),
    ),
    "No negative balances": users.every((u) =>
      Object.values(balance(s, u)).every(
        (x) => x >= 0 && Number.isSafeInteger(x),
      ),
    ),
    "Transfers conserve funds": s.log.every((e) =>
      e.other
        ? e.principal +
            total(e.credit!) *
              (e.k === "Batch" ? e.name.split(",").length : 1) ===
          0
        : !["Move", "Allocate", "Split", "Reserve", "Sweep"].includes(e.k) ||
          !e.principal,
    ),
    "Unique transaction keys":
      new Set(s.log.map((e) => e.id)).size === s.log.length,
    "Rewards held separately": s.log.every(
      (e) =>
        e.k !== "Pay" || e.principal === -e.amount + (e.voucher ? 5000 : 0),
    ),
  };
}
export function probes() {
  const a: Action = {
      id: "probe",
      k: "Pay",
      u: "Arjun",
      name: "Bengaluru Cafe",
      x: 25000,
      parts: { Food: 25000 },
    },
    paid = apply(seed(), a),
    rev: Action = { ...a, id: "rev", k: "Refund", ref: a.id },
    refunded = apply(paid, rev);
  return [
    () => apply(paid, { ...a, id: "tap" }),
    () => apply(paid, a),
    () => apply(seed(), { ...a, parts: { Emergency: 25000 } }),
    () => apply(refunded, { ...rev, id: "twice" }),
  ].map((f) => {
    try {
      f();
      return "Unexpected success";
    } catch (e) {
      return (e as Error).message;
    }
  });
}
