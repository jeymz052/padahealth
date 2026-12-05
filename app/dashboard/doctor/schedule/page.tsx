import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import DoctorScheduleView, {
  type DoctorProfileRow,
  type DoctorScheduleRow,
} from "@/components/dashboard/DoctorScheduleView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function DoctorScheduleContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "doctor" && profile.role !== "super_admin") {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: doctorProfile }, { data: schedules }] = await Promise.all([
    supabase
      .from("doctor_profiles")
      .select(
        "user_id, specialty, prc_license_number, ptr_number, bio, supports_chat, supports_video, is_available, is_accepting_patients"
      )
      .eq("user_id", profile.id)
      .maybeSingle(),
    supabase
      .from("doctor_schedules")
      .select("id, doctor_id, day_of_week, start_time, end_time, is_active")
      .eq("doctor_id", profile.id)
      .order("day_of_week", { ascending: true })
      .order("start_time", { ascending: true }),
  ]);

  return (
    <DoctorScheduleView
      profile={profile}
      doctorProfile={(doctorProfile as DoctorProfileRow | null) ?? null}
      schedules={(schedules as DoctorScheduleRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function DoctorSchedulePage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading schedule..." />}>
      <DoctorScheduleContent />
    </Suspense>
  );
}
