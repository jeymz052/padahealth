import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import {
  hasSuperAdminAccess,
  type ConsultationTypeOption,
} from "@/lib/types/dashboard";
import AdminStaffView, {
  type StaffMemberRow,
} from "@/components/dashboard/AdminStaffView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function AdminStaffContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (!hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: staff }, { data: consultationTypes }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        `
      id,
      role,
      has_admin_access,
      full_name,
      email,
      mobile_number,
      is_active,
      created_at,
      doctor_profile:doctor_profiles(
        specialty,
        prc_license_number,
        is_available,
        is_accepting_patients
      )
    `
      )
      .in("role", ["doctor", "secretary", "super_admin"])
      .order("created_at", { ascending: false }),
    supabase
      .from("consultation_types")
      .select("code, name, tier, base_fee, description")
      .eq("is_active", true)
      .order("base_fee", { ascending: true }),
  ]);

  return (
    <AdminStaffView
      profile={profile}
      staff={(staff as unknown as StaffMemberRow[]) ?? []}
      consultationTypes={(consultationTypes as ConsultationTypeOption[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function AdminStaffPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading doctors & staff..." />}>
      <AdminStaffContent />
    </Suspense>
  );
}
