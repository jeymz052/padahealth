"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ScrollReveal from "@/components/landing/ScrollReveal";
import BookingWizard from "@/components/dashboard/BookingWizard";
import {
  generate15MinSlots,
  generateDateOptions,
  getTodayDateString,
  type DateOption,
} from "@/lib/booking/scheduleOptions";
import type {
  ConsultationTypeOption,
  DoctorOption,
} from "@/lib/types/dashboard";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileBadge2,
  HeartHandshake,
  Loader2,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Stethoscope,
  Video,
  X,
} from "lucide-react";

const DOCTORS = [
  {
    name: "Dr. Darrell A. Sangalang",
    specialty: "General Practitioner",
    fee: "₱400",
    image: "/images/doctors/doctor-1.png",
    bio: "Consult Dr. Sangalang about everyday health concerns, medical advice, and appropriate next steps following clinical assessment.",
  },
  {
    name: "Dr. Maricris Alfonso",
    specialty: "General Practitioner",
    fee: "₱400",
    image: "/images/doctors/doctor-4.png",
    bio: "Speak with Dr. Alfonso about your symptoms, general health questions, and follow-up needs through a convenient online consultation.",
  },
  {
    name: "Dr. Benjamin Chan",
    specialty: "General Practitioner",
    fee: "₱400",
    image: "/images/doctors/doctor-3.png",
    bio: "Discuss your health concerns with Dr. Chan and receive general medical guidance and appropriate next steps through an online consultation.",
  },
  {
    name: "Dr. Mike Mangulabnan",
    specialty: "General Practitioner",
    fee: "₱400",
    image: "/images/drmike.png",
    bio: "Consult Dr. Mangulabnan for primary care concerns, symptom evaluation, and practical medical guidance through an online consultation.",
  },
  {
    name: "Dr. Hilary Cabatana",
    specialty: "General Practitioner",
    fee: "₱400",
    image: "/images/drhilary.png",
    bio: "Speak with Dr. Cabatana about everyday health concerns, preventive care, and personalized follow-up guidance online.",
  },
];

const LOCATIONS = [
  {
    category: "Bulacan",
    name: "DJM Clinic",
    address: "Plaridel, Bulacan",
  },
  {
    category: "Pampanga",
    name: "St. Andrews Diagnostic",
    address: "Sta. Ana, Pampanga",
  },
  {
    category: "Cebu",
    name: "Mandaue Medical",
    address: "Mandaue City, Cebu",
  },
  {
    category: "Pampanga",
    name: "PADA Pharmacy & Clinic",
    address: "Mexico, Pampanga",
  },
  {
    category: "Pampanga",
    name: "Candaba Medical Clinic",
    address: "Buas, Candaba, Pampanga",
  },
  {
    category: "Manila",
    name: "PS Clinic",
    address: "Sampaloc, Manila",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Thank You Doc. Highly recommended. You will feel taken care of",
    author: "Dextonnik Plasabas",
  },
  {
    quote:
      "Thank you, Doc! Highly recommended. The service was convenient, hassle-free, and very accommodating. 😊",
    author: "Engelbert Villamil",
  },
  {
    quote:
      "Thank you, Doc! Highly recommended for professionalism and easy consultation!",
    author: "Raine Czarina",
  },
  {
    quote:
      "Thank you for the quick response. The waiting time was much shorter than expected, which made the experience even better. I really appreciate the prompt service!",
    author: "Apple Caithe",
  },
  {
    quote:
      "Highly recommended service. Easy to communicate with and gets things done fast. Thanks, Doc!",
    author: "Gian Paolo",
  },
  {
    quote:
      "Thank you po doc. Highly recommended for smooth service.",
    author: "Jharieve L. Braga",
  },
];

const FAQS = [
  {
    q: "How do I book an online doctor consultation?",
    a: "Select Book a Consultation to sign in or create your PADA Health account. Choose an available option and follow the booking instructions. Wait for confirmation before treating your appointment as finalized.",
  },
  {
    q: "Are online and in-person consultations available?",
    a: "PADA Health offers online doctor consultations to patients across the Philippines, including Pampanga. In-person consultations are available at the listed clinics. Confirm the doctor's availability and clinic schedule before visiting.",
  },
  {
    q: "What should I prepare for my consultation?",
    a: "Prepare a brief summary of your symptoms, when they started, relevant medical history, and any recent test results. For an online consultation, use a stable internet connection and a private, quiet space.",
  },
  {
    q: "Can I get a medical certificate after an online consultation?",
    a: "A doctor may issue a medical certificate when clinically appropriate following an assessment. Booking a consultation does not guarantee that a certificate will be issued.",
  },
  {
    q: "How do I verify a PADA Health medical certificate?",
    a: "Use the Verify Certificate section with the certificate number and patient's last name. Newly issued certificates may take up to 12 hours to appear. For assistance, email verify@padahealth.ph.",
  },
  {
    q: "Is online consultation suitable for an emergency?",
    a: "No. If you have severe or life-threatening symptoms, go to the nearest emergency department or contact local emergency services. Do not wait for an online appointment.",
  },
];

export default function LandingPage({
  doctors = [],
  consultationTypes = [],
  medCertFee = 200,
}: {
  doctors?: DoctorOption[];
  consultationTypes?: ConsultationTypeOption[];
  medCertFee?: number;
}) {
  const [dateOptions, setDateOptions] = useState<DateOption[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [timeSlots, setTimeSlots] = useState<{ value: string; label: string }[]>(
    []
  );
  const [doctorIdx, setDoctorIdx] = useState(0);
  const [locationFilter, setLocationFilter] = useState("All");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  useEffect(() => {
    const today = getTodayDateString();
    setDateOptions(generateDateOptions(60));
    setSelectedDate(today);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setDoctorIdx((prev) => (prev + 1) % DOCTORS.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const activeDoctor = DOCTORS[doctorIdx];

  const handleProceedToBooking = () => {
    setMobileMenuOpen(false);
    setBookingModalOpen(true);
  };

  useEffect(() => {
    if (!selectedDate) return;
    const available = generate15MinSlots(selectedDate).filter((s) => !s.disabled);
    setTimeSlots(available);
    setSelectedTime((prev) =>
      available.some((s) => s.value === prev) ? prev : (available[0]?.value ?? "")
    );
  }, [selectedDate]);

  // Contact Us form state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [contactStatus, setContactStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contactSending) return;
    setContactSending(true);
    setContactStatus(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          phone: contactPhone,
          message: contactMessage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setContactStatus({
          type: "error",
          text: data.error || "Failed to send message. Please try again.",
        });
        return;
      }
      setContactStatus({
        type: "success",
        text: "Thank you! Your message has been sent to support@padahealth.ph.",
      });
      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setContactMessage("");
    } catch {
      setContactStatus({
        type: "error",
        text: "Network error. Please try again or email support@padahealth.ph.",
      });
    } finally {
      setContactSending(false);
    }
  };

  // Medical Certificate Verification state
  const [certNumber, setCertNumber] = useState("");
  const [certLastName, setCertLastName] = useState("");
  const [certLoading, setCertLoading] = useState(false);
  const [certResult, setCertResult] = useState<{
    valid: boolean;
    message?: string;
    certificateNumber?: string;
    doctorName?: string;
    specialty?: string;
    issuedAt?: string;
    consultationDate?: string;
  } | null>(null);

  const filteredLocations =
    locationFilter === "All"
      ? LOCATIONS
      : LOCATIONS.filter((loc) => loc.category === locationFilter);

  const handleVerifyCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certNumber.trim() || !certLastName.trim()) return;
    setCertLoading(true);
    setCertResult(null);

    try {
      const res = await fetch("/api/verify-certificate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateNumber: certNumber,
          lastName: certLastName,
        }),
      });
      const data = await res.json();
      setCertResult(data);
    } catch {
      setCertResult({
        valid: false,
        message: "Could not reach verification server. Please try again.",
      });
    } finally {
      setCertLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3FAFF] text-[#0D1E24]">
      {/* ================= 1. STICKY NAVBAR ================= */}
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
            <a href="#services" className="transition hover:text-[#006B5F]">
              Services
            </a>
            <a href="#how-it-works" className="transition hover:text-[#006B5F]">
              How It Works
            </a>
            <a href="#doctors" className="transition hover:text-[#006B5F]">
              Our Doctors
            </a>
            <a href="#locations" className="transition hover:text-[#006B5F]">
              Locations
            </a>
            <a href="#verify" className="transition hover:text-[#006B5F]">
              Verify Certificate
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="hidden rounded-lg border border-[#0F2D4A]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2D4A] transition hover:bg-[#F3F7F6] sm:inline-flex sm:text-sm"
            >
              Sign In
            </Link>
            <button
              type="button"
              onClick={handleProceedToBooking}
              className="hidden items-center gap-1.5 rounded-lg bg-[#006B5F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#005047] sm:inline-flex sm:text-sm"
            >
              <span>Book Consultation</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-[#0F2D4A]/15 bg-white p-2 text-[#0F2D4A] transition hover:bg-[#F3F7F6] lg:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Hamburger Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#0F2D4A]/8 bg-white px-5 py-4 lg:hidden">
            <nav className="flex flex-col gap-1 text-sm font-semibold text-[#43474D]">
              <a
                href="#services"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 transition hover:bg-[#F3FAFF] hover:text-[#006B5F]"
              >
                Services
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 transition hover:bg-[#F3FAFF] hover:text-[#006B5F]"
              >
                How It Works
              </a>
              <a
                href="#doctors"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 transition hover:bg-[#F3FAFF] hover:text-[#006B5F]"
              >
                Our Doctors
              </a>
              <a
                href="#locations"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 transition hover:bg-[#F3FAFF] hover:text-[#006B5F]"
              >
                Locations
              </a>
              <a
                href="#verify"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 transition hover:bg-[#F3FAFF] hover:text-[#006B5F]"
              >
                Verify Certificate
              </a>
            </nav>

            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#0F2D4A]/8 pt-3 sm:hidden">
              <Link
                href="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center rounded-lg border border-[#0F2D4A]/15 bg-white py-2.5 text-xs font-semibold text-[#0F2D4A]"
              >
                Sign In
              </Link>
              <button
                type="button"
                onClick={handleProceedToBooking}
                className="flex items-center justify-center gap-1 rounded-lg bg-[#006B5F] py-2.5 text-xs font-semibold text-white"
              >
                <span>Book Consultation</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ================= 2. HERO SECTION ================= */}
      <section className="relative overflow-hidden border-b border-[#0F2D4A]/6 bg-gradient-to-b from-[#E5F6FF]/70 via-[#F3FAFF] to-[#F8FAFC] py-14 lg:py-20">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-5 lg:grid-cols-12 lg:px-8">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00A896]/25 bg-[#E6F4F1] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#006B5F] uppercase">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#10B981]" />
              24/7 Online &amp; Clinic Care · Philippines
            </span>

            <h1 className="mt-4 font-[family-name:var(--font-space-grotesk)] text-[36px] leading-[1.12] font-bold tracking-[-0.03em] text-[#00182F] sm:text-[52px]">
              Healthcare.
              <br />
              Within Reach.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#43474D] sm:text-lg">
              Connect with PRC-licensed General Physicians and Specialists
              anytime. 15-minute booking slots, digital prescriptions, and
              verifiable medical certificates.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={handleProceedToBooking}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#006B5F] px-6 py-3 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(0,107,95,0.22)] transition hover:bg-[#005047]"
              >
                <Calendar className="h-4 w-4" />
                <span>Book Online Consultation</span>
              </button>
              <a
                href="#verify"
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#006B5F]/35 bg-white px-5 py-3 text-sm font-semibold text-[#006B5F] transition hover:bg-[#E6F4F1]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Verify Certificate</span>
              </a>
            </div>
          </div>

          {/* Right Live Triage / Next Available Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#0F2D4A]/10 bg-white p-6 shadow-[0_14px_36px_-6px_rgba(11,59,83,0.12)]">
              <div className="flex items-center justify-between gap-2 border-b border-[#0F2D4A]/8 pb-4">
                <div className="flex items-center gap-3">
                  <Image
                    src={activeDoctor.image}
                    alt={activeDoctor.name}
                    width={48}
                    height={48}
                    className="h-12 w-12 rounded-full object-cover ring-2 ring-[#00A896]/40 transition-all duration-300"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#0F2D4A]">
                      Next Available Doctor
                    </p>
                    <p className="text-xs text-[#61727A]">
                      {activeDoctor.name} · GP
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#059669]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#059669]" />
                    Online Now
                  </span>
                  <div className="flex items-center gap-1">
                    {DOCTORS.map((doc, idx) => (
                      <button
                        key={doc.name}
                        type="button"
                        onClick={() => setDoctorIdx(idx)}
                        aria-label={`Show ${doc.name}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === doctorIdx
                            ? "w-4 bg-[#006B5F]"
                            : "w-1.5 bg-[#CBD5E1] hover:bg-[#94A3B8]"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[#F3FAFF] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F2D4A]">
                    Online Consultation · Philippines
                  </span>
                  <span className="font-bold text-[#006B5F]">
                    As low as ₱400
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#61727A]">
                  24 Hours · 15-minute intervals · Book at least 1 hour in advance
                </p>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-[#43474D]">
                  Select preferred date &amp; time:
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    aria-label="Preferred date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-lg border border-[#0F2D4A]/15 bg-white px-3 py-2 text-xs font-medium text-[#0F2D4A] outline-none transition focus:border-[#00A896] focus:ring-2 focus:ring-[#00A896]/20"
                  >
                    {dateOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Preferred time"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className="w-full rounded-lg border border-[#0F2D4A]/15 bg-white px-3 py-2 text-xs font-medium text-[#0F2D4A] outline-none transition focus:border-[#00A896] focus:ring-2 focus:ring-[#00A896]/20"
                  >
                    {timeSlots.length === 0 ? (
                      <option value="">Select next day</option>
                    ) : (
                      timeSlots.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-xs text-[#43474D]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00A896]" />
                  <span>Chat or Video consultations available</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00A896]" />
                  <span>Digital prescription &amp; Medical Certificates saved</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00A896]" />
                  <span>Verifiable Medical Certificate</span>
                </li>
              </ul>

              <button
                type="button"
                onClick={handleProceedToBooking}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#0F2D4A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#00182F]"
              >
                <span>Proceed to Booking</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 3. SERVICES SECTION ================= */}
      <section id="services" className="bg-[#F8FAFC] py-16 lg:py-20">
        <ScrollReveal className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Clinical Services
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
              Online consultation and medical care.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#61727A] sm:text-base">
              Accessible primary and specialist care across the Philippines.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Card 1 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#0F2D4A]/8 bg-white p-6 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#006B5F]">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-space-grotesk)] text-xl font-semibold text-[#0F2D4A]">
                  Online Consultation
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#61727A]">
                  Consult with a General Physician or Specialist (Internal
                  Medicine, Pediatrics, OB-GYN) via Chat or Video.
                </p>
              </div>
              <div className="mt-5 space-y-1.5 border-t border-[#0F2D4A]/8 pt-4 text-xs text-[#43474D]">
                <p className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 text-[#00A896]" />
                  Consult via Chat or Video
                </p>
                <p className="flex items-center gap-2">
                  <Video className="h-3.5 w-3.5 text-[#00A896]" />
                  Upload your lab results and Medical History
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#0F2D4A]/8 bg-white p-6 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#006B5F]">
                  <FileBadge2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-space-grotesk)] text-xl font-semibold text-[#0F2D4A]">
                  Medical Certificates
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#61727A]">
                  Clinically assessed medical certificates for work, school, or
                  travel with a unique tamper-proof verification number.
                </p>
              </div>
              <div className="mt-5 space-y-1.5 border-t border-[#0F2D4A]/8 pt-4 text-xs text-[#43474D]">
                <p className="flex items-center gap-2">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#00A896]" />
                  Issued within 30 minutes after physician assessment
                </p>
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#00A896]" />
                  Verifiable via our verification portal
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#0F2D4A]/8 bg-white p-6 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#006B5F]">
                  <HeartHandshake className="h-5 w-5" />
                </div>
                <span className="mt-4 inline-block rounded-full bg-[#F3F7F6] px-2.5 py-0.5 text-[11px] font-bold text-[#0F2D4A]">
                  Continuity of Care
                </span>
                <h3 className="mt-2.5 font-[family-name:var(--font-space-grotesk)] text-xl font-semibold text-[#0F2D4A]">
                  Follow-up Care
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#61727A]">
                  Your diagnoses, clinical assessments, prescriptions, and
                  recommended follow-up dates stay organized in your dashboard.
                </p>
              </div>
              <div className="mt-5 space-y-1.5 border-t border-[#0F2D4A]/8 pt-4 text-xs text-[#43474D]">
                <p className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#00A896]" />
                  One-click follow-up consultation request
                </p>
                <p className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#00A896]" />
                  Email &amp; SMS appointment reminders
                </p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 4. HOW IT WORKS ================= */}
      <section
        id="how-it-works"
        className="border-y border-[#0F2D4A]/6 bg-white py-16 lg:py-20"
      >
        <ScrollReveal className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="text-center">
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Simple 4-Step Flow
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
              How to book a doctor consultation.
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#61727A]">
              From account creation to receiving your e-prescription and medical
              records in one place.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Create Your Account",
                desc: "Sign up quickly with email or Google to unlock your personal patient dashboard.",
              },
              {
                step: "02",
                title: "Choose Type & Doctor",
                desc: "Pick GP or Specialist, and select a doctor or Next Available.",
              },
              {
                step: "03",
                title: "Pick a 15-Min Slot",
                desc: "Choose Chat or Video at least 1 hour ahead and attach any lab results.",
              },
              {
                step: "04",
                title: "Consult & Save Records",
                desc: "Complete your visit and access prescriptions, notes, and med certs anytime.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#0F2D4A]/8 bg-[#F8FAFC] p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-[family-name:var(--font-space-grotesk)] text-2xl font-bold text-[#0F2D4A]">
                    {item.step}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E6F4F1] text-xs font-bold text-[#006B5F]">
                    ✓
                  </span>
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-space-grotesk)] text-base font-semibold text-[#0F2D4A]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#61727A]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 5. MEET OUR DOCTORS ================= */}
      <section id="doctors" className="bg-[#F3FAFF] py-16 lg:py-20">
        <ScrollReveal className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Medical Team
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
              Meet our doctors.
            </h2>
            <p className="mt-2 text-sm text-[#61727A]">
              PRC-licensed physicians ready for online and clinic
              consultations.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {DOCTORS.map((doc) => (
              <div
                key={doc.name}
                className="flex flex-col justify-between rounded-2xl border border-[#0F2D4A]/8 bg-white p-5 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-4px_rgba(15,45,74,0.1)]"
              >
                <div>
                  <div className="flex items-center">
                    <Image
                      src={doc.image}
                      alt={doc.name}
                      width={72}
                      height={72}
                      className="h-18 w-18 rounded-full object-cover ring-2 ring-[#00A896]/35"
                    />
                  </div>

                  <span className="mt-4 inline-block rounded-full bg-[#F3F7F6] px-2.5 py-0.5 text-[11px] font-bold text-[#0F2D4A]">
                    {doc.specialty}
                  </span>
                  <h3 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-lg font-semibold text-[#0F2D4A]">
                    {doc.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#61727A]">
                    {doc.bio}
                  </p>
                </div>

                <div className="mt-5 pt-3">
                  <button
                    type="button"
                    onClick={handleProceedToBooking}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#006B5F] py-2.5 text-xs font-semibold tracking-wide text-white uppercase transition hover:bg-[#005047]"
                  >
                    <span>Book Consultation</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 6. ONLINE CARE & CLINIC LOCATIONS ================= */}
      <section
        id="locations"
        className="border-t border-[#0F2D4A]/6 bg-white py-16 lg:py-20"
      >
        <ScrollReveal className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
                Where We Operate
              </span>
              <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
                Our clinic locations and partners.
              </h2>
              <p className="mt-2 text-sm text-[#61727A]">
                Online doctor consultations are available to patients across the
                Philippines. In-person consultations are available at the clinics
                below by appointment.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#F3F7F6] p-1">
              {["All", "Pampanga", "Bulacan", "Manila", "Cebu"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLocationFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    locationFilter === tab
                      ? "bg-[#0F2D4A] text-white shadow-2xs"
                      : "text-[#61727A] hover:text-[#0F2D4A]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLocations.map((loc) => (
              <div
                key={loc.name}
                className="rounded-2xl border border-[#0F2D4A]/8 bg-[#F8FAFC] p-5 transition hover:border-[#00A896]/40"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#006B5F]">
                  <MapPin className="h-4 w-4" />
                </div>
                <h3 className="mt-3 font-[family-name:var(--font-space-grotesk)] text-lg font-semibold text-[#0F2D4A]">
                  {loc.name}
                </h3>
                <p className="mt-1 text-xs text-[#61727A]">{loc.address}</p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 7. VERIFY MEDICAL CERTIFICATE ================= */}
      <section id="verify" className="bg-[#F3FAFF] py-16 lg:py-20">
        <ScrollReveal className="mx-auto max-w-[900px] px-5 lg:px-8">
          <div className="rounded-2xl border border-[#0F2D4A]/10 bg-white p-6 shadow-[0_10px_28px_-4px_rgba(15,45,74,0.09)] sm:p-9">
            <div>
              <h2 className="font-[family-name:var(--font-space-grotesk)] text-2xl font-semibold text-[#0F2D4A] sm:text-3xl">
                Verify a Medical Certificate
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#61727A] sm:text-sm">
                Received a PADA Health medical certificate? Enter the
                certificate number and patient&apos;s last name exactly as
                printed on the certificate.
              </p>
            </div>

            <form
              onSubmit={handleVerifyCertificate}
              className="mt-6 grid grid-cols-1 items-end gap-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="verify-cert-number"
                  className="mb-1.5 block text-[11px] font-bold tracking-wider text-[#008B8B] uppercase"
                >
                  Certificate Number
                </label>
                <input
                  id="verify-cert-number"
                  type="text"
                  required
                  value={certNumber}
                  onChange={(e) => setCertNumber(e.target.value)}
                  placeholder="Enter certificate number"
                  className="w-full rounded-lg border border-[#61727A]/30 bg-white px-4 py-2.5 font-[family-name:var(--font-space-grotesk)] text-sm text-[#0F2D4A] outline-none transition placeholder:font-[family-name:var(--font-manrope)] placeholder:text-[#8CA3AE] focus:border-[#00A896] focus:ring-3 focus:ring-[#00A896]/15"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="verify-last-name"
                  className="mb-1.5 block text-[11px] font-bold tracking-wider text-[#008B8B] uppercase"
                >
                  Patient&apos;s Last Name
                </label>
                <input
                  id="verify-last-name"
                  type="text"
                  required
                  value={certLastName}
                  onChange={(e) => setCertLastName(e.target.value)}
                  placeholder="Enter last name"
                  className="w-full rounded-lg border border-[#61727A]/30 bg-white px-4 py-2.5 text-sm text-[#0F2D4A] outline-none transition placeholder:text-[#8CA3AE] focus:border-[#00A896] focus:ring-3 focus:ring-[#00A896]/15"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={certLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#006B5F] px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-[#005047] disabled:opacity-60"
                >
                  {certLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Verify Certificate</span>
                </button>
              </div>
            </form>

            <p className="mt-4 text-xs text-[#61727A]">
              Enter certificate number and patient last name, then press verify.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#61727A]">
              Certificate verification confirms issuance by PADA Health and
              displays the certificate&apos;s status. Diagnoses and consultation
              notes are not displayed. For assistance, email{" "}
              <a
                href="mailto:verify@padahealth.ph"
                className="font-semibold text-[#006B5F] hover:underline"
              >
                verify@padahealth.ph
              </a>
              .
            </p>

            {certResult && (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs sm:text-sm ${
                  certResult.valid
                    ? "border-[#00A896] bg-[#E6F4F1] text-[#005047]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {certResult.valid ? (
                  <div className="flex items-start gap-2.5">
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#006B5F]" />
                    <div>
                      <p className="font-bold">
                        Verified Medical Certificate:{" "}
                        <span className="font-[family-name:var(--font-space-grotesk)]">
                          {certResult.certificateNumber}
                        </span>
                      </p>
                      <p className="mt-1 text-xs">
                        Issued by {certResult.doctorName} (
                        <span className="capitalize">
                          {certResult.specialty}
                        </span>
                        )
                      </p>
                      {(certResult.consultationDate || certResult.issuedAt) && (
                        <p className="mt-1 text-xs">
                          Date of Consultation:{" "}
                          <span className="font-semibold">
                            {(() => {
                              const raw =
                                certResult.consultationDate ||
                                certResult.issuedAt ||
                                "";
                              // Format ISO timestamps nicely; keep legacy strings like "10-8-2026" readable
                              if (raw.includes("T") || /^\d{4}-\d{2}-\d{2}/.test(raw)) {
                                const d = new Date(raw);
                                if (!Number.isNaN(d.getTime())) {
                                  return d.toLocaleDateString("en-PH", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  });
                                }
                              }
                              return raw;
                            })()}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p>{certResult.message}</p>
                )}
              </div>
            )}
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 8. TESTIMONIALS ================= */}
      <section className="border-t border-[#0F2D4A]/6 bg-[#F8FAFC] py-16 lg:py-20">
        <ScrollReveal className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="text-center">
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Patient Stories
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
              Kind words from our patients.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.author}
                className="flex flex-col justify-between rounded-2xl border border-[#0F2D4A]/8 bg-white p-6 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.05)]"
              >
                <div>
                  <div className="flex gap-1 text-[#F59E0B]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#43474D] sm:text-sm">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>
                <div className="mt-5 pt-2">
                  <p className="text-xs font-bold text-[#008B8B]">
                    {item.author}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <a
              href="https://www.facebook.com/profile.php?id=61594163729655&sk=reviews"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#008B8B] uppercase hover:underline"
            >
              <span>Read more reviews on Facebook</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 9. FAQ ACCORDION ================= */}
      <section className="border-t border-[#0F2D4A]/6 bg-white py-16 lg:py-20">
        <ScrollReveal className="mx-auto max-w-[820px] px-5 lg:px-8">
          <div className="text-center">
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Common Questions
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A] sm:text-4xl">
              Questions before your consultation?
            </h2>
          </div>

          <div className="mt-9 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-[#0F2D4A]/10 bg-[#F8FAFC] transition"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#0F2D4A]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#006B5F] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#0F2D4A]/8 px-5 py-3.5 text-xs leading-relaxed text-[#43474D] sm:text-sm">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-6 text-xs font-bold tracking-wider text-[#008B8B] uppercase">
            <button
              type="button"
              onClick={handleProceedToBooking}
              className="uppercase hover:underline"
            >
              Book a Consultation
            </button>
            <a href="#locations" className="hover:underline">
              View Clinic Locations
            </a>
            <a href="#verify" className="hover:underline">
              Verify a Certificate
            </a>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 10. ACCEPTED PAYMENT METHODS ================= */}
      <section className="border-t border-[#0F2D4A]/6 bg-[#F3FAFF] py-14">
        <ScrollReveal className="mx-auto max-w-[1100px] px-5 lg:px-8">
          <div className="text-center">
            <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
              Convenient &amp; Secure Payments
            </span>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-2xl font-semibold tracking-tight text-[#0F2D4A] sm:text-3xl">
              Accepted Payment Methods
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#61727A]">
              Pay smoothly for your online consultations and medical certificates
              using your preferred Philippine banking or e-wallet option.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3.5 rounded-2xl border border-[#0F2D4A]/10 bg-white p-4 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(15,45,74,0.1)]">
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2ECEF] bg-white p-1.5">
                <Image
                  src="/images/payments/direct-banking.jpg"
                  alt="PESONet and InstaPay Direct Banking"
                  width={60}
                  height={40}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2D4A]">
                  Direct Banking
                </p>
                <p className="text-xs text-[#61727A]">
                  InstaPay &amp; PESONet transfer
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-[#0F2D4A]/10 bg-white p-4 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(15,45,74,0.1)]">
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2ECEF] bg-white p-1.5">
                <Image
                  src="/images/payments/gcash.png"
                  alt="GCash"
                  width={56}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2D4A]">GCash</p>
                <p className="text-xs text-[#61727A]">
                  Fast mobile e-wallet payment
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-[#0F2D4A]/10 bg-white p-4 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(15,45,74,0.1)]">
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D4F6FB] bg-[#00F0FF]">
                <Image
                  src="/images/payments/gotyme.png"
                  alt="GoTyme Bank"
                  width={60}
                  height={40}
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2D4A]">GoTyme Bank</p>
                <p className="text-xs text-[#61727A]">
                  Instant GoTyme transfer
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-[#0F2D4A]/10 bg-white p-4 shadow-[0_4px_16px_-2px_rgba(11,59,83,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(15,45,74,0.1)]">
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2ECEF] bg-white p-1">
                <Image
                  src="/images/payments/cards.png"
                  alt="Credit and Debit Cards"
                  width={56}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2D4A]">
                  Credit / Debit Cards
                </p>
                <p className="text-xs text-[#61727A]">
                  Visa &amp; Mastercard accepted
                </p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 11. CONTACT US ================= */}
      <section
        id="contact"
        className="border-t border-[#0F2D4A]/6 bg-white py-16 lg:py-20"
      >
        <ScrollReveal className="mx-auto max-w-[1000px] px-5 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <span className="text-[11px] font-bold tracking-widest text-[#008B8B] uppercase">
                Get in Touch
              </span>
              <h2 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-tight text-[#0F2D4A]">
                Contact Us
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#61727A]">
                Have questions about booking, payments, or medical certificates?
                Send us a message and our support team will reply promptly.
              </p>

              <div className="mt-6 space-y-3 text-xs text-[#43474d]">
                <a
                  href="mailto:support@padahealth.ph"
                  className="flex items-center gap-2.5 font-semibold text-[#0F2D4A] hover:text-[#006B5F]"
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-[#DCE7EC] bg-white p-1">
                    <Image
                      src="/images/socials/gmail.jpg"
                      alt="Email"
                      width={24}
                      height={24}
                      className="h-5 w-5 object-contain"
                    />
                  </span>
                  <span>support@padahealth.ph</span>
                </a>
                <a
                  href="https://www.facebook.com/profile.php?id=61594163729655"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 font-semibold text-[#0F2D4A] hover:text-[#006B5F]"
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-[#DCE7EC] bg-white p-1">
                    <Image
                      src="/images/socials/facebook.png"
                      alt="Facebook"
                      width={24}
                      height={24}
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  </span>
                  <span>PADA Health on Facebook</span>
                </a>
                <a
                  href="https://www.instagram.com/mainpadahealth/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 font-semibold text-[#0F2D4A] hover:text-[#006B5F]"
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-[#DCE7EC] bg-white p-1">
                    <Image
                      src="/images/socials/instagram.jpg"
                      alt="Instagram"
                      width={24}
                      height={24}
                      className="h-5 w-5 rounded-xs object-cover"
                    />
                  </span>
                  <span>@mainpadahealth on Instagram</span>
                </a>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5F6FF] text-[#0F2D4A]">
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <span>24/7 Patient Care &amp; Clinic Support</span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-3 rounded-2xl border border-[#0F2D4A]/10 bg-[#F8FBFD] p-6 shadow-xs space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#0F2D4A]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    className="w-full rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2.5 text-sm text-[#0F2D4A] placeholder-[#8AA0AC] focus:border-[#006B5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#0F2D4A]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2.5 text-sm text-[#0F2D4A] placeholder-[#8AA0AC] focus:border-[#006B5F] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#0F2D4A]">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="09XX XXX XXXX"
                  className="w-full rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2.5 text-sm text-[#0F2D4A] placeholder-[#8AA0AC] focus:border-[#006B5F] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#0F2D4A]">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help you?"
                  className="w-full resize-none rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2.5 text-sm text-[#0F2D4A] placeholder-[#8AA0AC] focus:border-[#006B5F] focus:outline-none"
                />
              </div>

              {contactStatus && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                    contactStatus.type === "success"
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {contactStatus.text}
                </div>
              )}

              <button
                type="submit"
                disabled={contactSending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006B5F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#005047] disabled:opacity-60 sm:w-auto"
              >
                {contactSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {contactSending ? "Sending..." : "Send Message"}
                </span>
              </button>
            </form>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 12. DARK NAVY BOTTOM CTA ================= */}
      <section className="bg-[#F3FAFF] py-14">
        <ScrollReveal className="mx-auto max-w-[1000px] px-5 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#0F2D4A] via-[#002B49] to-[#00322C] px-6 py-12 text-center text-white shadow-[0_20px_40px_-8px_rgba(11,59,83,0.28)] sm:px-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#76F4E0] uppercase">
              24-Hour Telehealth &amp; Clinic Care
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-space-grotesk)] text-3xl font-bold tracking-tight sm:text-4xl">
              Need to see a doctor?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-[#CBE7F2]">
              Book an online consultation in 15-minute intervals at least 1
              hour ahead and receive clinical care from licensed physicians.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleProceedToBooking}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#00A896] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#008B8B]"
              >
                <Calendar className="h-4 w-4" />
                <span>Book a Consultation</span>
              </button>
              <Link
                href="/auth"
                className="inline-flex items-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <span>Sign In to Portal</span>
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* ================= 11. FOOTER ================= */}
      <footer className="border-t border-[#0F2D4A]/10 bg-white py-12">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-5 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <Image
                src="/images/padahealthlogo.png"
                alt="PADA Health"
                width={36}
                height={36}
                className="h-8 w-8 object-contain"
              />
              <span className="font-[family-name:var(--font-space-grotesk)] text-base font-bold text-[#0F2D4A]">
                PADA Health
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#61727A]">
              Healthcare, Within Reach. 24/7 online consultations, clinical
              assessments, prescriptions, and verified medical certificates.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold tracking-wider text-[#0F2D4A] uppercase">
              Services
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#61727A]">
              <li>General Physician</li>
              <li>Internal Medicine</li>
              <li>Pediatrics</li>
              <li>OB-GYN</li>
              <li>Medical Certificate</li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold tracking-wider text-[#0F2D4A] uppercase">
              Patient Portal
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#61727A]">
              <li>
                <Link href="/auth" className="hover:text-[#006B5F]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/auth?mode=signup" className="hover:text-[#006B5F]">
                  Create Account
                </Link>
              </li>
              <li>
                <a href="#verify" className="hover:text-[#006B5F]">
                  Verify Medical Certificate
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-[#006B5F]">
                  Contact Us
                </a>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#006B5F]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#006B5F]">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold tracking-wider text-[#0F2D4A] uppercase">
              Care &amp; Socials
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#61727A]">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#006B5F]" />
                <span>Online Nationwide · Philippines</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#006B5F]" />
                <span>Open 24 Hours</span>
              </li>
              <li className="flex items-center gap-2">
                <Image
                  src="/images/socials/gmail.jpg"
                  alt="Gmail"
                  width={16}
                  height={16}
                  className="h-4 w-4 shrink-0 rounded-xs object-contain"
                />
                <a
                  href="mailto:support@padahealth.ph"
                  className="hover:text-[#006B5F]"
                >
                  support@padahealth.ph
                </a>
              </li>
              <li className="pt-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://www.facebook.com/profile.php?id=61594163729655"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="PADA Health Facebook"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#0F2D4A]/12 bg-[#F8FBFD] px-3 py-1.5 text-xs font-semibold text-[#0F2D4A] transition hover:border-[#006B5F] hover:bg-white hover:text-[#006B5F]"
                  >
                    <Image
                      src="/images/socials/facebook.png"
                      alt="Facebook"
                      width={18}
                      height={18}
                      className="h-4.5 w-4.5 rounded-full object-cover"
                    />
                    <span>Facebook</span>
                  </a>
                  <a
                    href="https://www.instagram.com/mainpadahealth/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="PADA Health Instagram"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#0F2D4A]/12 bg-[#F8FBFD] px-3 py-1.5 text-xs font-semibold text-[#0F2D4A] transition hover:border-[#006B5F] hover:bg-white hover:text-[#006B5F]"
                  >
                    <Image
                      src="/images/socials/instagram.jpg"
                      alt="Instagram"
                      width={18}
                      height={18}
                      className="h-4.5 w-4.5 rounded-sm object-cover"
                    />
                    <span>Instagram</span>
                  </a>
                  <a
                    href="mailto:support@padahealth.ph"
                    aria-label="Email PADA Health"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#0F2D4A]/12 bg-[#F8FBFD] px-3 py-1.5 text-xs font-semibold text-[#0F2D4A] transition hover:border-[#006B5F] hover:bg-white hover:text-[#006B5F]"
                  >
                    <Image
                      src="/images/socials/gmail.jpg"
                      alt="Gmail"
                      width={18}
                      height={18}
                      className="h-4.5 w-4.5 rounded-xs object-contain"
                    />
                    <span>Email Us</span>
                  </a>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Accepted Payments Strip in Footer */}
        <div className="mx-auto mt-10 max-w-[1200px] px-5 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#0F2D4A]/8 bg-[#F8FBFD] px-5 py-4 sm:flex-row">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#0F2D4A] uppercase">
                Accepted Payment Methods
              </p>
              <p className="text-xs text-[#61727A]">
                Direct Banking (InstaPay / PESONet), GCash, GoTyme Bank &amp; Cards
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-2.5 shadow-2xs">
                <Image
                  src="/images/payments/direct-banking.jpg"
                  alt="PESONet and InstaPay"
                  width={56}
                  height={24}
                  className="h-6 w-auto object-contain"
                />
              </div>
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-2.5 shadow-2xs">
                <Image
                  src="/images/payments/gcash.png"
                  alt="GCash"
                  width={24}
                  height={24}
                  className="h-5.5 w-5.5 object-contain"
                />
                <span className="text-[11px] font-bold text-[#0F2D4A]">
                  GCash
                </span>
              </div>
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-[#00F0FF] px-2.5 shadow-2xs">
                <Image
                  src="/images/payments/gotyme.png"
                  alt="GoTyme Bank"
                  width={48}
                  height={24}
                  className="h-6 w-auto object-contain"
                />
              </div>
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-2.5 shadow-2xs">
                <Image
                  src="/images/payments/cards.png"
                  alt="Credit / Debit Cards"
                  width={32}
                  height={24}
                  className="h-5.5 w-auto object-contain"
                />
                <span className="text-[11px] font-bold text-[#0F2D4A]">
                  Cards
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-6 flex max-w-[1200px] flex-col items-center justify-between gap-3 border-t border-[#0F2D4A]/8 px-5 pt-6 text-[11px] text-[#61727A] sm:flex-row lg:px-8">
          <span>© 2026 PADA Health. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-[#006B5F]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#006B5F]">
              Terms &amp; Conditions
            </Link>
            <a
              href="https://www.facebook.com/profile.php?id=61594163729655"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#006B5F]"
            >
              <Image
                src="/images/socials/facebook.png"
                alt="Facebook"
                width={14}
                height={14}
                className="h-3.5 w-3.5 rounded-full object-cover"
              />
              <span>Facebook</span>
            </a>
            <a
              href="https://www.instagram.com/mainpadahealth/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#006B5F]"
            >
              <Image
                src="/images/socials/instagram.jpg"
                alt="Instagram"
                width={14}
                height={14}
                className="h-3.5 w-3.5 rounded-xs object-cover"
              />
              <span>Instagram</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Booking Popup Modal */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl">
            <BookingWizard
              doctors={doctors}
              consultationTypes={consultationTypes}
              medCertFee={medCertFee}
              initialDateOverride={selectedDate}
              initialTimeOverride={selectedTime}
              onClose={() => setBookingModalOpen(false)}
              onSuccess={() => setBookingModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
