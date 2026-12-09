"use client";

import { useState } from "react";
import Link from "next/link";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type { AppointmentRow, DashboardProfile } from "@/lib/types/dashboard";
import {
  CheckCircle2,
  CalendarPlus,
  Video,
  MessageSquare,
  ClipboardCheck,
  UserRound,
  Mail,
  Phone,
  Clock,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

export default function PatientDashboardView({
  profile,
  appointments,
  prescriptionCount,
  certificateCount,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  prescriptionCount: number;
  certificateCount: number;
  unreadNotifications: number;
  medCertFee?: number;
}) {
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });

  const dateFilteredAppointments = appointments.filter((a) => {
    const day = a.scheduled_at.slice(0, 10);
    if (dateRange.from && day < dateRange.from) return false;
    if (dateRange.to && day > dateRange.to) return false;
    return true;
  });

  const activeStatuses = [
    "pending_confirmation",
    "pending_payment",
    "confirmed",
    "assigned_to_doctor",
    "ongoing",
  ];

  const todayManila = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const upcomingAppointments = appointments
    .filter((a) => {
      if (!activeStatuses.includes(a.status)) return false;
      const apptDay = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(a.scheduled_at));
      return apptDay >= todayManila;
    })
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );

  const nextAppointment = upcomingAppointments[0] ?? null;

  const pendingActionCount = appointments.filter((a) =>
    ["pending_payment", "pending_confirmation"].includes(a.status)
  ).length;

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left / Center Main Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Primary Book a Consultation CTA */}
          <Link
            href="/dashboard/patient/book"
            className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0D3B55] to-[#138A72] p-5 text-white shadow-sm transition hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <CalendarPlus className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-wide uppercase">
                  BOOK A CONSULTATION NOW
                </p>
                <p className="mt-0.5 text-xs text-white/85">
                  Schedule a 15-minute online chat or video consultation with a licensed doctor.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0D3B55] shadow-xs transition group-hover:bg-[#E6F7EE]">
              <span>Book Now</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>

          {/* Next Consultation & Care Checklist */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Next Consultation Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0D3B55]">
                    Next Consultation
                  </h3>
                  {nextAppointment && (
                    <span className="rounded-full bg-[#E6F7EE] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#138A72]">
                      {nextAppointment.status.replace(/_/g, " ")}
                    </span>
                  )}
                </div>

                {nextAppointment ? (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-start justify-between gap-3 rounded-xl bg-[#F4F8F9] p-3.5">
                      <div>
                        <p className="text-sm font-bold text-[#0D3B55]">
                          {nextAppointment.doctor?.profile?.full_name ||
                            (nextAppointment.is_next_available_doctor
                              ? "Next Available Doctor"
                              : "Assigned Physician")}
                        </p>
                        <p className="mt-0.5 text-xs capitalize text-[#5A7684]">
                          {nextAppointment.consultation_type.replace(/_/g, " ")}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D3B55] shadow-2xs">
                        {nextAppointment.consultation_method === "video" ? (
                          <Video className="h-3.5 w-3.5 text-[#138A72]" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5 text-[#138A72]" />
                        )}
                        <span className="capitalize">
                          {nextAppointment.consultation_method}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#4F6D7A]">
                      <Clock className="h-4 w-4 text-[#138A72]" />
                      <span>
                        {new Date(nextAppointment.scheduled_at).toLocaleString(
                          "en-PH",
                          {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          }
                        )}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs text-[#6B8794]">
                      <span className="font-semibold text-[#0D3B55]">
                        Reason:{" "}
                      </span>
                      {nextAppointment.chief_complaint}
                    </p>

                    {["confirmed", "assigned_to_doctor", "ongoing"].includes(
                      nextAppointment.status
                    ) &&
                      (() => {
                        const targetUrl =
                          nextAppointment.consultation_method === "chat"
                            ? nextAppointment.consultation_link ||
                              nextAppointment.doctor?.fb_link
                            : nextAppointment.consultation_link;
                        if (!targetUrl) return null;
                        return (
                          <div className="space-y-1.5">
                            <a
                              href={targetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#138A72] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0F735F]"
                            >
                              {nextAppointment.consultation_method === "video" ? (
                                <Video className="h-3.5 w-3.5" />
                              ) : (
                                <MessageSquare className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {nextAppointment.consultation_method === "chat"
                                  ? "Open Facebook Chat"
                                  : "Join Video Consultation"}
                              </span>
                            </a>
                            {nextAppointment.consultation_method === "video" && (
                              <p className="text-[11px] font-medium text-[#4F6D7A]">
                                Please be in the meeting room at least 5 minutes
                                before the consultation.
                              </p>
                            )}
                          </div>
                        );
                      })()}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-dashed border-[#D3E3E7] bg-[#FAFDFE] p-5 text-center">
                    <p className="text-xs font-semibold text-[#0D3B55]">
                      No upcoming consultation scheduled
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B8794]">
                      Book a 15-minute online consultation with a licensed
                      doctor anytime.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-[#EDF3F5] pt-3">
                <Link
                  href="/dashboard/patient/book"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#138A72] hover:underline"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>
                    {nextAppointment
                      ? "Book another consultation"
                      : "Schedule a consultation"}
                  </span>
                </Link>
              </div>
            </div>

            {/* Care & Visit Checklist Card */}
            <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#138A72]" />
                <h3 className="text-sm font-bold text-[#0D3B55]">
                  Consultation Checklist
                </h3>
              </div>

              <ul className="mt-4 space-y-3 text-xs text-[#4F6D7A]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#138A72]" />
                  <span>
                    <strong className="text-[#0D3B55]">Prepare notes:</strong>{" "}
                    List your symptoms, duration, and current medications before
                    joining.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#138A72]" />
                  <span>
                    <strong className="text-[#0D3B55]">
                      Records &amp; Certificates:
                    </strong>{" "}
                    You have {prescriptionCount} prescription
                    {prescriptionCount === 1 ? "" : "s"} and {certificateCount}{" "}
                    medical certificate{certificateCount === 1 ? "" : "s"} on
                    file.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E59A3C]" />
                  <span>
                    <strong className="text-[#0D3B55]">
                      Payment &amp; Approval:
                    </strong>{" "}
                    {pendingActionCount > 0
                      ? `${pendingActionCount} booking${pendingActionCount === 1 ? " is" : "s are"} awaiting payment verification or confirmation.`
                      : "All submitted bookings are up to date."}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Right Rail */}
        <div className="space-y-5 xl:col-span-4">
          <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7EE] text-[#138A72]">
                <UserRound className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[#0D3B55]">
                  {profile.full_name}
                </h3>
                <p className="text-[11px] font-medium text-[#6B8794]">
                  Patient Account · {appointments.length} total visit
                  {appointments.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#EDF3F5] pt-3 text-xs text-[#4F6D7A]">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#138A72]" />
                <span className="truncate">{profile.email}</span>
              </div>
              {profile.mobile_number && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#138A72]" />
                  <span>{profile.mobile_number}</span>
                </div>
              )}
            </div>
          </div>

          <UpcomingAppointmentsRail
            appointments={appointments}
            perspective="patient"
          />
        </div>

        {/* Full-Width Appointments History Table */}
        <div className="xl:col-span-12">
          <AppointmentsTable
            title="My Appointments"
            appointments={dateFilteredAppointments}
            perspective="patient"
          />
        </div>
      </div>
    </DashboardShell>
  );
}
