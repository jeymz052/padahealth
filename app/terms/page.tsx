import type { Metadata } from "next";
import Link from "next/link";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { AlertTriangle } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms & Conditions | PADA Health",
  description:
    "Terms and Conditions for using PADA Health telehealth and clinic consultation services.",
};

const SECTIONS = [
  { id: "acceptance", label: "Acceptance of Terms" },
  { id: "telehealth-disclaimer", label: "Telehealth & Medical Disclaimer" },
  { id: "appointments-payments", label: "Appointments, Payments & Rescheduling" },
  { id: "certificates-records", label: "Medical Certificates & Records" },
  { id: "contact", label: "Contact & Support" },
];

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      activePage="terms"
      badge="Terms & Conditions"
      title="PADA Health Terms & Conditions"
      subtitle="Please read these terms carefully before booking an online consultation or using the PADA Health patient portal."
      lastUpdated="December 15, 2026"
      sections={SECTIONS}
    >
      <section
        id="acceptance"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            01
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Acceptance of Terms
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          By accessing or using PADA Health (
          <a
            href="https://padahealth.ph"
            className="font-semibold text-[#006B5F] underline"
          >
            https://padahealth.ph
          </a>
          ), creating an account, or booking a consultation, you agree to be
          bound by these Terms &amp; Conditions and our{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#006B5F] underline"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section
        id="telehealth-disclaimer"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            02
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Telehealth &amp; Medical Disclaimer
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          PADA Health connects patients with PRC-licensed physicians for
          scheduled online telehealth (chat/video) and in-clinic consultations.
          Clinical advice, prescriptions, and medical certificates are issued
          solely at the attending physician&apos;s professional medical
          discretion following clinical assessment.
        </p>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Not for Medical Emergencies</p>
            <p className="mt-0.5 leading-relaxed">
              PADA Health is not intended for life-threatening or urgent medical
              emergencies. If you are experiencing severe chest pain, difficulty
              breathing, heavy bleeding, or any emergency, go to the nearest
              emergency room or call local emergency services immediately.
            </p>
          </div>
        </div>
      </section>

      <section
        id="appointments-payments"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            03
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Appointments, Payments &amp; Rescheduling
          </h2>
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#43474d]">
          <li>
            Bookings are confirmed once payment (Direct Banking, GCash, GoTyme
            Bank, or Credit/Debit Card) is verified by clinic staff.
          </li>
          <li>
            Reschedule requests are subject to physician availability and
            clinic staff approval.
          </li>
          <li>
            You are responsible for providing accurate personal, contact, and
            medical history information during booking and consultation.
          </li>
        </ul>
      </section>

      <section
        id="certificates-records"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            04
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Medical Certificates &amp; Records
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          Medical certificates are issued only when clinically appropriate
          after a completed consultation. All digital certificates carry a
          unique certificate number that employers, schools, or institutions
          can verify on{" "}
          <Link
            href="/#verify"
            className="font-semibold text-[#006B5F] underline"
          >
            padahealth.ph
          </Link>
          . Falsification or alteration of medical documents is strictly
          prohibited.
        </p>
      </section>

      <section
        id="contact"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            05
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Contact &amp; Support
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          For support, booking assistance, or questions about these Terms &amp;
          Conditions, please email{" "}
          <a
            href="mailto:support@padahealth.ph"
            className="font-semibold text-[#006B5F] underline"
          >
            support@padahealth.ph
          </a>{" "}
          or reach us through the{" "}
          <Link
            href="/#contact"
            className="font-semibold text-[#006B5F] underline"
          >
            Contact Us form
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
