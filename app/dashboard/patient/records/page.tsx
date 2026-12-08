import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import PatientMedicalRecordsView, {
  type MedicalRecordAppointment,
  type PatientBaselineProfile,
} from "@/components/dashboard/PatientMedicalRecordsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function PatientMedicalRecordsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "patient" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: patientBaseline }, { data: appointments }] = await Promise.all([
    supabase
      .from("patient_profiles")
      .select(
        `
        user_id,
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
      .maybeSingle(),
    supabase
      .from("appointments")
      .select(
        `
        id,
        appointment_number,
        patient_id,
        doctor_id,
        consultation_type,
        consultation_method,
        scheduled_at,
        completed_at,
        status,
        chief_complaint,
        symptoms,
        symptom_duration,
        relevant_medical_history,
        is_follow_up,
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          user_id,
          specialty,
          prc_license_number,
          ptr_number,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        ),
        attachments:appointment_attachments(
          id,
          uploaded_by,
          file_name,
          file_path,
          mime_type,
          file_size_bytes,
          description,
          created_at
        ),
        consultation_record:consultation_records(
          id,
          chief_complaint,
          clinical_assessment,
          diagnosis,
          treatment_plan,
          clinical_notes,
          recommended_follow_up_date,
          follow_up_notes,
          created_at,
          updated_at
        ),
        prescriptions(
          id,
          prescription_number,
          medications,
          additional_notes,
          issued_at
        ),
        medical_certificates(
          id,
          certificate_number,
          diagnosis_summary,
          recommendation,
          rest_days,
          valid_from,
          valid_until,
          remarks,
          issued_at
        )
      `
      )
      .eq("patient_id", profile.id)
      .order("scheduled_at", { ascending: false }),
  ]);

  return (
    <PatientMedicalRecordsView
      profile={profile}
      patientBaseline={(patientBaseline as PatientBaselineProfile | null) ?? null}
      appointments={(appointments as unknown as MedicalRecordAppointment[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function PatientMedicalRecordsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading medical records..." />}>
      <PatientMedicalRecordsContent />
    </Suspense>
  );
}
