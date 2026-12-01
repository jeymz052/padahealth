import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import DoctorDashboardView from "@/components/dashboard/DoctorDashboardView";
import type { AppointmentRow } from "@/lib/types/dashboard";

async function DoctorDashboardContent() {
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
      is_next_available_doctor,
      consultation_type,
      consultation_method,
      scheduled_at,
      status,
      chief_complaint,
      total_amount,
      payment_status,
      medical_certificate_requested,
      patient:profiles!appointments_patient_id_fkey(full_name, email)
    `
    )
    .eq("doctor_id", profile.id)
    .order("scheduled_at", { ascending: false });

  return (
    <DoctorDashboardView
      profile={profile}
      appointments={(appointments as unknown as AppointmentRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function DoctorDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F7F8] text-sm text-[#4F6D7A]">
          Loading doctor dashboard...
        </div>
      }
    >
      <DoctorDashboardContent />
    </Suspense>
  );
}
