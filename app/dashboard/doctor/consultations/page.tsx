import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import DoctorConsultationsView, {
  type DoctorAppointmentDetail,
  type PatientHistorySummary,
} from "@/components/dashboard/DoctorConsultationsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function DoctorConsultationsContent() {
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
      doctor_id,
      consultation_type,
      consultation_method,
      scheduled_at,
      status,
      chief_complaint,
      symptoms,
      symptom_duration,
      relevant_medical_history,
      is_follow_up,
      medical_certificate_requested,
      consultation_link,
      started_at,
      completed_at,
      patient:profiles!appointments_patient_id_fkey(
        id,
        full_name,
        email,
        mobile_number,
        patient_profile:patient_profiles(
          date_of_birth,
          sex,
          complete_address,
          emergency_contact_name,
          emergency_contact_relationship,
          emergency_contact_phone,
          existing_medical_conditions,
          allergies,
          current_medications
        )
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
        created_at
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
    .eq("doctor_id", profile.id)
    .order("scheduled_at", { ascending: false });

  const patientIds = Array.from(
    new Set((appointments ?? []).map((a) => a.patient_id).filter(Boolean))
  );

  let previousRecords: PatientHistorySummary[] = [];
  if (patientIds.length > 0) {
    const { data: historyRows } = await supabase
      .from("consultation_records")
      .select(
        `
        id,
        appointment_id,
        patient_id,
        chief_complaint,
        diagnosis,
        treatment_plan,
        recommended_follow_up_date,
        created_at
      `
      )
      .in("patient_id", patientIds)
      .order("created_at", { ascending: false });

    previousRecords = (historyRows as PatientHistorySummary[]) ?? [];
  }

  const { data: doctorProfileRow } = await supabase
    .from("doctor_profiles")
    .select("fb_link")
    .eq("user_id", profile.id)
    .maybeSingle();

  return (
    <DoctorConsultationsView
      profile={profile}
      appointments={(appointments as unknown as DoctorAppointmentDetail[]) ?? []}
      previousRecords={previousRecords}
      doctorFbLink={doctorProfileRow?.fb_link ?? null}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function DoctorConsultationsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading consultations..." />}>
      <DoctorConsultationsContent />
    </Suspense>
  );
}
