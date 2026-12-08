import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Pada Health",
  description: "Terms of Service for using Pada Health telehealth services.",
};

export default function TermsOfServicePage() {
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
            <Link href="/privacy" className="text-[#aec9ed] hover:text-white">
              Privacy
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
          <span className="inline-block rounded-full bg-[#E5F6FF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#0B3B53]">
            Terms of Service
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#00182f]">
            Pada Health Terms of Service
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
                1. Acceptance of Terms
              </h2>
              <p className="mt-2">
                By accessing or using Pada Health (https://padahealth.ph), you
                agree to these Terms of Service and our{" "}
                <Link
                  href="/privacy"
                  className="font-semibold text-[#208F89] underline"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                2. Telehealth &amp; Medical Disclaimer
              </h2>
              <p className="mt-2">
                Pada Health connects patients with licensed physicians for
                scheduled telehealth and clinic consultations.{" "}
                <strong className="text-[#0d1e24]">
                  Pada Health is not for medical emergencies.
                </strong>{" "}
                If you are experiencing a life-threatening emergency, go to the
                nearest emergency room or call local emergency services
                immediately.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                3. Appointments, Payments &amp; Rescheduling
              </h2>
              <p className="mt-2">
                Bookings are confirmed once payment is verified by clinic staff.
                Reschedule requests are subject to doctor availability and
                clinic approval. You are responsible for providing accurate
                contact and medical information.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#00182f]">
                4. Contact
              </h2>
              <p className="mt-2">
                For support or inquiries, contact{" "}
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
