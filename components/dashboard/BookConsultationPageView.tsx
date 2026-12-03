"use client";

import { useRouter } from "next/navigation";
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
  paymentMethods,
}: {
  profile: DashboardProfile;
  unreadNotifications: number;
  doctors: DoctorOption[];
  consultationTypes: ConsultationTypeOption[];
  medCertFee: number;
  defaultMedicalHistory?: string;
  paymentMethods: PaymentMethodOption[];
}) {
  const router = useRouter();

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="w-full">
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
