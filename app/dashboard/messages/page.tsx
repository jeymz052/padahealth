import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import MessengerView from "@/components/messenger/MessengerView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function MessengerContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  const canUseMessenger =
    profile.role === "patient" ||
    profile.role === "secretary" ||
    hasSuperAdminAccess(profile);

  if (!canUseMessenger) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  return (
    <MessengerView
      profile={profile}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen />}>
      <MessengerContent />
    </Suspense>
  );
}
