import { create } from "zustand";

// What each screen is for. Shown instantly and given to the AI as context.
export const pages: Record<string, string> = {
  Home: "Your balance with the Add Money, Send Money, Scan & Pay and History buttons, safe-to-spend today, the 7-day spend chart and your pockets. Add Money adds simulated money: enter an amount, tap Preview, type the confirmation code (or your Pocket AI password when logged in), then Confirm & Apply.",
  "Send Money":
    "Pick a contact or enter a mobile number, UPI ID, bank account or QR, type the amount, review and confirm. Also request, split, history, balance and My QR. Transfers here are simulated.",
  Pockets:
    "Money is split into pockets. Tap one to rename it, set a limit, protect it or transfer.",
  "Scan & Pay":
    "Scan a real UPI QR to pay in your own UPI app, or pick a demo merchant to try the wallet.",
  "Ramya AI":
    "Ask about Paytm, its history, products and payment gateway, or a budget question. Plans change nothing until you apply them.",
  Activity: "Every transaction. Tap one for its receipt or to refund it.",
  "What If": "Try a purchase amount and see the effect without paying.",
  "Family Wallet": "A parent sends a locked allowance and approves requests.",
  "Merchant Circles": "Cafe stamps, rewards and merchant campaigns.",
  Platform: "Simulated payouts to delivery partners.",
  "Financial Growth": "Optional, consent-based money education.",
  Analytics: "Charts of spending and balance over time.",
  "Business Impact": "Hypothetical business scenarios for the wallet.",
  "Wallet studio": "Pocket rules, group trips, bills and forecasts.",
  "/signup":
    "Create an account. Email and mobile each get their own 6-digit code.",
  "/login": "Log in with your password or a one-time code.",
  "/login/otp":
    "Enter your mobile number and tap Get OTP. The phone fills the code where it can.",
  "/forgot": "Reset your password with a one-time code.",
  "/account":
    "Your profile, demo UPI setup (device check, bank link, UPI ID, PIN via provider screen), rewards, insights and contact details.",
};

export const useGuide = create<{
  view: string;
  summary: string;
  hidden: boolean;
  touring: boolean;
  hide: (hidden: boolean) => void;
}>((set) => ({
  view: "",
  summary: "",
  hidden: false,
  touring: false,
  hide(hidden) {
    localStorage.setItem("pocket-guide-hidden", String(hidden));
    set({ hidden });
  },
}));
