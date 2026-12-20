import { connection } from "next/server";
import { simulated } from "../server/deliver";
import "@fontsource-variable/inter";
import "./style.css";
import Guide from "../components/Guide";
const title =
    "Paytm Pocket AI — Smart Wallet, AI Budgeting & Financial Insights",
  description =
    "Discover Paytm Pocket AI, a hackathon concept exploring smart wallet pockets, spending insights, budget planning and AI-powered financial guidance.";
export const metadata = {
  metadataBase: new URL("https://paytm-pocket-ai-studio.vercel.app"),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    url: "/",
    type: "website",
    siteName: "Paytm Pocket AI (concept)",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title, description },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en">
      <body>
        <div
          className="demoBanner"
          data-local-otp={simulated() ? "yes" : "no"}
          role="note"
        >
          Simulated wallet · No real funds
          {simulated() ? " · Local OTP demo. Use fictional details only." : ""}
        </div>
        {children}
        <Guide />
      </body>
    </html>
  );
}
