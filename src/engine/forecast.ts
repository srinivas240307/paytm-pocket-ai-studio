import { State, date, day } from "../data/seedData";
import { history } from "./aiAdvisor";
import { balance } from "./walletEngine";
import { stats } from "./safeToSpend";

// Local k-nearest-neighbours regression. Each label is the observed
// spend following a seven-day window. Never train on the query week.
export function forecast(s: State, u: string) {
  if (!s.prefs[u + "forecast"]) return [];
  const { days, free } = stats(s, u),
    b = balance(s, u);
  if (!days || !free || s.meta[u].Savings?.deleted || !("Savings" in b))
    return [];
  const rows = history(s, u);
  const daily = Array.from({ length: 91 }, (_, i) =>
    date(s.t - (90 - i) * day),
  );
  if (!rows.some((e) => date(e.t) <= daily[30])) return [];
  const categories = ["Food", "Travel", "Shopping", "Entertainment"];
  const series = categories.map((p) =>
    daily.map((d) =>
      rows.reduce(
        (n, e) => n + (e.category === p && date(e.t) === d ? -e.principal : 0),
        0,
      ),
    ),
  );
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const features = (end: number) =>
    series.map((xs) => sum(xs.slice(end - 7, end)));
  const now = features(91);
  const matches = Array.from({ length: 84 - days - 6 }, (_, i) => {
    const end = i + 7;
    return {
      end,
      distance: sum(features(end).map((v, j) => Math.abs(v - now[j]))),
    };
  })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
  return categories
    .map((p, i) => {
      const expected = Math.ceil(
        sum(matches.map(({ end }) => sum(series[i].slice(end, end + days)))) /
          matches.length,
      );
      const meta = s.meta[u][p];
      const spare =
        meta?.lock || meta?.restrict || meta?.deleted
          ? 0
          : Math.max(0, (b[p] || 0) - expected);
      return { p, expected, amount: Math.floor(Math.min(free, spare) / 2) };
    })
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
