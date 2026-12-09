import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  requireUserProfile,
  ROLE_HOME_PATH,
} from "@/lib/auth/getCurrentProfile";
import BookConsultationPageView from "@/components/dashboard/BookConsultationPageView";
import PadaLoadingScreen from "@/components/ui/PadaLoadingScreen";
import { hasSuperAdminAccess, type 
  ConsultationTypeOption,
  DoctorOption,
  PaymentMethodOption,
 } from "@/lib/types/dashboard";

async function BookConsultationContent() {
  const { profile, unreadNotifications } = await requireUserProfile();

  if (
    profile.role !== "patient" &&
    profile.role !== "secretary" &&
    !hasSuperAdminAccess(profile)
  ) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  const supabase = await createClient();

  const [
    { data: doctors },
    { data: consultationTypes },
    { data: settingsRow },
    { data: patientProfile },
    { data: paymentMethods },
  ] = await Promise.all([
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
        bio,
        profile:profiles!doctor_profiles_user_id_fkey(full_name)
      `
      )
      .eq("is_accepting_patients", true),
    supabase
      .from("consultation_types")
      .select("code, name, tier, base_fee, description")
      .eq("is_active", true)
      .order("base_fee", { ascending: true }),
    supabase
      .from("system_settings")
      .select("medical_certificate_fee")
      .eq("id", 1)
      .maybeSingle(),
    supabase
      .from("patient_profiles")
      .select("existing_medical_conditions, allergies, current_medications")
      .eq("user_id", profile.id)
      .maybeSingle(),
    supabase
      .from("payment_methods")
      .select(
        "id, name, account_name, account_number, instructions, qr_code_url, is_active, sort_order"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const fallbackTypes: ConsultationTypeOption[] = [
    {
      code: "general_physician",
      name: "General Physician",
      tier: "gp",
      base_fee: 400,
      description: "General Consultation with a General Practitioner",
    },
    {
      code: "internal_medicine",
      name: "Internal Medicine",
      tier: "specialist",
      base_fee: 800,
      description: "Specialist Consultation - Internal Medicine",
    },
    {
      code: "pediatrics",
      name: "Pediatrics",
      tier: "specialist",
      base_fee: 800,
      description: "Specialist Consultation - Pediatrics",
    },
    {
      code: "ob_gyn",
      name: "OB-GYN",
      tier: "specialist",
      base_fee: 800,
      description: "Specialist Consultation - Obstetrics and Gynecology",
    },
  ];

  const isMedicalHistoryComplete = Boolean(
    patientProfile?.existing_medical_conditions?.trim() ||
      patientProfile?.allergies?.trim() ||
      patientProfile?.current_medications?.trim()
  );

  const defaultHistory = [
    patientProfile?.existing_medical_conditions
      ? `Conditions: ${patientProfile.existing_medical_conditions}`
      : "",
    patientProfile?.allergies ? `Allergies: ${patientProfile.allergies}` : "",
    patientProfile?.current_medications
      ? `Medications: ${patientProfile.current_medications}`
      : "",
  ]
    .filter(Boolean)
    .join(" | ");

  return (
    <BookConsultationPageView
      profile={profile}
      unreadNotifications={unreadNotifications}
      doctors={(doctors as unknown as DoctorOption[]) ?? []}
      consultationTypes={
        (consultationTypes as ConsultationTypeOption[] | null)?.length
          ? (consultationTypes as ConsultationTypeOption[])
          : fallbackTypes
      }
      medCertFee={Number(settingsRow?.medical_certificate_fee ?? 200)}
      defaultMedicalHistory={defaultHistory}
      isMedicalHistoryComplete={isMedicalHistoryComplete}
      paymentMethods={(paymentMethods as PaymentMethodOption[]) ?? []}
    />
  );
}

export default function BookConsultationPage() {
  return (
    <Suspense fallback={<PadaLoadingScreen label="Loading booking form..." />}>
      <BookConsultationContent />
    </Suspense>
  );
}
