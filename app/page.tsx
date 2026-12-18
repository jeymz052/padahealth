import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";
import LandingPage from "@/components/landing/LandingPage";
import type {
  ConsultationTypeOption,
  DoctorOption,
  PaymentMethodOption,
} from "@/lib/types/dashboard";

const FALLBACK_TYPES: ConsultationTypeOption[] = [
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

async function HomeContent() {
  let doctors: DoctorOption[] = [];
  let consultationTypes: ConsultationTypeOption[] = FALLBACK_TYPES;
  let paymentMethods: PaymentMethodOption[] = [];
  let medCertFee = 200;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey) {
    const supabase = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const [{ data: docs }, { data: types }, { data: settings }, { data: methods }] =
      await Promise.all([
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
          .from("payment_methods")
          .select(
            "id, name, account_name, account_number, instructions, qr_code_url, is_active, sort_order"
          )
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
      ]);

    if (docs?.length) doctors = docs as unknown as DoctorOption[];
    if (types?.length) consultationTypes = types as ConsultationTypeOption[];
    if (methods?.length) paymentMethods = methods as PaymentMethodOption[];
    if (settings?.medical_certificate_fee != null) {
      medCertFee = Number(settings.medical_certificate_fee);
    }
  }

  return (
    <LandingPage
      doctors={doctors}
      consultationTypes={consultationTypes}
      paymentMethods={paymentMethods}
      medCertFee={medCertFee}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <LandingPage
          doctors={[]}
          consultationTypes={FALLBACK_TYPES}
          medCertFee={200}
        />
      }
    >
      <HomeContent />
    </Suspense>
  );
}
