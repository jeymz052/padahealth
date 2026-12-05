import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import ProfileSettingsView, {
  type DoctorSettingsData,
} from "@/components/dashboard/ProfileSettingsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function DoctorProfileContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "doctor" && profile.role !== "super_admin") {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: doctorData } = await supabase
    .from("doctor_profiles")
    .select(
      `
      specialty,
      prc_license_number,
      ptr_number,
      bio,
      years_of_experience
    `
    )
    .eq("user_id", profile.id)
    .maybeSingle();

  return (
    <ProfileSettingsView
      profile={profile}
      doctorData={(doctorData as DoctorSettingsData | null) ?? null}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function DoctorProfilePage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading profile settings..." />}>
      <DoctorProfileContent />
    </Suspense>
  );
}
