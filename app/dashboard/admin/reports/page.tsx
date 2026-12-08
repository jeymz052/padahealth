import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import AdminReportsView from "@/components/dashboard/AdminReportsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess, type 
  AdminDashboardStats,
  AppointmentRow,
  DoctorPerformanceRow,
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

async function AdminReportsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (!hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: statsRow }, { data: doctorPerf }, { data: appointments }] =
    await Promise.all([
      supabase.from("admin_dashboard_stats").select("*").maybeSingle(),
      supabase.from("doctor_performance_stats").select("*"),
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
          medical_certificate_requested
        `
        )
        .order("scheduled_at", { ascending: false }),
    ]);

  return (
    <AdminReportsView
      profile={profile}
      stats={(statsRow as AdminDashboardStats) ?? EMPTY_STATS}
      doctorPerf={(doctorPerf as DoctorPerformanceRow[]) ?? []}
      appointments={(appointments as unknown as AppointmentRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading revenue reports..." />}>
      <AdminReportsContent />
    </Suspense>
  );
}
