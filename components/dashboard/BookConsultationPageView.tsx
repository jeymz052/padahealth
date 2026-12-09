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
  const showProfileReminder =
    profile.role === "patient" && !isMedicalHistoryComplete;

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="w-full space-y-4">
        {showProfileReminder && (
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3.5 text-sm shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <ClipboardList className="h-4 w-4" />
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Profile Reminder</span>
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Please fill out your profile (medical history, allergies, and
                  current medications) so that the doctor may better help you.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/patient/profile"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-[#0F735F]"
            >
              <span>Update Profile</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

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
      </div>
    </DashboardShell>
  );
}
