import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import SecretaryPatientsView, {
  type SecretaryPatientRecord,
} from "@/components/dashboard/SecretaryPatientsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";

async function SecretaryPatientsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: patients } = await supabase
    .from("profiles")
    .select(
      `
      id,
      full_name,
      email,
      mobile_number,
      created_at,
      patient_profile:patient_profiles(
        date_of_birth,
        sex,
        complete_address,
        emergency_contact_name,
        emergency_contact_phone,
        existing_medical_conditions,
        allergies,
        current_medications
      ),
      appointments:appointments!appointments_patient_id_fkey(
        id,
        appointment_number,
        consultation_type,
        consultation_method,
        scheduled_at,
        status,
        chief_complaint,
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      )
    `
    )
    .eq("role", "patient")
    .order("created_at", { ascending: false });

  return (
    <SecretaryPatientsView
      profile={profile}
      patients={(patients as unknown as SecretaryPatientRecord[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryPatientsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading patients..." />}>
      <SecretaryPatientsContent />
    </Suspense>
  );
}
