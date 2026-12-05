"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  WeeklyBarChart,
  SmoothTrendChart,
  DonutOverviewCard,
} from "@/components/dashboard/DashboardCharts";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type { AppointmentRow, DashboardProfile } from "@/lib/types/dashboard";
import { Users, Clock, CheckCircle2, CalendarCheck, Stethoscope, CalendarPlus } from "lucide-react";

export default function DoctorDashboardView({
  profile,
  appointments: initialAppointments,
  followUpCount = 0,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  followUpCount?: number;
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] = useState(initialAppointments);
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
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [todayStr, setTodayStr] = useState("");

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
  }, []);

  const todaysCount = todayStr
    ? appointments.filter((a) => a.scheduled_at.slice(0, 10) === todayStr).length
    : 0;
  const pendingCount = appointments.filter((a) =>
    ["pending_confirmation", "confirmed", "assigned_to_doctor"].includes(
      a.status
    )
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;
  const uniquePatients = new Set(appointments.map((a) => a.patient_id)).size;

  const handleStatusAction = async (
    appointmentId: string,
    nextStatus: string
  ) => {
    setUpdatingId(appointmentId);
    const { error } = await supabase
      .from("appointments")
      .update({ status: nextStatus })
      .eq("id", appointmentId);

    if (!error) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId ? { ...a, status: nextStatus } : a
        )
      );
      router.refresh();
    }
    setUpdatingId(null);
  };

  const weeklyBars = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map(
    (label, idx) => {
      const dayAppts = appointments.filter(
        (a) => new Date(a.scheduled_at).getDay() === (idx + 6) % 7
      );
      return {
        label,
        primary: dayAppts.filter((a) => a.consultation_method === "chat")
          .length,
        secondary: dayAppts.filter((a) => a.consultation_method === "video")
          .length,
      };
    }
  );

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECEE] bg-white px-5 py-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-bold text-[#0D3B55]">
                Follow-up Patients:{" "}
                <span className="text-[#1D9A8E]">{followUpCount}</span>
              </span>
              <span className="text-[#6B8794]">
                Upcoming:{" "}
                <strong className="text-[#0D3B55]">
                  {
                    appointments.filter((a) =>
                      ["confirmed", "assigned_to_doctor", "ongoing"].includes(
                        a.status
                      )
                    ).length
                  }
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/doctor/consultations"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D9A8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#178177]"
              >
                <Stethoscope className="h-3.5 w-3.5" />
                Open Consultations
              </Link>
              <Link
                href="/dashboard/doctor/patients"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D3B55] hover:bg-[#F4F8FA]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#1D9A8E]" />
                My Patients
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <PastelStatCard
              title="My Patients"
              value={uniquePatients}
              subtitle="Total"
              tone="blue"
              icon={<Users className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Today's Visits"
              value={todaysCount}
              subtitle="Today"
              tone="peach"
              icon={<CalendarCheck className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Pending Queue"
              value={pendingCount}
              subtitle="Waiting"
              tone="pink"
              icon={<Clock className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Completed"
              value={completedCount}
              subtitle="Done"
              tone="green"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <WeeklyBarChart
              title="Daily Appointment Stats"
              primaryLabel="Chat"
              secondaryLabel="Video"
              data={weeklyBars}
            />
            <SmoothTrendChart
              title="Consultation Volume"
              points={weeklyBars.map((b) => ({
                label: b.label,
                value: b.primary + (b.secondary ?? 0),
              }))}
            />
          </div>

          <AppointmentsTable
            title="Assigned Patient Consultations"
            appointments={dateFilteredAppointments}
            perspective="doctor"
            onStatusAction={handleStatusAction}
            updatingId={updatingId}
          />
        </div>

        <div className="space-y-5 xl:col-span-4">
          <DonutOverviewCard
            title="Consultation Status"
            centerLabel="Total"
            slices={[
              { label: "Pending", value: pendingCount, color: "#E59A3C" },
              {
                label: "Ongoing",
                value: appointments.filter((a) => a.status === "ongoing")
                  .length,
                color: "#1B6CA8",
              },
              { label: "Completed", value: completedCount, color: "#138A72" },
              {
                label: "Cancelled",
                value: appointments.filter((a) => a.status === "cancelled")
                  .length,
                color: "#E06D9E",
              },
            ]}
          />

          <UpcomingAppointmentsRail
            appointments={appointments}
            perspective="doctor"
          />
        </div>
      </div>
    </DashboardShell>
  );
}
