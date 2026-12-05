import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import DoctorPatientsView, {
  type DoctorPatientAppointment,
} from "@/components/dashboard/DoctorPatientsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function DoctorPatientsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "doctor" && profile.role !== "super_admin") {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: appointments } = await supabase
    .from("appointments")
    .select(
      `
      id,
      appointment_number,
      patient_id,
      consultation_type,
      consultation_method,
      scheduled_at,
      completed_at,
      status,
      chief_complaint,
      patient:profiles!appointments_patient_id_fkey(
        id,
        full_name,
        email,
        mobile_number,
        patient_profile:patient_profiles(
          date_of_birth,
          sex,
          complete_address,
          existing_medical_conditions,
          allergies,
          current_medications
        )
      ),
      consultation_record:consultation_records(
        id,
        chief_complaint,
        diagnosis,
        treatment_plan,
        recommended_follow_up_date,
        created_at
      ),
      prescriptions(
        id,
        prescription_number,
        issued_at
      ),
      medical_certificates(
        id,
        certificate_number,
        diagnosis_summary,
        issued_at
      )
    `
    )
    .eq("doctor_id", profile.id)
    .order("scheduled_at", { ascending: false });

  return (
    <DoctorPatientsView
      profile={profile}
      appointments={(appointments as unknown as DoctorPatientAppointment[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function DoctorPatientsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading patients..." />}>
      <DoctorPatientsContent />
    </Suspense>
  );
}
