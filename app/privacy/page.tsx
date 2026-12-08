import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Pada Health",
  description:
    "How Pada Health collects, uses, stores, and protects your personal and medical information.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#f3faff] text-[#0d1e24]">
      <header className="border-b border-[#d3e5ee] bg-[#00182f] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="rounded-lg bg-white p-1.5">
              <Image
                src="/images/padahealthlogo.png"
                alt="Pada Health"
                width={28}
                height={28}
                className="h-7 w-7 object-contain"
              />
            </div>
            <div>
              <p className="text-base font-bold leading-tight">Pada Health</p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#76f4e0]">
                Healthcare. Within. Reach
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/terms" className="text-[#aec9ed] hover:text-white">
              Terms
            </Link>
            <Link
              href="/auth"
              className="rounded-lg bg-[#208F89] px-4 py-2 text-white transition hover:bg-[#006b5f]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-2xl border border-[#d3e5ee] bg-white p-8 shadow-sm md:p-10">
          <span className="inline-block rounded-full bg-[#E6F4F1] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#006b5f]">
            Privacy Policy
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#00182f]">
            Pada Health Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-[#43474d]">
            Last updated: December 8, 2026 &bull; Website:{" "}
            <a
              href="https://padahealth.ph"
              className="font-semibold text-[#208F89] underline"
            >
              https://padahealth.ph
            </a>
          </p>

          <div className="mt-8 space-y-7 text-[15px] leading-relaxed text-[#43474d]">
            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                1. Overview
              </h2>
              <p className="mt-2">
                Pada Health (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
                &ldquo;us&rdquo;) is committed to protecting the privacy and
                confidentiality of your personal and health information in
                accordance with the Philippine Data Privacy Act of 2012 (Republic
                Act No. 10173). This Privacy Policy explains what information we
                collect when you use{" "}
                <span className="font-medium text-[#0d1e24]">
                  https://padahealth.ph
                </span>{" "}
                and our telehealth services, how we use it, and your rights.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                2. Information We Collect
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-[#0d1e24]">Account &amp; Identity Data:</strong>{" "}
                  Full name, email address, mobile number, date of birth, sex,
                  and profile photo.
                </li>
                <li>
                  <strong className="text-[#0d1e24]">Google Sign-In Data:</strong>{" "}
                  If you choose &ldquo;Continue with Google&rdquo;, we receive
                  only your basic Google profile information (name, email
                  address, and profile picture) via OAuth (`openid email
                  profile`) to create and authenticate your Pada Health account.
                </li>
                <li>
                  <strong className="text-[#0d1e24]">Health &amp; Consultation Data:</strong>{" "}
                  Chief complaints, symptoms, medical history, uploaded medical
                  attachments, consultation notes, prescriptions, and medical
                  certificates.
                </li>
                <li>
                  <strong className="text-[#0d1e24]">Payment Verification Data:</strong>{" "}
                  Selected payment method, reference numbers, and payment proof
                  uploads used solely to confirm your appointment.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                3. How We Use Your Information
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  To authenticate your account and provide secure access to your
                  patient, doctor, or clinic dashboard.
                </li>
                <li>
                  To schedule, manage, and conduct telehealth video, chat, or
                  in-person medical consultations.
                </li>
                <li>
                  To send appointment confirmations, payment verifications,
                  reschedule updates, and consultation links via email (Resend)
                  and SMS (Semaphore).
                </li>
                <li>
                  To issue digital medical records, prescriptions, and
                  verifiable medical certificates.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                4. Data Sharing &amp; Storage Security
              </h2>
              <p className="mt-2">
                We do not sell, rent, or trade your personal or medical data.
                Your records are stored securely with role-based access control
                and encrypted connections so only authorized healthcare
                providers and clinic staff involved in your care can access
                relevant details. We use trusted service providers solely to
                deliver core functionality (database hosting, transactional
                email, and SMS delivery).
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                5. Your Rights &amp; Data Retention
              </h2>
              <p className="mt-2">
                You may request access to, correction of, or deletion of your
                personal account data at any time, subject to applicable medical
                record retention laws. To make a request, contact us using the
                details below.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                6. Contact Us
              </h2>
              <p className="mt-2">
                If you have questions about this Privacy Policy or how your data
                is handled, please contact us at{" "}
                <a
                  href="mailto:support@padahealth.ph"
                  className="font-semibold text-[#208F89] underline"
                >
                  support@padahealth.ph
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
