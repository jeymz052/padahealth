import { Suspense } from "react";
import { redirect } from "next/navigation";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import SecretaryDashboardView from "@/components/dashboard/SecretaryDashboardView";
import { hasSuperAdminAccess, type 
  AdminDashboardStats,
  AppointmentRow,
 } from "@/lib/types/dashboard";

const EMPTY_STATS: AdminDashboardStats = {
  total_consultations_today: 0,
  pending_appointments: 0,
  confirmed_appointments: 0,
  ongoing_consultations: 0,
  completed_consultations: 0,
  cancelled_appointments: 0,
  total_revenue_today: 0,
  total_revenue_this_month: 0,
};

async function SecretaryDashboardContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: appointments }, { data: statsRow }] = await Promise.all([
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
        patient:profiles!appointments_patient_id_fkey(full_name, email),
        doctor:doctor_profiles!appointments_doctor_id_fkey(
          user_id,
          specialty,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      `
      )
      .order("scheduled_at", { ascending: false })
      .limit(50),
    supabase.from("admin_dashboard_stats").select("*").maybeSingle(),
  ]);

  return (
    <SecretaryDashboardView
      profile={profile}
      appointments={(appointments as unknown as AppointmentRow[]) ?? []}
      stats={(statsRow as AdminDashboardStats) ?? EMPTY_STATS}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryDashboardPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading secretary dashboard..." />}>
      <SecretaryDashboardContent />
    </Suspense>
  );
}
