import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ShieldCheck, ChevronRight } from "lucide-react";
import { walletLimits, money as M } from "../engine/walletEngine";
type Limits = ReturnType<typeof walletLimits>;
function Gauge({
  used,
  cap,
  extra = 0,
  mini = false,
}: {
  used: number;
  cap: number;
  extra?: number;
  mini?: boolean;
}) {
  const reduced = useReducedMotion();
  const ratio = (used + extra) / cap,
    arc = Math.min(1, ratio);
  const tint = ratio > 1 ? "#ff737c" : ratio >= 0.9 ? "#ffc35a" : "#27d5ec";
  const duration = reduced ? 0 : 0.58;
  const pct = (100 * ratio)
    .toFixed(ratio > 0 && ratio < 0.01 ? 2 : 1)
    .replace(/\.0$/, "");
  return (
    <svg
      className="meter"
      viewBox="0 0 180 144"
      width={mini ? 74 : 186}
      role="img"
      aria-label={pct + "% used"}
    >
      <g transform="rotate(145 90 88)">
        {Array.from({ length: 41 }, (_, i) => (
          <path
            key={i}
            d="M 163 88 h 5"
            transform={"rotate(" + i * 6.25 + " 90 88)"}
            stroke={i <= arc * 40 ? tint : "#49628a"}
            strokeWidth="1.6"
          />
        ))}
        {[1, arc, Math.min(1, used / cap)].map((portion, i) => (
          <motion.circle
            key={i}
            cx={90}
            cy={88}
            r={62}
            fill="none"
            stroke={
              ["#284974", extra ? tint : "#284974", extra ? "#878ffa" : tint][i]
            }
            strokeWidth={mini ? 16 : 12}
            strokeLinecap="round"
            initial={{ pathLength: i ? 0 : 250 / 360 }}
            animate={{
              pathLength: (portion * 250) / 360,
              opacity: portion ? 1 : 0,
            }}
            transition={{ duration }}
          />
        ))}
        <motion.g
          style={{ transformOrigin: "90px 88px" }}
          initial={{ rotate: 0 }}
          animate={{ rotate: arc * 250 }}
          transition={{ duration }}
        >
          <circle cx={152} cy={88} r={5} fill="white" />
        </motion.g>
      </g>
      <text
        x="90"
        y="91"
        textAnchor="middle"
        fill="white"
        fontWeight="750"
        fontSize={mini ? 31 : 25}
      >
        {pct}%
      </text>
      {!mini && (
        <text x="90" y="111" textAnchor="middle" fill="#bed7ff" fontSize="12">
          {extra ? "projected" : "used"}
        </text>
      )}
    </svg>
  );
}
export function LimitSummary({ w, open }: { w: Limits; open: () => void }) {
  return (
    <button className="limits mini" onClick={open}>
      <Gauge used={w.held} cap={w.cap} mini />
      <span>
        <b>Wallet limit</b>
        <small>
          {M(w.held)} of {M(w.cap)}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
export function LimitGraph({ w }: { w: Limits }) {
  const [tab, select] = useState(0),
    [x, preview] = useState(0);
  const items = w.small
    ? ["Balance", "Monthly load", "Yearly load"]
    : ["Balance", "Transfers"];
  const caps = [w.cap, 1000000, 12000000],
    usage = [w.held, w.small ? w.loaded : w.sent, w.annual];
  const transfer = tab === 1 && !w.small;
  const room = transfer ? w.remaining : w.room;
  return (
    <div className="limits">
      <div className="choices">
        {items.map((t, i) => (
          <button
            key={t}
            aria-pressed={tab === i}
            onClick={() => {
              select(i);
              preview(0);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <Gauge used={usage[tab]} cap={caps[tab]} extra={x} />
      <div className="center">
        <b>
          {M(usage[tab] + x)} of {M(caps[tab])}
        </b>
        <small>
          {tab === 0
            ? "All pockets combined"
            : tab === 2
              ? "April – March"
              : "Current calendar month"}
        </small>
      </div>
      <label>
        Preview {transfer ? "transfer" : "top-up"}{" "}
        <b style={{ float: "right" }}>{M(x)}</b>
        <input
          aria-label="Preview amount"
          type="range"
          min="0"
          max={Math.max(100000, room + 100000)}
          step="10000"
          value={x}
          onChange={(e) => preview(Number(e.target.value))}
        />
      </label>
      <div className="forecastNote" aria-live="polite">
        {x > room
          ? "Blocked · " + M(x - room) + " over available limit"
          : M(room - x) + " remaining " + (x ? "after preview" : "now")}
      </div>
      <small>Limit check only · No money moves</small>
    </div>
  );
}
