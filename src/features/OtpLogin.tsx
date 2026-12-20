"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, Pending, Shell } from "./AuthShell";

// Number-only login. The phone supplies the code where the browser allows it
// (WebOTP on Android Chrome); typing is offered only when it cannot.
export default function OtpLogin() {
  const [mobile, setMobile] = useState(""),
    [pending, start] = useState<Pending>(),
    [code, setCode] = useState(""),
    [manual, allow] = useState(false),
    [note, warn] = useState(""),
    [wait, setWait] = useState(0),
    sent = useRef("");
  useEffect(() => {
    const initial = sessionStorage.getItem("pocket-otp-mobile");
    if (initial) setMobile(initial);
    sessionStorage.removeItem("pocket-otp-mobile");
  }, []);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function verify(value: string) {
    if (!pending || sent.current === value) return;
    sent.current = value;
    try {
      warn("");
      await api("/api/auth/verify", {
        flow: pending.flow,
        channel: "mobile",
        code: value,
      });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign("/account");
    } catch (e) {
      warn((e as Error).message);
      allow(true);
    }
  }
  useEffect(() => {
    if (!pending) return;
    const demo = pending.simulated?.mobile;
    if (demo) {
      const t = setTimeout(() => {
        setCode(demo);
        verify(demo);
      }, 800);
      return () => clearTimeout(t);
    }
    // Real SMS: ask the phone for the code.
    if (!("OTPCredential" in window)) return allow(true);
    const stop = new AbortController(),
      fallback = setTimeout(() => allow(true), 20000);
    navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: stop.signal } as object)
      .then((c) => {
        const value = (c as unknown as { code?: string })?.code;
        if (value) {
          setCode(value);
          verify(value);
        } else allow(true);
      })
      .catch(() => !stop.signal.aborted && allow(true));
    return () => {
      clearTimeout(fallback);
      stop.abort();
    };
    // Each new code request starts one listener.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  async function request() {
    try {
      warn("");
      allow(false);
      setCode("");
      sent.current = "";
      const number = mobile.replace(/[\s-]/g, "").replace(/^\+91/, "");
      if (!/^[6-9]\d{9}$/.test(number))
        return warn("Enter a 10-digit Indian mobile number");
      let next: Pending;
      if (pending) {
        const r = await api("/api/auth/resend", {
          flow: pending.flow,
          channel: "mobile",
        });
        next = { ...pending, simulated: r.simulated };
      } else next = await api("/api/auth/otp", { identifier: number });
      start(next);
      setWait(next.cooldown);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <Shell title="Log in with OTP">
      <section>
        {!pending ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              request();
            }}
          >
            <label>
              Mobile number
              <input
                type="tel"
                autoComplete="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            </label>
            <button className="btn">Get OTP</button>
          </form>
        ) : (
          <>
            <p role="status">
              {code
                ? "Code received. Signing you in…"
                : manual
                  ? "Your phone could not fill the code. Enter it below."
                  : "Waiting for the SMS. Allow the prompt if your phone shows one."}
            </p>
            {pending.simulated && (
              <p className="safetyNote">
                <b>Simulated SMS (demo).</b> No message is sent; the code fills
                itself. Do not use real contact details.
              </p>
            )}
            {pending.simulated && !pending.simulated.mobile && (
              <p>No code arrived. Check the number or create an account.</p>
            )}
            <label>
              OTP
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                readOnly={!manual}
                value={code}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  setCode(value);
                  if (value.length === 6) verify(value);
                }}
                // iPhone keyboards only suggest the code on an editable field.
                onFocus={() => allow(true)}
              />
            </label>
            <button className="alt" disabled={wait > 0} onClick={request}>
              {wait ? `Resend in ${wait}s` : "Resend OTP"}
            </button>
            <button
              className="alt"
              onClick={() => {
                start(undefined);
                setCode("");
              }}
            >
              Change number
            </button>
          </>
        )}
        {note && <p role="alert">{note}</p>}
      </section>
      <p className="authLinks">
        <Link href="/login">Use password instead</Link>
        <Link href="/signup">Create account</Link>
      </p>
    </Shell>
  );
}
