import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import PatientDashboardView from "@/components/dashboard/PatientDashboardView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess, type  AppointmentRow  } from "@/lib/types/dashboard";

async function PatientDashboardContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "patient" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [
    { data: appointments },
    { count: rxCount },
    { count: mcCount },
    { data: settingsRow },
  ] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        `
        id,
        appointment_number,
        patient_id,
        doctor_id,
        is_next_available_doctor,
        consultation_type,
        consultation_method,
        scheduled_at,
        status,
        chief_complaint,
        total_amount,
        payment_status,
        consultation_link,
        medical_certificate_requested,
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          user_id,
          specialty,
          fb_link,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      `
      )
      .eq("patient_id", profile.id)
      .order("scheduled_at", { ascending: false }),
    supabase
      .from("prescriptions")
      .select("id", { count: "exact", head: true })
      .eq("patient_id", profile.id),
    supabase
      .from("medical_certificates")
      .select("id", { count: "exact", head: true })
      .eq("patient_id", profile.id),
    supabase
      .from("system_settings")
      .select("medical_certificate_fee")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return (
    <PatientDashboardView
      profile={profile}
      appointments={(appointments as unknown as AppointmentRow[]) ?? []}
      prescriptionCount={rxCount ?? 0}
      certificateCount={mcCount ?? 0}
      unreadNotifications={unreadNotifications}
      medCertFee={Number(settingsRow?.medical_certificate_fee ?? 200)}
    />
  );
}

export default function PatientDashboardPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading patient dashboard..." />}>
      <PatientDashboardContent />
    </Suspense>
  );
}
