import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import ProfileSettingsView from "@/components/dashboard/ProfileSettingsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function SecretaryProfileContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  return (
    <ProfileSettingsView
      profile={profile}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryProfilePage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading profile settings..." />}>
      <SecretaryProfileContent />
    </Suspense>
  );
}
