import { ReactNode } from "react";
import {
  Utensils,
  Bus,
  ShoppingBag,
  Ticket,
  ShieldCheck,
  Target,
  Wallet,
} from "lucide-react";
import { MapN } from "../data/seedData";
import { money } from "../engine/walletEngine";
export const colors = [
  "#f98a45",
  "#08a9dc",
  "#9165ea",
  "#ec679a",
  "#16b595",
  "#3664d9",
  "#758397",
];
export const keys = [
  "Food",
  "Travel",
  "Shopping",
  "Entertainment",
  "Emergency",
  "Savings",
];
export const label = (p: string) =>
  (
    ({
      Food: "Food & Dining",
      Travel: "Transportation",
      Emergency: "Emergency Reserve",
      Savings: "Savings Goals",
    }) as Record<string, string>
  )[p] || p;
export function Icon({ p }: { p: string }) {
  const i = keys.indexOf(p) < 0 ? 6 : keys.indexOf(p),
    I = [Utensils, Bus, ShoppingBag, Ticket, ShieldCheck, Target, Wallet][i];
  return (
    <i style={{ color: colors[i], background: colors[i] + "1c" }}>
      <I size={19} />
    </i>
  );
}
export function Row({ a, b }: { a: ReactNode; b: ReactNode }) {
  return (
    <div className="row">
      <span>{a}</span>
      <strong>{b}</strong>
    </div>
  );
}
export function Diff({ b, d }: { b: MapN; d: MapN }) {
  return (
    <section>
      {Object.entries(d).map(([p, v]) => (
        <Row
          key={p}
          a={p}
          b={money(b[p] || 0) + " → " + money((b[p] || 0) + v)}
        />
      ))}
    </section>
  );
}
export function Field({
  title,
  value,
  set,
  type = "text",
}: {
  title: string;
  value: string;
  set: (x: string) => void;
  type?: string;
}) {
  return (
    <label>
      {title}
      <input type={type} value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );
}
export function Select({
  title,
  value,
  set,
  list,
}: {
  title: string;
  value: string;
  set: (x: string) => void;
  list: string[];
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
