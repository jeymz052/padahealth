"use client";

import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  DonutOverviewCard,
  WeeklyBarChart,
} from "@/components/dashboard/DashboardCharts";
import type {
  AdminDashboardStats,
  AppointmentRow,
  DashboardProfile,
  DoctorPerformanceRow,
} from "@/lib/types/dashboard";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Wallet,
} from "lucide-react";

export default function SecretaryStatsView({
  profile,
  stats,
  doctorPerf,
  appointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  stats: AdminDashboardStats;
  doctorPerf: DoctorPerformanceRow[];
  appointments: AppointmentRow[];
  unreadNotifications: number;
}) {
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
    <DashboardShell profile={profile} unreadNotifications={unreadNotifications}>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Daily Consultation Statistics
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Monitor daily consultation volume, status distribution, and doctor
            activity.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <PastelStatCard
            title="Today's Consultations"
            value={stats.total_consultations_today}
            subtitle="Today"
            tone="blue"
            icon={<CalendarDays className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Pending Queue"
            value={stats.pending_appointments}
            subtitle="Waiting"
            tone="pink"
            icon={<Clock className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed Total"
            value={stats.completed_consultations}
            subtitle={`${stats.ongoing_consultations} Ongoing`}
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Revenue Today"
            value={`₱${Number(stats.total_revenue_today).toLocaleString()}`}
            subtitle={`Month: ₱${Number(stats.total_revenue_this_month).toLocaleString()}`}
            tone="peach"
            icon={<Wallet className="h-4 w-4" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <WeeklyBarChart
              title="Consultations by Day (Chat vs Video)"
              primaryLabel="Chat"
              secondaryLabel="Video"
              data={weeklyBars}
            />
          </div>
          <div className="lg:col-span-5">
            <DonutOverviewCard
              title="Overall Status Breakdown"
              centerLabel="All"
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
                  label: "Ongoing",
                  value: stats.ongoing_consultations,
                  color: "#7C6AE6",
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
          </div>
        </div>

        {/* Doctor Breakdown Table */}
        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
            <BarChart3 className="h-4 w-4 text-[#1D9A8E]" />
            Doctor Consultation Summary
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#EEF4F6] text-[11px] font-semibold uppercase text-[#6B8794]">
                  <th className="py-2 pr-4">Doctor</th>
                  <th className="py-2 pr-4">Specialty</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2 pr-4">Completed</th>
                  <th className="py-2 pr-4">Cancelled</th>
                  <th className="py-2">No Show</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F6F8]">
                {doctorPerf.map((row) => (
                  <tr key={row.doctor_id}>
                    <td className="py-2.5 pr-4 font-bold text-[#0D3B55]">
                      Dr. {row.doctor_name}
                    </td>
                    <td className="py-2.5 pr-4 capitalize text-[#4C6B7A]">
                      {row.specialty.replace(/_/g, " ")}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">
                      {row.total_appointments}
                    </td>
                    <td className="py-2.5 pr-4 text-[#138A72]">
                      {row.completed_appointments}
                    </td>
                    <td className="py-2.5 pr-4 text-rose-600">
                      {row.cancelled_appointments}
                    </td>
                    <td className="py-2.5 text-[#6B8794]">
                      {row.no_show_appointments}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
