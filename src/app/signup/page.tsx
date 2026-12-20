import AuthForm from "../../features/AuthForms";

export const metadata = {
  title: "Create account · Paytm Pocket AI",
  alternates: { canonical: "/signup" },
  robots: { index: false },
};

export default function Page() {
  return <AuthForm mode="signup" />;
}
