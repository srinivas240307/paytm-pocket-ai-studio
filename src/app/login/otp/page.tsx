import OtpLogin from "../../../features/OtpLogin";

export const metadata = {
  title: "Log in with OTP · Paytm Pocket AI",
  alternates: { canonical: "/login/otp" },
  robots: { index: false },
};

export default function Page() {
  return <OtpLogin />;
}
