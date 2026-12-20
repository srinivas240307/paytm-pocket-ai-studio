"use client";
import Link from "next/link";
import { useState } from "react";
import { api, Codes, Pending, Shell } from "./AuthShell";

type Mode = "signup" | "login" | "forgot";
const titles = {
  signup: "Create your account",
  login: "Log in",
  forgot: "Reset your password",
};

export default function AuthForm({ mode }: { mode: Mode }) {
  const [v, set] = useState<Record<string, string>>({}),
    [pending, start] = useState<Pending>(),
    [note, warn] = useState(""),
    [busy, wait] = useState(false),
    [reset, finished] = useState(false);
  // A full load makes the wallet page read the new session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  const home = () => location.assign("/account");
  async function send(url: string) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const r = await api(url, v);
      if (r.flow) start(r);
      else home();
    } catch (e) {
      warn((e as Error).message);
    }
    wait(false);
  }
  const field = (name: string, label: string, type: string, auto: string) => (
    <label>
      {label}
      <input
        type={type}
        autoComplete={auto}
        value={v[name] || ""}
        onChange={(e) => set({ ...v, [name]: e.target.value })}
      />
    </label>
  );
  const main = {
    signup: "/api/auth/signup",
    login: "/api/auth/login",
    forgot: "/api/auth/forgot",
  }[mode];
  return (
    <Shell title={titles[mode]}>
      {reset ? (
        <section>
          <p role="status">Password changed. Log in with the new password.</p>
          <Link href="/login">Log in</Link>
        </section>
      ) : pending ? (
        <section>
          {mode === "forgot" &&
            field("password", "New password", "password", "new-password")}
          <p>
            {mode === "signup"
              ? "Verify both codes to create your account."
              : "If an account exists, a code was sent to it."}
          </p>
          <Codes
            pending={pending}
            extra={mode === "forgot" ? { password: v.password } : undefined}
            done={mode === "forgot" ? () => finished(true) : home}
          />
          <button className="alt" onClick={() => start(undefined)}>
            Start again
          </button>
        </section>
      ) : (
        <section>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(main);
            }}
          >
            {mode === "signup" ? (
              <>
                {field("name", "Full name", "text", "name")}
                {field("mobile", "Mobile number", "tel", "tel")}
                {field("email", "Email", "email", "email")}
              </>
            ) : (
              field("identifier", "Mobile number or email", "text", "username")
            )}
            {mode !== "forgot" &&
              field(
                "password",
                "Password",
                "password",
                mode === "signup" ? "new-password" : "current-password",
              )}
            {note && <p role="alert">{note}</p>}
            <button className="btn" disabled={busy}>
              {mode === "signup"
                ? "Send verification codes"
                : mode === "login"
                  ? "Log in"
                  : "Send reset code"}
            </button>
            {mode === "login" && (
              <button
                type="button"
                className="alt"
                onClick={() => {
                  // Email codes stay here; mobile has its own auto-fill page.
                  if (v.identifier?.includes("@")) return send("/api/auth/otp");
                  sessionStorage.setItem(
                    "pocket-otp-mobile",
                    v.identifier || "",
                  );
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                  location.assign("/login/otp");
                }}
              >
                Log in with OTP
              </button>
            )}
          </form>
        </section>
      )}
      <p className="authLinks">
        {mode !== "login" && <Link href="/login">Log in</Link>}
        {mode !== "signup" && <Link href="/signup">Create account</Link>}
        {mode === "login" && <Link href="/forgot">Forgot password?</Link>}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Continue without an account</a>
      </p>
    </Shell>
  );
}
