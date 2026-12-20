"use client";
import { useState } from "react";
import { api, Codes, Pending, Shell } from "./AuthShell";
import UpiSetup from "./UpiSetup";
import { Row, Field } from "../components/ui";
import {
  goals,
  incomes,
  languages,
  occupations,
  Profile,
  rewardPaise,
} from "../lib/profile";

type View = {
  name: string;
  email: string;
  mobile: string;
  profile: Profile;
  completion: number;
  milestones: string[];
  insights: string[];
};
export default function Account({ initial }: { initial: View }) {
  const [me, update] = useState(initial),
    [v, set] = useState<Record<string, string>>({
      name: initial.name,
      ...(initial.profile as Record<string, string>),
    }),
    [note, warn] = useState(""),
    [saved, confirm] = useState(""),
    [change, setChange] = useState({ value: "", password: "" }),
    [pending, start] = useState<Pending>();
  async function run(fn: () => Promise<void>) {
    try {
      warn("");
      confirm("");
      await fn();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const choose = (key: string, label: string, list: string[]) => (
    <label>
      {label}
      <select
        value={v[key] || ""}
        onChange={(e) => set({ ...v, [key]: e.target.value })}
      >
        <option value="">Not set</option>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  return (
    <Shell title="My account">
      <section>
        <Row a="Profile completion" b={me.completion + "%"} />
        <progress
          aria-label="Profile completion"
          value={me.completion}
          max={100}
        />
        <Row a="Security verification" b="Email and mobile verified" />
        <Row a="KYC" b="Not started" />
        <small>
          No identity check happens here. The wallet tier on Home is a demo
          setting, not your KYC status.
        </small>
      </section>
      <UpiSetup version={JSON.stringify(me.profile) + me.mobile} />
      <section>
        <b>Milestone rewards (simulated Reward Cash)</b>
        {Object.entries(rewardPaise).map(([step, paise]) => (
          <Row
            key={step}
            a={step + "% · ₹" + paise / 100}
            b={me.milestones.includes(step) ? "Credited" : "Locked"}
          />
        ))}
      </section>
      <section>
        <b>Insights for you</b>
        {me.insights.length ? (
          me.insights.map((x) => <p key={x}>{x}</p>)
        ) : (
          <p>
            Add a goal, occupation or income range for tailored tips. All wallet
            features work without them.
          </p>
        )}
      </section>
      <section>
        <b>Edit profile</b>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              update(await api("/api/profile", v, "PATCH"));
              confirm("Profile saved");
            });
          }}
        >
          <Field
            title="Full name"
            value={v.name}
            set={(name) => set({ ...v, name })}
          />
          <Field
            title="Date of birth"
            type="date"
            value={v.dob || ""}
            set={(dob) => set({ ...v, dob })}
          />
          <Field
            title="City"
            value={v.city || ""}
            set={(city) => set({ ...v, city })}
          />
          {choose("occupation", "Occupation", occupations)}
          {choose("income", "Monthly income range", Object.keys(incomes))}
          {choose("goal", "Primary financial goal", goals)}
          {choose("language", "Preferred language", languages)}
          {saved && <p role="status">{saved}</p>}
          <button className="btn">Save profile</button>
        </form>
      </section>
      <section>
        <b>Contact details</b>
        <Row a="Email" b={me.email} />
        <Row a="Mobile" b={me.mobile} />
        {pending ? (
          <>
            <Codes
              pending={pending}
              done={() =>
                run(async () => {
                  update(await api("/api/profile"));
                  start(undefined);
                  setChange({ value: "", password: "" });
                  confirm("Contact updated");
                })
              }
            />
            <button className="alt" onClick={() => start(undefined)}>
              Cancel change
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => start(await api("/api/profile", change)));
            }}
          >
            <Field
              title="New email or mobile"
              value={change.value}
              set={(value) => setChange({ ...change, value })}
            />
            <Field
              title="Current password"
              type="password"
              value={change.password}
              set={(password) => setChange({ ...change, password })}
            />
            <button className="alt">Verify new contact</button>
          </form>
        )}
      </section>
      {note && <p role="alert">{note}</p>}
      <p className="authLinks">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Open my wallet</a>
      </p>
      <button
        className="alt"
        onClick={() =>
          run(async () => {
            await api("/api/auth/logout", {});
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.assign("/");
          })
        }
      >
        Log out
      </button>
    </Shell>
  );
}
