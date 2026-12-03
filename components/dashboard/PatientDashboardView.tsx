"use client";

import { useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  WeeklyBarChart,
  SmoothTrendChart,
  DonutOverviewCard,
} from "@/components/dashboard/DashboardCharts";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type { AppointmentRow, DashboardProfile } from "@/lib/types/dashboard";
import {
  CalendarClock,
  CheckCircle2,
  Pill,
  FileBadge2,
  CalendarPlus,
} from "lucide-react";

export default function PatientDashboardView({
  profile,
  appointments,
  prescriptionCount,
  certificateCount,
  unreadNotifications,
  medCertFee = 200,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  prescriptionCount: number;
  certificateCount: number;
  unreadNotifications: number;
  medCertFee?: number;
}) {
  const [searchQuery, setSearchQuery] = useState("");

  const upcomingCount = appointments.filter((a) =>
    [
      "pending_confirmation",
      "pending_payment",
      "confirmed",
      "assigned_to_doctor",
      "ongoing",
    ].includes(a.status)
  ).length;

  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;

  const gpCount = appointments.filter(
    (a) => a.consultation_type === "general_physician"
  ).length;
  const specialistCount = appointments.length - gpCount;

  const chatCount = appointments.filter(
    (a) => a.consultation_method === "chat"
  ).length;
  const videoCount = appointments.filter(
    (a) => a.consultation_method === "video"
  ).length;

  const weeklyBars = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map(
    (label, idx) => ({
      label,
      primary: appointments.filter(
        (a) => new Date(a.scheduled_at).getDay() === (idx + 6) % 7
      ).length,
    })
  );

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left / Center Main Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* 4 Pastel KPI Cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <PastelStatCard
              title="Upcoming Visits"
              value={upcomingCount}
              subtitle="Active"
              tone="blue"
              icon={<CalendarClock className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Completed"
              value={completedCount}
              subtitle="History"
              tone="green"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Prescriptions"
              value={prescriptionCount}
              subtitle="Issued"
              tone="pink"
              icon={<Pill className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Med Certificates"
              value={certificateCount}
              subtitle="Issued"
              tone="peach"
              icon={<FileBadge2 className="h-4 w-4" />}
            />
          </div>

          {/* Quick Booking Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#CBEEDB] bg-gradient-to-r from-[#0D3B55] to-[#138A72] p-5 text-white shadow-2xs">
            <div>
              <h2 className="text-base font-bold">
                Need a consultation today? We&apos;re open 24 hours.
              </h2>
              <p className="mt-1 text-xs text-emerald-100">
                GP ₱400 · Specialist ₱800 · Medical Certificate +₱{medCertFee} ·
                15-min slots (at least 1 hour ahead)
              </p>
            </div>
            <Link
              href="/dashboard/patient/book"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0D3B55] shadow-xs transition hover:bg-emerald-50"
            >
              <CalendarPlus className="h-4 w-4 text-[#138A72]" />
              <span>Book a Consultation</span>
            </Link>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <WeeklyBarChart
              title="Consultations by Day"
              primaryLabel="Booked"
              data={weeklyBars}
            />
            <SmoothTrendChart
              title="Visit Activity"
              points={weeklyBars.map((b) => ({
                label: b.label,
                value: b.primary,
              }))}
            />
          </div>

          {/* Appointments History Table */}
          <AppointmentsTable
            title="My Appointments"
            appointments={appointments}
            perspective="patient"
            searchQuery={searchQuery}
          />
        </div>

        {/* Right Rail */}
        <div className="space-y-5 xl:col-span-4">
          <DonutOverviewCard
            title="Consultation Overview"
            centerLabel="Total"
            slices={[
              { label: "GP (₱400)", value: gpCount, color: "#138A72" },
              {
                label: "Specialist (₱800)",
                value: specialistCount,
                color: "#E06D9E",
              },
              { label: "Chat", value: chatCount, color: "#38B28B" },
              { label: "Video", value: videoCount, color: "#E59A3C" },
            ]}
          />

          <UpcomingAppointmentsRail
            appointments={appointments}
            perspective="patient"
          />
        </div>
      </div>
    </DashboardShell>
  );
}
