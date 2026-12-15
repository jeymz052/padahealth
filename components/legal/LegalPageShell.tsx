import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";

interface LegalSectionLink {
  id: string;
  label: string;
}

interface LegalPageShellProps {
  activePage: "privacy" | "terms";
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: LegalSectionLink[];
  children: React.ReactNode;
}

export default function LegalPageShell({
  activePage,
  badge,
  title,
  subtitle,
  lastUpdated,
  sections,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen bg-[#F3FAFF] text-[#0D1E24] flex flex-col">
      {/* Top White Sticky Navbar (matching LandingPage) */}
      <header className="sticky top-0 z-40 border-b border-[#0F2D4A]/8 bg-white/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
          <Link href="/" className="flex items-center">
            <Image
              src="/images/padahealthlogo.png"
              alt="PADA Health"
              width={180}
              height={72}
              className="h-14 w-auto object-contain sm:h-16"
              priority
            />
          </Link>

          <nav className="hidden items-center gap-6 text-[13px] font-semibold text-[#43474D] lg:flex">
            <Link href="/#services" className="transition hover:text-[#006B5F]">
              Services
            </Link>
            <Link href="/#how-it-works" className="transition hover:text-[#006B5F]">
              How It Works
            </Link>
            <Link href="/#doctors" className="transition hover:text-[#006B5F]">
              Our Doctors
            </Link>
            <Link href="/#locations" className="transition hover:text-[#006B5F]">
              Locations
            </Link>
            <Link href="/#verify" className="transition hover:text-[#006B5F]">
              Verify Certificate
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="rounded-lg border border-[#0F2D4A]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2D4A] transition hover:bg-[#F3F7F6] sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              href="/auth?mode=signup"
              className="hidden items-center gap-1.5 rounded-lg bg-[#006B5F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#005047] sm:inline-flex sm:text-sm"
            >
              <span>Book Consultation</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="border-b border-[#DCE7EC] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4F1] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#073B3A]">
                {activePage === "privacy" ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>{badge}</span>
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#0D3B55] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5E7C8B]">
                {subtitle}
              </p>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <div className="inline-flex rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] p-1">
                <Link
                  href="/privacy"
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activePage === "privacy"
                      ? "bg-[#006B5F] text-white shadow-2xs"
                      : "text-[#43474D] hover:text-[#006B5F]"
                  }`}
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activePage === "terms"
                      ? "bg-[#006B5F] text-white shadow-2xs"
                      : "text-[#43474D] hover:text-[#006B5F]"
                  }`}
                >
                  Terms &amp; Conditions
                </Link>
              </div>
              <div className="rounded-2xl border border-[#DCE7EC] bg-[#F8FBFD] px-4 py-3 text-xs text-[#5E7C8B]">
                <p className="font-bold text-[#0D3B55]">Last Updated</p>
                <p className="mt-0.5">{lastUpdated}</p>
                <a
                  href="https://padahealth.ph"
                  className="mt-1 inline-block font-semibold text-[#006B5F] hover:underline"
                >
                  https://padahealth.ph
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content + Sticky Table of Contents */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sidebar TOC */}
          <aside className="lg:col-span-4">
            <div className="sticky top-6 rounded-2xl border border-[#DCE7EC] bg-white p-5 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#5E7C8B]">
                On This Page
              </p>
              <nav className="mt-3 space-y-1">
                {sections.map((sec, idx) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#3C5C6E] transition hover:bg-[#E6F4F1] hover:text-[#073B3A]"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F3FAFF] text-[10px] font-bold text-[#073B3A]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate">{sec.label}</span>
                  </a>
                ))}
              </nav>

              <div className="mt-5 rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] p-3.5 text-xs">
                <p className="font-bold text-[#0D3B55]">Need assistance?</p>
                <p className="mt-1 text-[#5E7C8B]">
                  Questions about your account, privacy, or consultations?
                </p>
                <a
                  href="mailto:support@padahealth.ph"
                  className="mt-2 inline-block font-bold text-[#006B5F] hover:underline"
                >
                  support@padahealth.ph
                </a>
              </div>
            </div>
          </aside>

          {/* Document Body */}
          <div className="lg:col-span-8 space-y-5">{children}</div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DCE7EC] bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-[#5E7C8B] sm:flex-row lg:px-8">
          <span>© 2026 PADA Health. All rights reserved.</span>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/" className="hover:text-[#073B3A]">
              Home
            </Link>
            <Link href="/privacy" className="hover:text-[#073B3A]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#073B3A]">
              Terms &amp; Conditions
            </Link>
            <Link href="/auth" className="hover:text-[#073B3A]">
              Patient Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
