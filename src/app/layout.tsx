import "@fontsource-variable/inter";
import "./style.css";
export const metadata = { title: "Paytm Pocket AI · Wallet lab" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
