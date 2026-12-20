import AuthForm from "../../features/AuthForms";

export const metadata = {
  title: "Reset password · Paytm Pocket AI",
  alternates: { canonical: "/forgot" },
  robots: { index: false },
};

export default function Page() {
  return <AuthForm mode="forgot" />;
}
