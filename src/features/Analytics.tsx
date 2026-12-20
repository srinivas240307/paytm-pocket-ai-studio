import { BarChart, Bar, LineChart, Line, XAxis, Tooltip } from "recharts";
import { MapN, day, date, total } from "../data/seedData";
import { balance, money as M } from "../engine/walletEngine";
import { history } from "../engine/aiAdvisor";
import { stats } from "../engine/safeToSpend";
import { Row } from "../components/ui";
import type { Props } from "./modules";

export default function Analytics({ s, u }: Props) {
  const h = history(s, u),
    cats: MapN = {};
  h.forEach(
    (e) =>
      (cats[e.category || "Other"] =
        (cats[e.category || "Other"] || 0) - e.principal),
  );
  const daily = Array.from({ length: 90 }, (_, i) => {
    const t = s.t - (89 - i) * day;
    return {
      name: date(t).slice(5),
      x: h
        .filter((e) => date(e.t) === date(t))
        .reduce((a, e) => a - e.principal, 0),
      balance: total(balance(s, u, t)),
    };
  });
  const forecast = daily.map((z, i) => ({
    ...z,
    y:
      i >= 7
        ? Math.floor(daily.slice(i - 7, i).reduce((a, e) => a + e.x, 0) / 7)
        : undefined,
  }));
  const months = [0, 30, 60].map((n, i) => ({
    name: ["First 30", "Next 30", "Last 30"][i],
    x: daily.slice(n, n + 30).reduce((a, z) => a + z.x, 0),
  }));
  function chart(
    title: string,
    data: { name: string; x: number; y?: number }[],
    line = false,
  ) {
    return (
      <section>
        <h3>{title}</h3>
        {!data.length ? (
          "No data"
        ) : (
          <>
            {line ? (
              <LineChart width={274} height={145} data={data}>
                <XAxis dataKey="name" fontSize={10} />
                <Tooltip formatter={(x) => M(Number(x))} />
                <Line dataKey="x" stroke="#00baf2" dot={false} />
                <Line dataKey="y" stroke="#f98a45" dot={false} />
              </LineChart>
            ) : (
              <BarChart width={274} height={145} data={data}>
                <XAxis dataKey="name" fontSize={10} />
                <Tooltip formatter={(x) => M(Number(x))} />
                <Bar dataKey="x" fill="#00a6dc" />
              </BarChart>
            )}
            <details>
              <summary>View amounts</summary>
              {data.map((z) => (
                <Row
                  key={z.name}
                  a={z.name}
                  b={M(z.x) + (z.y !== undefined ? " vs " + M(z.y) : "")}
                />
              ))}
            </details>
          </>
        )}
      </section>
    );
  }
  return (
    <>
      <p>
        {h.length} payments · last 30 days {M(months[2].x)} vs {M(months[1].x)}{" "}
        prior.
      </p>
      {chart("Monthly expenditure", months)}
      {chart(
        "Category breakdown",
        Object.entries(cats).map(([name, x]) => ({ name, x })),
      )}
      {chart(
        "Closing balance",
        daily.map((z) => ({ ...z, x: z.balance })),
        true,
      )}
      {chart("Actual vs forecast", forecast, true)}
      <p>Orange forecast uses the previous seven days only.</p>
      <section>
        <Row
          a="Recurring merchants"
          b={
            new Set(
              h
                .filter((e) => h.filter((z) => z.name === e.name).length > 2)
                .map((e) => e.name),
            ).size
          }
        />
        <Row
          a="Above twice prior forecast"
          b={forecast.filter((z) => z.y && z.x > 2 * z.y).length}
        />
        <Row
          a="Projected cycle close"
          b={M(
            stats(s, u).wallet - (forecast.at(-1)?.y || 0) * stats(s, u).days,
          )}
        />
        {s.goals
          .filter((g) => g.u === u)
          .map((g, i) => (
            <Row key={i} a={g.name} b={M(g.saved) + " / " + M(g.target)} />
          ))}
      </section>
    </>
  );
}
