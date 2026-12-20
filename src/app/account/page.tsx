import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Account from "../../features/Account";
import { sessionUser, view } from "../../server/auth";

export const metadata = {
  title: "My account · Paytm Pocket AI",
  alternates: { canonical: "/account" },
  robots: { index: false },
};

export default async function Page() {
  const user = await sessionUser(
    (await cookies()).get("pocket_session")?.value,
  );
  if (!user) redirect("/login");
  return <Account initial={view(user)} />;
}
