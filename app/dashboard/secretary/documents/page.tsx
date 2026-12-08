import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";
import SecretaryDocumentsView, {
  type StaffDocumentAttachment,
  type StaffDocumentAppointment,
} from "@/components/dashboard/SecretaryDocumentsView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";

async function SecretaryDocumentsContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (profile.role !== "secretary" && !hasSuperAdminAccess(profile)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [{ data: attachments }, { data: appointments }] = await Promise.all([
    supabase
      .from("appointment_attachments")
      .select(
        `
        id,
        appointment_id,
        uploaded_by,
        file_name,
        file_path,
        description,
        created_at,
        appointment:appointments!appointment_attachments_appointment_id_fkey(
          appointment_number,
          patient:profiles!appointments_patient_id_fkey(full_name)
        )
      `
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("appointments")
      .select(
        `
        id,
        appointment_number,
        patient_id,
        patient:profiles!appointments_patient_id_fkey(full_name)
      `
      )
      .order("scheduled_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <SecretaryDocumentsView
      profile={profile}
      attachments={(attachments as unknown as StaffDocumentAttachment[]) ?? []}
      appointments={(appointments as unknown as StaffDocumentAppointment[]) ?? []}
      unreadNotifications={unreadNotifications}
    />
  );
}

export default function SecretaryDocumentsPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading documents..." />}>
      <SecretaryDocumentsContent />
    </Suspense>
  );
}
