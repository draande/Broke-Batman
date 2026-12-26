import { AuthForm } from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default function DemoPage() {
  const demoEnabled =
    process.env.NODE_ENV !== "production" ||
    process.env.DEMO_ENABLED === "true";
  return <AuthForm demoMode demoEnabled={demoEnabled} />;
}
