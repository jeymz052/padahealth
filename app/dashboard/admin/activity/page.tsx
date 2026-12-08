import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import AdminActivityView, {
  type ActivityLogRow,
} from "@/components/dashboard/AdminActivityView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function AdminActivityContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (!hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("activity_logs")
    .select(
      `
      id,
      actor_id,
      action,
      entity_type,
      entity_id,
      metadata,
      created_at,
      actor:profiles!activity_logs_actor_id_fkey(full_name, role, email)
    `
    )
    .order("created_at", { ascending: false })
    .limit(150);

  return (
    <AdminActivityView
      profile={profile}
      logs={(logs as unknown as ActivityLogRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function AdminActivityPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading activity logs..." />}>
      <AdminActivityContent />
    </Suspense>
  );
}
