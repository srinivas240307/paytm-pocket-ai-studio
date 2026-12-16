import { useState, useId } from "react";
import { date, day, State } from "../data/seedData";
import { history } from "../engine/aiAdvisor";
import { money } from "../engine/walletEngine";

export function Tide() {
  return (
    <div className="tide" aria-hidden="true">
      <svg viewBox="0 0 360 190" preserveAspectRatio="none">
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d={`M-60 ${75 + i * 3} C85 ${240 - i * 6} 163 ${25 + i * 6} 245 ${82 + i * 2} S390 ${-40 + i * 8} 450 66`}
            stroke={i === 7 ? "#c3fbff" : "#48dfff"}
            strokeOpacity={i === 7 ? 0.7 : 0.31}
            strokeWidth={i === 7 ? 1.4 : 0.7}
            fill="none"
          />
        ))}
      </svg>
      <div className="medallion">
        <span>₹</span>
      </div>
      {[
        [57, 24],
        [89, 46],
        [61, 51],
        [83, 22],
      ].map(([left, top], i) => (
        <span
          key={i}
          style={{
            left: left + "%",
            top: top + "%",
            animationDelay: -i * 0.61 + "s",
          }}
        >
          ✦
        </span>
      ))}
    </div>
  );
}

export function SpendWave({
  s,
  u,
  today,
}: {
  s: State;
  u: string;
  today: string;
}) {
  const id = useId();
  const [picked, pick] = useState(6);
  const rows = history(s, u).filter((e) => e.t <= s.t);
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = date(s.t - (6 - i) * day);
    return {
      d,
      amount: rows.reduce(
        (sum, e) => (date(e.t) === d ? sum - e.principal : sum),
        0,
      ),
    };
  });
  const max = Math.max(1, ...data.map((d) => d.amount));
  const y = data.map(({ amount }) => 50 - (42 * amount) / max);
  const path = y
    .slice(1)
    .reduce(
      (p, n, i) =>
        p + ` C${45 + i * 50} ${y[i]} ${45 + i * 50} ${n} ${70 + i * 50} ${n}`,
      `M20 ${y[0]}`,
    );
  const selected = data[picked];
  return (
    <div className="spendWave">
      <div className="flex items-center justify-between">
        <small>7-day spend</small>
        <b aria-live="polite">
          {picked === 6
            ? today
            : selected.d.slice(8) + " / " + selected.d.slice(5, 7)}{" "}
          · {money(selected.amount)}
        </b>
      </div>
      <svg viewBox="0 0 340 60" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#00bcf2" stopOpacity=".42" />
            <stop offset="1" stopColor="#00bcf2" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {[10, 30, 50].map((n) => (
          <path
            key={n}
            d={`M0 ${n}H340`}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
        ))}
        <path
          d={path + " V60 H20 Z"}
          fill={`url(#${id})`}
          className="waveFill"
        />
        <path
          d={path}
          fill="none"
          stroke="#00ace2"
          strokeWidth="2.7"
          strokeLinecap="round"
          className="waveLine"
          pathLength="1"
        />
        <path
          d={path}
          fill="none"
          stroke="#a3f9ff"
          strokeWidth="2.6"
          strokeLinecap="round"
          className="glint"
          pathLength="1"
        />
        {y.map((n, i) => (
          <circle
            key={i}
            cx={20 + i * 50}
            cy={n}
            r="3"
            fill="var(--card)"
            stroke="#009dd4"
            strokeWidth="1.8"
          />
        ))}
        <g
          style={{
            transform: `translate(${20 + picked * 50}px,${y[picked]}px)`,
            transition: "transform .28s ease-out",
          }}
        >
          <circle className="beacon" r="8" fill="#00bbef" />
          <circle
            r="5.5"
            fill="var(--accent)"
            stroke="var(--card)"
            strokeWidth="2"
          />
        </g>
      </svg>
      <div className="daySelect" role="group" aria-label="Daily spending">
        {data.map(({ d, amount }, i) => (
          <button
            key={d}
            aria-label={d + " spent " + money(amount)}
            aria-pressed={i === picked}
            onClick={() => pick(i)}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") pick(i);
            }}
          >
            {new Date(d + "T12:00Z").toLocaleDateString("en-IN", {
              weekday: "short",
              timeZone: "Asia/Kolkata",
            })}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Burst() {
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <span key={i} style={{ transform: "rotate(" + i * 22.5 + "deg)" }}>
          <b
            style={{
              background: ["#00baf2", "#17c798", "#ffa73a", "#a47eff"][i % 4],
              animationDelay: (i % 3) * 70 + "ms",
            }}
          />
        </span>
      ))}
    </div>
  );
}

import { colors, keys } from "./ui";
export function PocketWheel({
  items,
  view,
}: {
  items: { key: string; name: string; value: number }[];
  view: (p: string) => void;
}) {
  const [selected, set] = useState("");
  const sum = items.reduce((n, p) => n + p.value, 0);
  const current = items.find((p) => p.key === selected);
  const slices = items.map((item, i) => ({
    ...item,
    color: colors[keys.indexOf(item.key)] || colors[6],
    start: (items.slice(0, i).reduce((n, p) => n + p.value, 0) * 100) / sum,
    share: (item.value * 100) / sum,
  }));
  if (!sum) return <p>Add money to see your pocket breakdown.</p>;
  const focus = slices.find((p) => p.key === selected);
  return (
    <div className="wheelView">
      <div className="wheel">
        <svg
          viewBox="0 0 200 200"
          aria-hidden="true"
          style={{
            transform:
              "rotate(" +
              (-90 - (focus ? 3.6 * (focus.start + focus.share / 2) : 0)) +
              "deg)",
          }}
        >
          {slices.map((p) => (
            <circle
              key={p.key}
              cx="100"
              cy="100"
              r="83"
              pathLength="100"
              fill="none"
              stroke={p.color}
              strokeWidth={selected === p.key ? 24 : 17}
              opacity={!selected || selected === p.key ? 1 : 0.27}
              strokeDasharray={
                Math.max(0.001, p.share - Math.min(0.65, p.share * 0.07)) +
                " 100"
              }
              strokeDashoffset={-p.start}
              onClick={() => set(p.key === selected ? "" : p.key)}
            />
          ))}
        </svg>
        <button aria-label="Show total balance" onClick={() => set("")}>
          <small>{current?.name || "Wallet balance"}</small>
          <strong key={selected}>{money(current?.value ?? sum)}</strong>
          <small>
            {focus
              ? Number(focus.share.toFixed(2)) + "% of wallet"
              : items.length + " funded pockets"}
          </small>
        </button>
      </div>
      <div className="wheelList">
        {slices.map((p) => (
          <button
            key={p.key}
            aria-pressed={selected === p.key}
            onClick={() => set(selected === p.key ? "" : p.key)}
          >
            <span style={{ background: p.color }} />
            <span>{p.name}</span>
            <b>{money(p.value)}</b>
          </button>
        ))}
      </div>
      {current ? (
        <button className="btn" onClick={() => view(current.key)}>
          Open {current.name} →
        </button>
      ) : (
        <p className="center">
          Tap a colour or pocket to explore your balance.
        </p>
      )}
    </div>
  );
}
