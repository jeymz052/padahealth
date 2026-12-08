import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import SecretarySchedulesView, {
  type StaffDoctorRow,
  type StaffScheduleRow,
} from "@/components/dashboard/SecretarySchedulesView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function SecretarySchedulesContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: doctors }, { data: schedules }] = await Promise.all([
    supabase
      .from("doctor_profiles")
      .select(
        `
        user_id,
        specialty,
        supports_chat,
        supports_video,
        is_available,
        is_accepting_patients,
        profile:profiles!doctor_profiles_user_id_fkey(full_name, email)
      `
      )
      .order("specialty", { ascending: true }),
    supabase
      .from("doctor_schedules")
      .select("id, doctor_id, day_of_week, start_time, end_time, is_active")
      .order("day_of_week", { ascending: true })
      .order("start_time", { ascending: true }),
  ]);

  return (
    <SecretarySchedulesView
      profile={profile}
      doctors={(doctors as unknown as StaffDoctorRow[]) ?? []}
      schedules={(schedules as StaffScheduleRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretarySchedulesPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading doctor schedules..." />}>
      <SecretarySchedulesContent />
    </Suspense>
  );
}
