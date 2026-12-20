import type { Entry } from "../data/seedData";

export const BANK_OPENING = 5000000; // ₹50,000 in the simulated bank account
export const transferKinds = [
  "Send",
  "BankSend",
  "SendPending",
  "SendFail",
  "Request",
];
export const bankBalance = (log: Entry[], u: string) =>
  log
    .filter((e) => e.u === u && e.k === "BankSend")
    .reduce((left, e) => left - e.amount, BANK_OPENING);

export const statusOf = (log: Entry[], e: Entry) =>
  e.k === "SendFail"
    ? "Failed"
    : e.k === "Request"
      ? "Requested"
      : e.k === "SendPending"
        ? log.some((z) => z.of === e.id)
          ? "Resolved"
          : "Pending"
        : "Success";

export const checks = {
  Mobile: /^[6-9]\d{9}$/,
  UPI: /^[\w.-]+@[\w.-]+$/,
  IFSC: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  Account: /^\d{9,18}$/,
};

// Equal shares in paise; the first people carry any remainder.
export const shares = (total: number, people: number) =>
  Array.from(
    { length: people },
    (_, i) => Math.floor(total / people) + (i < total % people ? 1 : 0),
  );
