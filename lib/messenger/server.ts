import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { hasSuperAdminAccess, type UserRole } from "@/lib/types/dashboard";

export interface AuthMessengerContext {
  userId: string;
  role: UserRole;
  hasAdminAccess: boolean;
  isStaff: boolean;
  fullName: string;
  avatarUrl: string | null;
}

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createSupabaseAdmin(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getMessengerAuthContext(): Promise<{
  ctx: AuthMessengerContext | null;
  userClient: Awaited<ReturnType<typeof createClient>>;
  adminClient:
    | NonNullable<ReturnType<typeof createServiceClient>>
    | Awaited<ReturnType<typeof createClient>>;
}> {
  const userClient = await createClient();
  const {
    data: { user },
  } = await userClient.auth.getUser();

  const serviceClient = createServiceClient();
  const adminClient = serviceClient ?? userClient;

  if (!user) {
    return { ctx: null, userClient, adminClient };
  }

  const { data: profile } = await adminClient
    .from("profiles")
    .select("id, role, has_admin_access, full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const role = ((profile?.role as UserRole) ||
    (user.user_metadata?.role as UserRole) ||
    "patient") as UserRole;
  const hasAdminAccess = Boolean(profile?.has_admin_access);
  const isStaff =
    role === "secretary" || hasSuperAdminAccess({ role, has_admin_access: hasAdminAccess });

  return {
    ctx: {
      userId: user.id,
      role,
      hasAdminAccess,
      isStaff,
      fullName:
        profile?.full_name ||
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "User",
      avatarUrl: profile?.avatar_url ?? null,
    },
    userClient,
    adminClient,
  };
}

export function canUserAccessConversation(
  ctx: AuthMessengerContext,
  conv: {
    type: string;
    patient_id: string | null;
    staff_user_a: string | null;
    staff_user_b: string | null;
  }
): boolean {
  if (conv.type === "patient_support") {
    return ctx.isStaff || conv.patient_id === ctx.userId;
  }
  if (conv.type === "staff_direct") {
    return (
      ctx.isStaff &&
      (conv.staff_user_a === ctx.userId || conv.staff_user_b === ctx.userId)
    );
  }
  return false;
}
