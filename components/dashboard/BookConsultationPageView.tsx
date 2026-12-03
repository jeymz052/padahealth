"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import DashboardShell from "@/components/dashboard/DashboardShell";
import BookingWizard from "@/components/dashboard/BookingWizard";
import type {
  ConsultationTypeOption,
  DashboardProfile,
  DoctorOption,
} from "@/lib/types/dashboard";
import { ArrowLeft } from "lucide-react";

export default function BookConsultationPageView({
  profile,
  unreadNotifications,
  doctors,
  consultationTypes,
  medCertFee,
  defaultMedicalHistory,
}: {
  profile: DashboardProfile;
  unreadNotifications: number;
  doctors: DoctorOption[];
  consultationTypes: ConsultationTypeOption[];
  medCertFee: number;
  defaultMedicalHistory?: string;
}) {
  const router = useRouter();

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <Link
          href="/dashboard/patient"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D3B55] hover:text-[#138A72]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>

        <BookingWizard
          patientId={profile.id}
          doctors={doctors}
          consultationTypes={consultationTypes}
          medCertFee={medCertFee}
          defaultMedicalHistory={defaultMedicalHistory}
          onClose={() => {
            router.push("/dashboard/patient");
            router.refresh();
          }}
          onSuccess={() => {
            router.refresh();
          }}
        />
      </div>
    </DashboardShell>
  );
}
