import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import SecretaryInquiriesView, {
  type InquiryRow,
} from "@/components/dashboard/SecretaryInquiriesView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function SecretaryInquiriesContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const { data: inquiries } = await supabase
    .from("patient_inquiries")
    .select(
      "id, patient_id, sender_name, sender_email, sender_phone, subject, message, status, assigned_to, resolution_notes, created_at"
    )
    .order("created_at", { ascending: false });

  return (
    <SecretaryInquiriesView
      profile={profile}
      inquiries={(inquiries as InquiryRow[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryInquiriesPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading inquiries..." />}>
      <SecretaryInquiriesContent />
    </Suspense>
  );
}
