import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import AdminDashboardView from "@/components/dashboard/AdminDashboardView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess, type 
  AdminDashboardStats,
  AppointmentRow,
  DoctorPerformanceRow,
  PaymentMethodOption,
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

async function AdminDashboardContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (!hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [
    { data: appointments },
    { data: statsRow },
    { data: doctorPerfRows },
    { data: paymentMethodRows },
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
        payment_method_name,
        payment_reference_number,
        payment_proof_url,
        requested_reschedule_at,
        reschedule_reason,
        reschedule_status,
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
    supabase.from("doctor_performance_stats").select("*"),
    supabase
      .from("payment_methods")
      .select(
        "id, name, account_name, account_number, instructions, qr_code_url, is_active, sort_order"
      )
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <AdminDashboardView
      profile={profile}
      appointments={(appointments as unknown as AppointmentRow[]) ?? []}
      stats={(statsRow as AdminDashboardStats) ?? EMPTY_STATS}
      doctorPerformance={(doctorPerfRows as DoctorPerformanceRow[]) ?? []}
      paymentMethods={(paymentMethodRows as PaymentMethodOption[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading admin dashboard..." />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
