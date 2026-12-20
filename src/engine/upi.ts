import { parse } from "./walletEngine";

export type Upi = {
  text: string; // standard upi://pay link; signed merchant fields are kept
  payee: string;
  name: string;
  amount: string;
  currency: string;
  merchant: boolean;
  dynamic: boolean;
  warnings: string[];
};
export type QrResult =
  { upi: Upi; error?: never } | { error: string; upi?: never };

const VPA = /^[\w.-]+@[\w.-]+$/;
// Some apps print their own scheme around the same UPI parameters.
const APP =
  /^(?:(?:tez|gpay):\/\/upi|(?:phonepe|paytmmp|paytm|bhim):\/\/(?:upi)?)\/?pay\?/i;

function details(
  text: string,
  payee: string,
  name: string,
  amount: string,
  merchant: boolean,
  dynamic: boolean,
  note = "",
): QrResult {
  if (!VPA.test(payee)) return { error: "This QR has no valid UPI ID." };
  if (amount && !/^\d{1,9}(\.\d{1,2})?$/.test(amount))
    return { error: "This QR has an invalid amount. Do not pay it." };
  const warnings: string[] = [];
  if (
    /refund|cashback|lottery|prize|reward|kyc|winner/i.test(name + " " + note)
  )
    warnings.push(
      "Mentions a refund, prize or KYC. Scanning and paying never brings money to you.",
    );
  if (Number(amount) > 10000) warnings.push("Large amount. Check it twice.");
  return {
    upi: {
      text,
      payee,
      name: (name || payee).slice(0, 60),
      amount: Number(amount) ? amount : "",
      currency: "INR",
      merchant,
      dynamic,
      warnings,
    },
  };
}

function fromLink(text: string): QrResult {
  const q = new URLSearchParams(text.slice(text.indexOf("?") + 1));
  if (q.getAll("pa").length > 1 || q.getAll("am").length > 1)
    return { error: "This QR repeats the payee or amount. Do not pay it." };
  if ((q.get("cu") || "INR") !== "INR")
    return { error: "Only rupee payments are supported." };
  const mc = q.get("mc") || "";
  return details(
    text,
    q.get("pa") || "",
    q.get("pn") || "",
    q.get("am") || "",
    !!mc && mc !== "0000",
    !!(q.get("tr") || q.get("am") || q.get("sign")),
    q.get("tn") || "",
  );
}

// EMVCo (BharatQR) data is a list of 2-digit id, 2-digit length, value.
function fields(s: string) {
  const out: Record<string, string> = {};
  for (let i = 0; i + 4 <= s.length;) {
    const length = Number(s.slice(i + 2, i + 4));
    if (!Number.isInteger(length) || i + 4 + length > s.length) return null;
    out[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + length);
    i += 4 + length;
  }
  return out;
}
export function crc16(s: string) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(s)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++)
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function fromEmv(text: string): QrResult {
  const f = fields(text);
  if (!f?.["63"] || crc16(text.slice(0, -4)) !== f["63"].toUpperCase())
    return { error: "This QR is damaged or altered. Do not pay it." };
  if (f["53"] && f["53"] !== "356")
    return { error: "Only rupee payments are supported." };
  const payee = Object.entries(f)
    .filter(([id]) => Number(id) >= 26 && Number(id) <= 51)
    .flatMap(([, v]) => Object.values(fields(v) || {}))
    .find((v) => VPA.test(v));
  if (!payee) return { error: "This is a card payment QR without a UPI ID." };
  const amount = f["54"] || "",
    name = f["59"] || "";
  return details(
    "upi://pay?pa=" + payee + "&pn=" + encodeURIComponent(name),
    payee,
    name,
    amount,
    true,
    f["01"] === "12",
  );
}

// Identifies any scanned text. Nothing is ever opened from here.
export function readQr(raw: string): QrResult {
  const text = raw.trim();
  if (/^upi:\/\/pay\?/i.test(text)) return fromLink(text);
  if (APP.test(text)) return fromLink(text.replace(APP, "upi://pay?"));
  if (/^upi:\/\/(mandate|collect)/i.test(text))
    return {
      error:
        "This QR asks for an autopay mandate or collect request, not a payment. Not supported.",
    };
  if (text.startsWith("000201")) return fromEmv(text);
  if (/^https?:/i.test(text))
    return {
      error: "This QR is a web link, not a payment. It was not opened.",
    };
  return { error: "This is not a UPI payment QR." };
}
export const readUpi = (text: string) => readQr(text).upi || null;

// Link for the phone's UPI app. A QR that fixes the amount is passed unchanged.
export function upiLink(upi: Pick<Upi, "text" | "amount">, amount: string) {
  if (upi.amount) return upi.text;
  try {
    const paise = parse(amount),
      base = upi.text.replace(/([?&])am=[^&]*&?/, "$1").replace(/[?&]$/, "");
    return (
      base +
      "&am=" +
      (paise / 100).toFixed(2) +
      (/[?&]cu=/.test(base) ? "" : "&cu=INR")
    );
  } catch {
    return "";
  }
}
