"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, ClipboardList } from "lucide-react";
import DashboardShell from "@/components/dashboard/DashboardShell";
import BookingWizard from "@/components/dashboard/BookingWizard";
import type {
  ConsultationTypeOption,
  DashboardProfile,
  DoctorOption,
  PaymentMethodOption,
} from "@/lib/types/dashboard";

export default function BookConsultationPageView({
  profile,
  unreadNotifications,
  doctors,
  consultationTypes,
  medCertFee,
  defaultMedicalHistory,
  isMedicalHistoryComplete = true,
  paymentMethods,
}: {
  profile: DashboardProfile;
  unreadNotifications: number;
  doctors: DoctorOption[];
  consultationTypes: ConsultationTypeOption[];
  medCertFee: number;
  defaultMedicalHistory?: string;
  isMedicalHistoryComplete?: boolean;
  paymentMethods: PaymentMethodOption[];
}) {
  const router = useRouter();
  const needsProfileCompletion =
    profile.role === "patient" && !isMedicalHistoryComplete;

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="w-full">
        {needsProfileCompletion ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Medical History Required</span>
                </div>
                <h2 className="text-lg font-bold text-[#0D3B55]">
                  Please complete your Profile Settings before booking
                </h2>
                <p className="text-sm leading-relaxed text-[#5A7684]">
                  To help our physicians prepare safely for your consultation,
                  please fill out your medical history (Existing Medical
                  Conditions, Allergies, or Current Medications) in{" "}
                  <strong className="text-[#0D3B55]">Profile Settings</strong>{" "}
                  first. If you have none, simply enter{" "}
                  <span className="font-semibold text-[#0D3B55]">None</span>.
                </p>
                <div className="pt-3">
                  <Link
                    href="/dashboard/patient/profile"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#138A72] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#0F735F]"
                  >
                    <span>Go to Profile Settings</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <BookingWizard
            patientId={profile.id}
            doctors={doctors}
            consultationTypes={consultationTypes}
            medCertFee={medCertFee}
            defaultMedicalHistory={defaultMedicalHistory}
            paymentMethods={paymentMethods}
            onSuccess={() => {
              router.refresh();
            }}
          />
        )}
      </div>
    </DashboardShell>
  );
}
