import { Suspense } from "react";
import AuthScreen from "@/components/auth/AuthScreen";

async function AuthContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const params = await searchParams;
  const defaultMode = params.mode === "signup" ? "signup" : "signin";

  return (
    <AuthScreen
      defaultMode={defaultMode}
      initialError={params.error ?? null}
    />
  );
}

export default function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreen defaultMode="signin" />}>
      <AuthContent searchParams={searchParams} />
    </Suspense>
  );
}
