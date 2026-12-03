import { Suspense } from "react";
import { redirect } from "next/navigation";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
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
    <Suspense fallback={<PadaLoadingScreen label="Loading your dashboard..." />}>
      <DashboardRedirect />
    </Suspense>
  );
}
