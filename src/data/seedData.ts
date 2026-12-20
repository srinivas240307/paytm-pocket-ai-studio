import type { Permission, Audit } from "../engine/mandateEngine";
export const people = ["Arjun", "Priya", "Ravi", "Sunita", "Ramesh"];
export const roles = [
  "Student",
  "Professional",
  "Delivery partner",
  "Parent",
  "Merchant",
];
export const shops = [
  "Bengaluru Cafe",
  "Namma Metro",
  "Swiggy",
  "Zomato",
  "D-Mart",
  "Local Kirana Store",
  "Apollo Pharmacy",
  "Uber",
  "BookMyShow",
  "Other",
];
export const cats = [
  "Food",
  "Travel",
  "Food",
  "Food",
  "Shopping",
  "Shopping",
  "Health",
  "Travel",
  "Entertainment",
  "",
];
export const plan = {
  Food: 300000,
  Travel: 150000,
  Shopping: 150000,
  Entertainment: 100000,
  Emergency: 200000,
  Savings: 100000,
};
export const riders = ["Ravi", "Dev", "Maya"];
export const split = {
  Fuel: 30000,
  Food: 15000,
  Maintenance: 15000,
  Emergency: 15000,
  Personal: 50000,
};
export const family = {
  "Family Food": 200000,
  "Family Travel": 150000,
  "Family Education": 100000,
  "Family Emergency": 50000,
};
export type MapN = Record<string, number>;
export type Entry = {
  permission?: Permission;
  permissionId?: string;
  requestId?: string;
  audit?: Audit;
  id: string;
  t: number;
  u: string;
  k: string;
  name: string;
  d: MapN;
  principal: number;
  amount: number;
  other?: string;
  credit?: MapN;
  reward?: number;
  ref?: string;
  voucher?: string;
  offset?: number;
  category?: string;
  offer?: string;
  shares?: MapN;
  forecast?: number;
  payee?: Payee;
  note?: string;
  source?: string;
  of?: string;
};
export type Payee = {
  type: "Mobile" | "UPI" | "Bank" | "Wallet";
  id: string;
  name: string;
};
export type Meta = {
  lock?: boolean;
  label?: string;
  limit?: number;
  restrict?: string;
  deleted?: boolean;
};
export type Campaign = {
  id: string;
  shop: string;
  title: string;
  min: number;
  budget: number;
  bonus: number;
  start: string;
  end: string;
};
export const start = Date.parse("2026-12-16T11:00:00+05:30"),
  day = 86400000;
export const date = (t: number) =>
  new Date(t + 19800000).toISOString().slice(0, 10);
export const total = (m: MapN) => Object.values(m).reduce((a, b) => a + b, 0);
export function seed(guided = false) {
  const log: Entry[] = [],
    meta: Record<string, Record<string, Meta>> = {};
  const initial: Record<string, MapN> = {
    Arjun: guided ? { Unallocated: 1000000 } : plan,
    Priya: {
      Food: 800000,
      Shopping: 600000,
      Travel: 500000,
      Entertainment: 300000,
      Emergency: 800000,
      Savings: 1000000,
      Unallocated: 1500000,
    },
    Ravi: { Unallocated: 125000 },
    Sunita: { Food: 400000, Unallocated: 1800000, Savings: 500000 },
    Ramesh: { Unallocated: 2600000 },
    Platform: { Unallocated: 5000000 },
    Dev: {},
    Maya: {},
    "Goa trip": {},
  };
  Object.entries(initial).forEach(([u, balances], i) => {
    meta[u] = {
      Emergency: { lock: true },
      Savings: { lock: true },
      "Family Emergency": { lock: true },
    };
    function add(
      t: number,
      k: string,
      name: string,
      d: MapN,
      category?: string,
    ) {
      log.push({
        id: "S" + log.length,
        t,
        u,
        k,
        name,
        d,
        principal: total(d),
        amount: Math.abs(total(d)),
        category,
      });
    }
    if (i < 5) {
      const dailyCost = (n: number) =>
        n % 30 === 9
          ? 49900
          : n % 30 === 6
            ? 19900
            : n % 30 === 13
              ? 29900
              : 100 * (60 + ((n * 37 + i * 43) % 270));
      for (let n = 90; n > 0; n--) {
        const t = start - day * n,
          j = (n * 7 + i) % 9,
          x = dailyCost(n);
        if (u === "Ravi")
          add(t - 1000, "Payout", "Platform", { Unallocated: x });
        else if (n % 15 === 0)
          add(t - 1000, "Funding", "Prior cycle", {
            Unallocated: Array.from({ length: 15 }, (_, j) =>
              dailyCost(n - j),
            ).reduce((a, b) => a + b, 0),
          });
        if (u === "Arjun" && n === 5)
          add(t - 500, "Historical", "Redeemed rewards", {
            Unallocated: 14500,
          });
        add(
          t,
          "History",
          n % 30 === 9
            ? "Study pass"
            : n % 30 === 6
              ? "Music Plus"
              : n % 30 === 13
                ? "Mobile plan"
                : shops[j],
          { Unallocated: -x - (u === "Arjun" && n === 5 ? 14500 : 0) },
          n % 30 === 6 ? "Entertainment" : n % 30 === 13 ? "Bills" : cats[j],
        );
      }
    }
    add(
      start,
      u === "Ravi" ? "Payout" : "Funding",
      u === "Ravi" ? "Platform" : "Cycle funding",
      balances,
    );
  });
  log.sort((a, b) => a.t - b.t);
  return {
    log,
    meta,
    t: start,
    goals: [] as {
      u: string;
      name: string;
      target: number;
      saved: number;
      date: string;
    }[],
    reminders: {} as Record<string, { u: string; name: string; date: string }>,
    offers: [] as Campaign[],
    prefs: {} as Record<string, boolean>,
    requests: {} as Record<string, { amount: number; status: string }>,
    rules: {} as Record<string, MapN>,
    batches: {} as Record<string, string[]>,
  };
}
export type State = ReturnType<typeof seed>;
