import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import ProfileSettingsView, {
  type PatientSettingsData,
} from "@/components/dashboard/ProfileSettingsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function PatientProfileContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "patient" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: patientData } = await supabase
    .from("patient_profiles")
    .select(
      `
      date_of_birth,
      sex,
      complete_address,
      emergency_contact_name,
      emergency_contact_relationship,
      emergency_contact_phone,
      existing_medical_conditions,
      allergies,
      current_medications
    `
    )
    .eq("user_id", profile.id)
    .maybeSingle();

  return (
    <ProfileSettingsView
      profile={profile}
      patientData={(patientData as PatientSettingsData | null) ?? null}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function PatientProfilePage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading profile settings..." />}>
      <PatientProfileContent />
    </Suspense>
  );
}
