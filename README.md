# Paytm Pocket AI

[Live wallet](https://paytm-pocket-ai-studio.vercel.app/) · [Judge brief](https://paytm-pocket-ai-studio.vercel.app/#judges) · [Demo script](SUBMISSION.md)

Tap the floating rupee coin to explore pocket balances. The seven-day graph updates with simulated purchases and refunds. Use the pause button to disable motion.

One Wallet. Multiple Pockets. Smarter Money.

A mobile-first hackathon simulation. Everything runs locally by default. Demo identities, payouts, merchants, QR codes, balances, rewards and receipts are fictional.

## Start locally

Tested with Node 24, npm 11 and Google Chrome on macOS. Install dependencies once with network access or a populated npm cache.

```sh
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3100
```

Open [the wallet](http://127.0.0.1:3100). Use the avatar to change profiles, or open the upper right menu for the ecosystem, settings, clock and guided walkthrough. Desktop also has a judge panel. For development, use `npm run dev -- -p 3100` with the production server stopped.

For automated checks run these in a second terminal with the production server running. Playwright uses installed Google Chrome. Set POCKET_URL to target another local port.

```sh
npm run lint
npm run typecheck
npm test
npm run e2e
```

To reset, use Menu → Reset Demo State → Reset All Data. This clears local progress for this browser origin. Launch Demo uses an isolated in-memory copy. Skip or Finish returns to your exploration ledger. The timer is a pacing cue. Use Next to navigate. It never authorises a payment.

## Why a wallet and not UPI pass-through?

The student can earmark a funded allowance, keep emergency money out of checkout and use a merchant reward later. Each payment changes both the remaining daily plan and the merchant’s loyalty record. The question to test is whether those benefits lead to more funded days and repeat visits. The app makes no claims about comparative payment performance.

## Architecture

```text
Home / QR simulation / Coach / Merchant / Platform
                 ↓
       proposed typed operation
                 ↓
     explicit user confirmation
                 ↓
 local checks → ledger entry → Zustand snapshot → localStorage v2
                 ↓
 pocket balances • receipts • merchant books • Trust Ledger
                 ↓
 allowance • 90-day analytics • hypothesis scorecard
```

- src/data/seedData.ts sets the demonstration clock, identity fixtures and opening ledger. src/engine/walletEngine.ts validates and records operations with unique IDs, keeps credits separate from rewards, and appends linked reversals. Transfers sum to zero across the affected accounts. src/engine/invariants.ts independently checks five conditions and runs four rejection probes on a disposable fixture.
- src/engine/safeToSpend.ts computes integer-paise planning rates. At cycle opening, (₹10,000 − ₹3,000) ÷ 20 = ₹350. Lunch leaves ₹100 today. Replanning the remaining ₹6,750 over 20 days yields ₹337.50/day. A ₹2,500 purchase changes the planning rate to ₹225 from reset or ₹212.50 after lunch. What If never makes that purchase.
- Advance simulated IST time under Scan & Pay → Failure Lab. To repeat the same transaction, advance 60 seconds. Try five qualifying cafe visits, then apply a voucher at checkout. The ₹10 reward requires an order of at least ₹100. New funded campaigns take precedence. Redeem into Reward Cash. A refund removes available redeemed credit and offsets already spent credit against future earnings.
- To test the coach, ask for a ₹2,000 plan and approve the next-cycle rule as Arjun. Advance 20 days, then fund the next cycle on Home. Current-cycle changes require their own preview. The forecast assumes a 20-day planning window and eligible Shopping funds from the next allowance. Analytics uses the previous seven daily expense totals as a rolling mean, excludes the predicted day, and compares 30-day periods.
- src/engine/aiAdvisor.ts handles the supported questions locally. Optional server hints use OPENAI_API_KEY or GEMINI_API_KEY in .env.local, followed by a restart. No key is required. Opt-in shares a topic index and language, excluding raw messages, personal identifiers and balances. The provider can supply an explanation only. The local engine computes amounts and validates changes.
- src/features/modules.tsx includes the ecosystem views. Ramesh can switch demo outlets. Sunita manages family transfers. The platform can simulate a failed batch item and retry it. Growth permissions are local and revocable. Business Impact uses independent hypothetical cohort inputs and reports estimated monthly flows separately from stored principal.

## Limits

Use one tab. This is browser-local persistence with a paused simulation clock, no backend settlement, real user authentication, synchronisation or tamper resistance. The scanner and voice transcript are simulated. Local operation requires the Next server to be running. No public deployment or external payment service is involved. Supported coach prompts and key checkout screens have four languages. Some detail screens, labels and diagnostics are English. Forecasts are illustrative. Any launch would require issuer, RBI PPI and DPDP review. No approval or affiliation is claimed.

## 90-second presenter script

| Time | Action and narration |
| --- | --- |
| 0–7 | Launch Demo. “Arjun just received ₹10,000. Why would he keep it in a wallet?” |
| 7–17 | Next, Confirm & Apply. “Six pockets protect ₹3,000 for savings and emergencies. That gives him ₹350 to spend today.” |
| 17–25 | Next. “He scans Bengaluru Cafe. Lunch costs ₹250. The wallet recognises the merchant and suggests Food.” |
| 25–36 | Next, Confirm & Pay. “Arjun approves. Food falls to ₹2,750. The number that matters for his next purchase is ₹100 left today.” |
| 36–43 | Next. “One stamp and ₹10 earned. The reward stays separate until he redeems it.” |
| 43–50 | Next. “Now he wants ₹2,500 headphones. His shopping pocket holds only ₹1,500.” |
| 50–61 | Next, Review Payment Options, Cancel. “We show the gap, keep his emergency reserve locked and let him preview a split without spending anything.” |
| 61–70 | Next. “Ramesh sees the same reference, ₹250 collected and a loyalty stamp. One event updates both sides.” |
| 70–80 | Next, Financial Growth, toggle a topic. “A parent can fund a purpose. Arjun decides whether his activity informs financial education.” |
| 80–90 | Next, change adoption. “Could this increase funded days? UPI helps people move money. Paytm Pocket AI helps people plan, protect and spend it.” |

Optional Q&A, 10 seconds after Finish. Select Try to break it in the judge panel. “The engine rejects a duplicate tap, a replay, a locked debit and a second refund. The demo ledger is untouched.”

## Wallet limits and appearance

Use the moon or sun in the header to change themes. Your choice persists in this browser. Open RBI limits from Home to inspect usage. Switch tabs and move the slider to preview a top-up or transfer against the limit without mutating the ledger. The percentage uses balances from this device, not bank data.

The [RBI PPI FAQ](https://rbi.org.in/commonman/english/Scripts/FAQs.aspx?Id=2812) informs selected safeguards. The default full-KYC scenario caps principal at ₹2 lakh and ordinary outgoing transfers at ₹10,000 per month for non-registered recipients. Arjun’s optional non-cash small-PPI scenario caps principal and monthly loads at ₹10,000 each and financial-year loads at ₹1,20,000. No outgoing peer transfers are permitted there. Same-wallet refunds can exceed the cap. Demo limits begin at the initial funding event. Prior-cycle history is for analytics. This is an educational model of a hypothetical issuer. See the [RBI licence notice](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=62621).
