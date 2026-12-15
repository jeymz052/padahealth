import type { Metadata } from "next";
import Link from "next/link";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy | PADA Health",
  description:
    "How PADA Health collects, uses, stores, and protects your personal and medical information.",
};

const SECTIONS = [
  { id: "overview", label: "Overview & RA 10173" },
  { id: "information-collected", label: "Information We Collect" },
  { id: "how-we-use", label: "How We Use Your Information" },
  { id: "security", label: "Data Sharing & Storage Security" },
  { id: "rights", label: "Your Rights & Retention" },
  { id: "contact", label: "Contact Us" },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      activePage="privacy"
      badge="Privacy Policy"
      title="PADA Health Privacy Policy"
      subtitle="How we collect, process, store, and safeguard your personal and medical data in compliance with the Philippine Data Privacy Act of 2012."
      lastUpdated="December 15, 2026"
      sections={SECTIONS}
    >
      <section
        id="overview"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            01
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Overview &amp; Commitment
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          PADA Health (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;)
          is committed to protecting the privacy and confidentiality of your
          personal and health information in accordance with the Philippine Data
          Privacy Act of 2012 (Republic Act No. 10173). This Privacy Policy
          explains what information we collect when you use{" "}
          <span className="font-semibold text-[#0D3B55]">
            https://padahealth.ph
          </span>{" "}
          and our telehealth services, how we use it, and your rights.
        </p>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#BCE3DA] bg-[#E6F4F1]/60 p-4 text-xs text-[#073B3A]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#006B5F]" />
          <p className="leading-relaxed">
            <strong>Patient Confidentiality:</strong> Your medical records and
            consultation details are accessible only to authorized healthcare
            providers and clinic staff directly involved in your care.
          </p>
        </div>
      </section>

      <section
        id="information-collected"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            02
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Information We Collect
          </h2>
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#43474d]">
          <li>
            <strong className="text-[#0D3B55]">
              Account &amp; Identity Data:
            </strong>{" "}
            Full name, email address, mobile number, date of birth, sex, and
            profile photo.
          </li>
          <li>
            <strong className="text-[#0D3B55]">Google Sign-In Data:</strong> If
            you choose &ldquo;Continue with Google&rdquo;, we receive only your
            basic Google profile information (name, email address, and profile
            picture) via OAuth (<code>openid email profile</code>) to create and
            authenticate your PADA Health account.
          </li>
          <li>
            <strong className="text-[#0D3B55]">
              Health &amp; Consultation Data:
            </strong>{" "}
            Chief complaints, symptoms, medical history, uploaded medical
            attachments, consultation notes, prescriptions, and medical
            certificates.
          </li>
          <li>
            <strong className="text-[#0D3B55]">
              Payment Verification Data:
            </strong>{" "}
            Selected payment method, reference numbers, and payment proof
            uploads used solely to confirm your appointment.
          </li>
        </ul>
      </section>

      <section
        id="how-we-use"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            03
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            How We Use Your Information
          </h2>
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#43474d]">
          <li>
            To authenticate your account and provide secure access to your
            patient, doctor, or clinic dashboard.
          </li>
          <li>
            To schedule, manage, and conduct telehealth video, chat, or
            in-person medical consultations.
          </li>
          <li>
            To send appointment confirmations, payment verifications, reschedule
            updates, and consultation links via email and SMS.
          </li>
          <li>
            To issue digital medical records, prescriptions, and verifiable
            medical certificates.
          </li>
        </ul>
      </section>

      <section
        id="security"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            04
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Data Sharing &amp; Storage Security
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          We do not sell, rent, or trade your personal or medical data. Your
          records are stored securely with role-based access control and
          encrypted connections so only authorized healthcare providers and
          clinic staff involved in your care can access relevant details. We use
          trusted service providers solely to deliver core functionality
          (database hosting, transactional email, and SMS delivery).
        </p>
      </section>

      <section
        id="rights"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            05
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Your Rights &amp; Data Retention
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          You may request access to, correction of, or deletion of your personal
          account data at any time, subject to applicable medical record
          retention laws. To make a request, contact our Data Protection &amp;
          Support team using the details below.
        </p>
      </section>

      <section
        id="contact"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            06
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">Contact Us</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          If you have questions about this Privacy Policy or how your data is
          handled, please contact us at{" "}
          <a
            href="mailto:support@padahealth.ph"
            className="font-semibold text-[#006B5F] underline"
          >
            support@padahealth.ph
          </a>{" "}
          or via our{" "}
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
