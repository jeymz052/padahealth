import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";

async function DashboardRedirect() {
  const { profile } = await requireUserProfile();
  redirect(ROLE_HOME_PATH[profile.role] ?? "/dashboard/patient");
  return null;
}

export default function DashboardIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F7F8] text-sm text-[#4F6D7A]">
          Loading your dashboard...
        </div>
      }
    >
      <DashboardRedirect />
    </Suspense>
  );
}
