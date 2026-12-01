"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  WeeklyBarChart,
  SmoothTrendChart,
  DonutOverviewCard,
} from "@/components/dashboard/DashboardCharts";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type {
  AdminDashboardStats,
  AppointmentRow,
  DashboardProfile,
  DoctorPerformanceRow,
} from "@/lib/types/dashboard";
import { Wallet, TrendingUp, CalendarDays, Stethoscope } from "lucide-react";

export default function AdminDashboardView({
  profile,
  appointments: initialAppointments,
  stats,
  doctorPerformance,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  stats: AdminDashboardStats;
  doctorPerformance: DoctorPerformanceRow[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] = useState(initialAppointments);
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <PastelStatCard
              title="Revenue This Month"
              value={`₱${Number(
                stats.total_revenue_this_month
              ).toLocaleString()}`}
              subtitle="Monthly"
              tone="green"
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Revenue Today"
              value={`₱${Number(stats.total_revenue_today).toLocaleString()}`}
              subtitle="Today"
              tone="blue"
              icon={<Wallet className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Today's Consults"
              value={stats.total_consultations_today}
              subtitle={`${stats.pending_appointments} Pending`}
              tone="peach"
              icon={<CalendarDays className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Active Doctors"
              value={doctorPerformance.length}
              subtitle="24/7 Roster"
              tone="pink"
              icon={<Stethoscope className="h-4 w-4" />}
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
              title="Platform Appointment Trend"
              points={weeklyBars.map((b) => ({
                label: b.label,
                value: b.primary + (b.secondary ?? 0),
              }))}
            />
          </div>

          <AppointmentsTable
            title="All Platform Bookings"
            appointments={appointments}
            perspective="staff"
            searchQuery={searchQuery}
            onStatusAction={handleStatusAction}
            updatingId={updatingId}
          />
        </div>

        <div className="space-y-5 xl:col-span-4">
          <DonutOverviewCard
            title="Appointment Breakdown"
            centerLabel="Total"
            slices={[
              {
                label: "Pending",
                value: stats.pending_appointments,
                color: "#E59A3C",
              },
              {
                label: "Confirmed",
                value: stats.confirmed_appointments,
                color: "#1B6CA8",
              },
              {
                label: "Completed",
                value: stats.completed_consultations,
                color: "#138A72",
              },
              {
                label: "Cancelled",
                value: stats.cancelled_appointments,
                color: "#E06D9E",
              },
            ]}
          />

          <UpcomingAppointmentsRail
            appointments={appointments}
            perspective="staff"
          />
        </div>
      </div>
    </DashboardShell>
  );
}
