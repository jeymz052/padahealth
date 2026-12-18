import type { Metadata } from "next";
import Link from "next/link";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { Trash2 } from "lucide-react";

export const metadata: Metadata = {
  title: "User Data Deletion | PADA Health",
  description:
    "How to request deletion of your PADA Health account and associated personal data.",
};

const SECTIONS = [
  { id: "how-to-delete", label: "How to Request Data Deletion" },
  { id: "facebook-data", label: "Facebook Login Data" },
  { id: "retention", label: "Medical Record Retention" },
  { id: "contact", label: "Data Protection Contact" },
];

export default function DataDeletionPage() {
  return (
    <LegalPageShell
      activePage="privacy"
      badge="User Data Deletion"
      title="PADA Health User Data Deletion Instructions"
      subtitle="Follow these steps if you signed in with Facebook, Google, or email and wish to delete your PADA Health account and personal data."
      lastUpdated="December 18, 2026"
      sections={SECTIONS}
    >
      <section
        id="how-to-delete"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            01
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            How to Request Data Deletion
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          You may request permanent deletion of your PADA Health account and
          personal profile information at any time by emailing{" "}
          <a
            href="mailto:support@padahealth.ph?subject=Account%20%26%20Data%20Deletion%20Request"
            className="font-semibold text-[#006B5F] underline"
          >
            support@padahealth.ph
          </a>{" "}
          with the subject{" "}
          <strong className="text-[#0D3B55]">
            Account &amp; Data Deletion Request
          </strong>{" "}
          from your registered email address (or by including your registered
          full name and email/Facebook account name).
        </p>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#BCE3DA] bg-[#E6F4F1]/60 p-4 text-xs text-[#073B3A]">
          <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006B5F]" />
          <p className="leading-relaxed">
            <strong>Processing Time:</strong> We verify and process all data
            deletion requests within <strong>7 business days</strong> and send
            you a confirmation email once completed.
          </p>
        </div>
      </section>

      <section
        id="facebook-data"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            02
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Removing Facebook App Access
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          If you signed in using <strong>Continue with Facebook</strong>, you
          can also revoke PADA Health&apos;s access directly from your Facebook
          account:
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[#43474d]">
          <li>
            Go to your Facebook <strong>Settings &amp; Privacy → Settings</strong>.
          </li>
          <li>
            Open <strong>Apps and Websites</strong>.
          </li>
          <li>
            Find <strong>PADA Health</strong> and click <strong>Remove</strong>.
          </li>
        </ol>
      </section>

      <section
        id="retention"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            03
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Medical Record Retention
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          Upon deletion, your login credentials, profile details, and non-clinical
          account data are permanently removed. Certain clinical consultation
          records or issued medical certificates may be retained only where
          required by Philippine healthcare regulations and the Data Privacy Act
          of 2012 (RA 10173).
        </p>
      </section>

      <section
        id="contact"
        className="scroll-mt-6 rounded-2xl border border-[#DCE7EC] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#073B3A]">
            04
          </span>
          <h2 className="text-lg font-bold text-[#0D3B55]">
            Data Protection Contact
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#43474d]">
          For any privacy or deletion questions, contact{" "}
          <a
            href="mailto:support@padahealth.ph"
            className="font-semibold text-[#006B5F] underline"
          >
            support@padahealth.ph
          </a>{" "}
          or review our{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#006B5F] underline"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
