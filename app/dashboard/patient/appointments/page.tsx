import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import PatientAppointmentsPageView, {
  type PatientAppointmentDetail,
} from "@/components/dashboard/PatientAppointmentsPageView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function PatientAppointmentsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "patient" && !hasSuperAdminAccess(profile)) {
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
      doctor_id,
      is_next_available_doctor,
      consultation_type,
      consultation_method,
      scheduled_at,
      status,
      chief_complaint,
      symptoms,
      symptom_duration,
      relevant_medical_history,
      is_follow_up,
      parent_appointment_id,
      consultation_fee,
      medical_certificate_requested,
      medical_certificate_fee,
      total_amount,
      payment_status,
      payment_method_name,
      payment_reference_number,
      payment_proof_url,
      requested_reschedule_at,
      reschedule_reason,
      reschedule_status,
      confirmed_at,
      started_at,
      completed_at,
      cancelled_at,
      cancellation_reason,
      consultation_link,
      secretary_notes,
      created_at,
      doctor:doctor_profiles!appointments_doctor_id_fkey(
        user_id,
        specialty,
        fb_link,
        profile:profiles!doctor_profiles_user_id_fkey(full_name)
      ),
      attachments:appointment_attachments(
        id,
        file_name,
        file_path,
        mime_type,
        file_size_bytes
      ),
      consultation_record:consultation_records(
        id,
        chief_complaint,
        clinical_assessment,
        diagnosis,
        treatment_plan,
        clinical_notes,
        recommended_follow_up_date,
        follow_up_notes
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
    .order("scheduled_at", { ascending: false });

  return (
    <PatientAppointmentsPageView
      profile={profile}
      appointments={(appointments as unknown as PatientAppointmentDetail[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function PatientAppointmentsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading appointments..." />}>
      <PatientAppointmentsContent />
    </Suspense>
  );
}
