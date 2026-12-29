import LoginPage from "@/modules/auth/pages/login-page";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <LoginPage error={(await searchParams).error === "1"} />;
}
