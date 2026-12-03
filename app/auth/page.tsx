import { Suspense } from "react";
import AuthScreen from "@/components/auth/AuthScreen";

async function AuthContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const defaultMode = params.mode === "signup" ? "signup" : "signin";
  const nextPath =
    params.next && params.next.startsWith("/") ? params.next : "/dashboard";

  return (
    <AuthScreen
      defaultMode={defaultMode}
      initialError={params.error ?? null}
      nextPath={nextPath}
    />
  );
}

export default function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreen defaultMode="signin" />}>
      <AuthContent searchParams={searchParams} />
    </Suspense>
  );
}
