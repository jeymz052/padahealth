import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { DashboardProfile, UserRole } from "@/lib/types/dashboard";

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  patient: "/dashboard/patient",
  doctor: "/dashboard/doctor",
  secretary: "/dashboard/secretary",
  super_admin: "/dashboard/admin",
};

const VALID_ROLES: UserRole[] = [
  "patient",
  "doctor",
  "secretary",
  "super_admin",
];

export async function requireUserProfile(): Promise<{
  profile: DashboardProfile;
  unreadNotifications: number;
}> {
  // Mark route as dynamic request-time for Next.js cacheComponents
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  let { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, role, has_admin_access, full_name, email, mobile_number, avatar_url"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    const fallback = await supabase
      .from("profiles")
      .select("id, role, full_name, email, mobile_number, avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    profileRow = fallback.data
      ? { ...fallback.data, has_admin_access: false }
      : null;
  }

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .eq("is_read", false);

  const metaRole = user.user_metadata?.role as UserRole | undefined;
  const resolvedRole: UserRole =
    profileRow?.role && VALID_ROLES.includes(profileRow.role as UserRole)
      ? (profileRow.role as UserRole)
      : metaRole && VALID_ROLES.includes(metaRole)
        ? metaRole
        : "patient";

  const profile: DashboardProfile = {
    id: user.id,
    role: resolvedRole,
    has_admin_access: Boolean(
      (profileRow as { has_admin_access?: boolean } | null)?.has_admin_access
    ),
    full_name:
      profileRow?.full_name ||
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "User",
    email: profileRow?.email || user.email || "",
    mobile_number: profileRow?.mobile_number ?? null,
    avatar_url: profileRow?.avatar_url ?? null,
  };

  return {
    profile,
    unreadNotifications: unreadCount ?? 0,
  };
}
