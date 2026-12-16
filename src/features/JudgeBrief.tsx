export function JudgeBrief({ tryModel }: { tryModel: () => void }) {
  return (
    <div className="brief">
      <section
        style={{
          background: "linear-gradient(120deg,#062558,#00579e)",
          color: "white",
        }}
      >
        <strong>JUDGE BRIEF / STUDENT WALLET</strong>
        <h2>Can I save more and still afford lunch?</h2>
        <div>
          Start with students aged 18+ who receive monthly allowances and pay at
          campus cafés, shops and transit stops.
        </div>
        <button
          className="mt-3 rounded-xl bg-white text-blue-900 px-4"
          onClick={tryModel}
        >
          Try the savings model →
        </button>
      </section>
      <section>
        <strong>01 / Why AI matters</strong>
        <h3>Find spare money before the cycle ends</h3>
        <p>
          Two students can have the same balance and very different weeks ahead.
          On device, a nearest-neighbour model compares seven days of spending
          across four categories with 90 days of demo activity. The five closest
          historical windows predict what each pocket will need.
        </p>
        <p>
          Without that forecast there is no personalised savings move. The
          wallet checks locks and balances independently. Only a tap applies the
          plan.
        </p>
      </section>
      <section>
        <strong>02 / Size of the opportunity</strong>
        <h3>10 lakh eligible students</h3>
        <p>
          Planning estimate for 500 campuses × 2,000 eligible students each.
          Eligibility assumes adult allowance recipients willing and able to
          complete partner KYC. For context,{" "}
          <a
            href="https://www.education.gov.in/sites/upload_files/mhrd/files/statistics-new/AISHE%20Book_2021-22_4.pdf"
            target="_blank"
            rel="noreferrer"
          >
            AISHE 2021–22
          </a>{" "}
          counted 4.33 crore higher education enrolments nationally.
        </p>
        {[
          [12, 100, 100],
          [24, 250, 200],
        ].map(([month, campuses, users]) => (
          <div key={month} className="my-3">
            <b>
              Month {month} · {(campuses * users).toLocaleString("en-IN")}{" "}
              active wallets · {(campuses * users) / 10000}%
            </b>
            <div
              className="my-1 rounded-full overflow-hidden"
              style={{ background: "var(--line)" }}
            >
              <div
                className="h-2 rounded-full bg-sky-500"
                style={{ width: (campuses * users) / 500 + "%" }}
              />
            </div>
            <small>
              {campuses} campuses × {users} monthly payers each
            </small>
          </div>
        ))}
        <p>
          Targets assume 5% then 10% monthly activation on launched campuses.
          Bars compare progress toward 50,000. These are hypotheses, independent
          of the editable sandbox below.
        </p>
      </section>
      <section>
        <strong>03 / Why Paytm</strong>
        <h3>Start at the checkout students revisit</h3>
        <p>
          Paytm reported{" "}
          <a
            href="https://paytm.com/document/ir/financial-results/fy2025-26/Paytm_Earning-Release_Q4-FY-2026.pdf#page=5"
            target="_blank"
            rel="noreferrer"
          >
            1.51 crore subscription merchants in Q4 FY26
          </a>
          . Recruit participating cafés through that network, offer opt-in
          wallet rewards at QR checkout and show each merchant the incentive
          cost per repeat visit. Campus coverage still needs validation.
        </p>
      </section>
      <section>
        <strong>04 / Launch requirements</strong>
        <h3>Domestic pilot · simulated funds today</h3>
        <p>
          <b>RBI</b> — Contract with an RBI-authorised full-KYC PPI issuer. The
          issuer would hold funds, enforce limits, handle KYC, AML, settlement
          and complaints. Paytm would provide the planning interface under an
          approved arrangement. No issuer agreement or approval assumed. Recheck
          operative rules before launch. The{" "}
          <a
            href="https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=62602"
            target="_blank"
            rel="noreferrer"
          >
            April 2026 proposal
          </a>{" "}
          is cited as a draft.
        </p>
        <p>
          <b>NPCI</b> — Enable QR payments only through an{" "}
          <a
            href="https://www.npci.org.in/what-we-do/upi/faqs"
            target="_blank"
            rel="noreferrer"
          >
            eligible PPI and UPI integration
          </a>{" "}
          with issuer authentication and required approvals. Mandates and
          delegation remain simulations. No cross-border payments.
        </p>
        <p>
          <b>IRDAI &amp; SEBI</b> — Education only. Exclude insurance sales,
          investment advice and paid referrals from the pilot. Any expansion
          needs separate review and appropriately licensed or registered
          partners.
        </p>
        <p>
          <b>DPDP</b> — Separate{" "}
          <a
            href="https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf"
            target="_blank"
            rel="noreferrer"
          >
            purpose-specific consent
          </a>{" "}
          for forecasting. Withdrawal stops future forecasts. Before launch,
          implement retention limits, deletion subject to legal duties and a
          grievance channel.
        </p>
      </section>
      <section>
        <strong>05 / 45-day test · Bengaluru</strong>
        <h3>Go only at +5 percentage points</h3>
        <p>
          Across five campuses enrol 1,000 consenting, funded adult users in
          days 1–7. Randomise within campus to manual pockets or AI savings
          plans. Keep rewards identical.
        </p>
        <p>
          One metric — the share of all assigned users making at least three
          settled, unrefunded wallet purchases on distinct days during days
          31–45. Scale if the AI arm beats control by at least 5 points (e.g.
          30% to 35%). Otherwise stop and revise. This is an exploratory
          decision threshold.
        </p>
      </section>
    </div>
  );
}
