import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import AdminSettingsView, {
  type ConsultationTypeRow,
  type SystemSettingsRow,
} from "@/components/dashboard/AdminSettingsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess, type  PaymentMethodOption  } from "@/lib/types/dashboard";

async function AdminSettingsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (!hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: sysSettings }, { data: consultationTypes }, { data: paymentMethods }] =
    await Promise.all([
      supabase
        .from("system_settings")
        .select(
          "id, clinic_name, clinic_address, operating_hours, medical_certificate_fee, booking_interval_minutes, min_booking_lead_minutes"
        )
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("consultation_types")
        .select("code, name, tier, category, base_fee, description, is_active")
        .order("base_fee", { ascending: true }),
      supabase
        .from("payment_methods")
        .select(
          "id, name, account_name, account_number, instructions, qr_code_url, is_active, sort_order"
        )
        .order("sort_order", { ascending: true }),
    ]);

  return (
    <AdminSettingsView
      profile={profile}
      systemSettings={(sysSettings as SystemSettingsRow | null) ?? null}
      consultationTypes={(consultationTypes as ConsultationTypeRow[]) ?? []}
      paymentMethods={(paymentMethods as PaymentMethodOption[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading pricing & settings..." />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
