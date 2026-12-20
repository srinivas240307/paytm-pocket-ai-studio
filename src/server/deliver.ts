export type Channel = "email" | "mobile";

export const simulated = () =>
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL &&
  process.env.OTP_MODE === "simulated" &&
  !process.env.TURSO_DATABASE_URL;
// Sends one code through Resend (email) or Twilio (SMS).
export async function deliver(channel: Channel, to: string, code: string) {
  const e = process.env,
    text = `Your Pocket AI code is ${code}. It expires in 2 minutes.`;
  let res: Response;
  if (channel === "email") {
    if (!e.RESEND_API_KEY || !e.OTP_EMAIL_FROM) return false;
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + e.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: e.OTP_EMAIL_FROM,
        to,
        subject: "Your Pocket AI code",
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } else {
    if (!e.TWILIO_ACCOUNT_SID || !e.TWILIO_AUTH_TOKEN || !e.TWILIO_FROM)
      return false;
    res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              e.TWILIO_ACCOUNT_SID + ":" + e.TWILIO_AUTH_TOKEN,
            ).toString("base64"),
        },
        body: new URLSearchParams({
          To: "+91" + to,
          From: e.TWILIO_FROM,
          // The last line lets phones hand the code to this site (WebOTP).
          Body: e.OTP_DOMAIN ? `${text}\n\n@${e.OTP_DOMAIN} #${code}` : text,
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
  }
  return res.ok;
}
