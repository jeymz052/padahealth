import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import SecretaryBookingsView, {
  type SecretaryBookingRow,
  type SecretaryDoctorOption,
} from "@/components/dashboard/SecretaryBookingsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function SecretaryBookingsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: bookings }, { data: doctors }] = await Promise.all([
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
        symptoms,
        symptom_duration,
        relevant_medical_history,
        consultation_fee,
        medical_certificate_fee,
        total_amount,
        payment_status,
        payment_method_name,
        payment_reference_number,
        payment_proof_url,
        requested_reschedule_at,
        reschedule_reason,
        reschedule_status,
        medical_certificate_requested,
        consultation_link,
        secretary_notes,
        created_at,
        patient:profiles!appointments_patient_id_fkey(
          full_name,
          email,
          mobile_number,
          patient_profile:patient_profiles(
            date_of_birth,
            sex,
            complete_address,
            emergency_contact_name,
            emergency_contact_phone,
            existing_medical_conditions,
            allergies,
            current_medications
          )
        ),
        appointment_attachments(
          id,
          file_name,
          file_path,
          mime_type,
          file_size_bytes
        ),
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          user_id,
          specialty,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      `
      )
      .neq("status", "cancelled")
      .order("scheduled_at", { ascending: false }),
    supabase
      .from("doctor_profiles")
      .select(
        `
        user_id,
        specialty,
        is_available,
        is_accepting_patients,
        profile:profiles!doctor_profiles_user_id_fkey(full_name)
      `
      )
      .order("specialty", { ascending: true }),
  ]);

  return (
    <SecretaryBookingsView
      profile={profile}
      bookings={(bookings as unknown as SecretaryBookingRow[]) ?? []}
      doctors={(doctors as unknown as SecretaryDoctorOption[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryBookingsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading bookings..." />}>
      <SecretaryBookingsContent />
    </Suspense>
  );
}
