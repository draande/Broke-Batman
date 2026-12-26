import { AuthForm } from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string | string[] }>;
}) {
  const params = await searchParams;
  const demoMode = params.demo === "1";
  const demoEnabled =
    process.env.NODE_ENV !== "production" ||
    process.env.DEMO_ENABLED === "true";
  return <AuthForm demoMode={demoMode} demoEnabled={demoEnabled} />;
}
