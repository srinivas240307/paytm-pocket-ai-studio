import AuthForm from "../../features/AuthForms";

export const metadata = {
  title: "Log in · Paytm Pocket AI",
  alternates: { canonical: "/login" },
  robots: { index: false },
};

export default function Page() {
  return <AuthForm mode="login" />;
}
