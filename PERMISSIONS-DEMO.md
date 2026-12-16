# Paytm Pocket AI · Permissions preview

Concept inspired by reported industry direction & RBI Draft PPI Guidelines (2026)

This independent hackathon prototype does not use live NPCI infrastructure, authenticate audio, verify identities, assess creditworthiness or move real money. The [RBI announcement of April 22, 2026](https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=62602) describes a draft. The wallet limits shown are a selective simulation. No regulatory approval is implied.

## Demo route

1. Open /#mandates. Grant Pocket AI ₹200 per IST day from Food, with Food as its only category. The expiry uses the simulated date. Try the ₹250 cafe purchase. Inspect the block or choose Review manually to start a separate checkout. No exception changes the mandate.
2. Change the amount to ₹150 and run the agent transaction. Inspect the remaining allowance. Use Advance to midnight IST to see the daily counter reset. Revoke and try again. Open AI Action Log to compare proposals and outcomes.
3. Under Scan & Pay, choose Voice to confirm and a sample in Hindi, Telugu, Kannada or English. Close the preview. Check the balance. The samples are scripted and never use a microphone. Try interoperable QR, choose Food, enter ₹100 and enable the urgent flag. Cancel at the additional review.
4. Under Family Wallet → Pocket Circle, open Parent view and grant Arjun spending authority. Switch to Arjun and attempt ₹250. Ask Parent, then switch to Sunita and decline. The debit source for an authorised Circle payment is Sunita's pocket. The child’s own wallet is separate.
5. Home → Why? → Manage subscriptions. Reserve the ₹499 study pass. Opening allowance changes from ₹350 to ₹325.05. The funds remain in principal and are locked. This is a reserve, not an automatic payment.
6. Under Compliance & Consent, enable merchant offer personalisation and look at Home. Revoke it and check that the picks disappear. Download the JSON receipt. Financial education has independent preferences.
7. Use Ramesh’s dashboard to preview an AI Campaign Copilot suggestion. Change assumed repeat visits and gross margin. The forecast deducts the full incentive budget. Only Approve & Launch Campaign creates a simulated campaign.

## What the demo verifies

Ledger values use integer paise. A new action is committed only after all wallet invariants pass. Cap usage counts executed payments by permission and IST day. Refunds do not replenish mandate authority. Controls and audit history are browser-local. The log is append-only in the application, not tamper-proof storage. Resetting the demo or clearing browser data removes it.

The clock advances through demo controls. Rules use fictional historical payments and an explicit urgency flag. They are not a fraud detection service. Text prompts and approvals use local deterministic calculations. No API credentials are required for this preview.
