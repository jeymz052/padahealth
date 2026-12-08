"use client";

import { useMemo, useState } from "react";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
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
  Award,
  CheckCircle2,
  Download,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";

type ReportPeriod = "all" | "day" | "week" | "month";

export default function AdminReportsView({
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
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });
  const [period, setPeriod] = useState<ReportPeriod>("all");

  const filteredAppointments = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    const weekStartStr = weekStart.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);

    return appointments.filter((a) => {
      const day = a.scheduled_at.slice(0, 10);
      if (period === "day" && day !== todayStr) return false;
      if (period === "week" && (day < weekStartStr || day > todayStr)) return false;
      if (period === "month" && !day.startsWith(monthPrefix)) return false;
      if (dateRange.from && day < dateRange.from) return false;
      if (dateRange.to && day > dateRange.to) return false;
      return true;
    });
  }, [appointments, dateRange, period]);

  const paidRevenue = useMemo(
    () =>
      filteredAppointments
        .filter((a) => a.payment_status === "paid")
        .reduce((sum, a) => sum + Number(a.total_amount ?? 0), 0),
    [filteredAppointments]
  );

  const completedCount = useMemo(
    () => filteredAppointments.filter((a) => a.status === "completed").length,
    [filteredAppointments]
  );

  const cancelledCount = useMemo(
    () => filteredAppointments.filter((a) => a.status === "cancelled").length,
    [filteredAppointments]
  );

  const weeklyBars = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map(
    (label, idx) => {
      const dayAppts = filteredAppointments.filter(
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

  const handleExportCsv = () => {
    const header = [
      "Appointment #",
      "Date",
      "Consultation Type",
      "Method",
      "Status",
      "Payment Status",
      "Amount (PHP)",
    ];
    const rows = filteredAppointments.map((a) => [
      a.appointment_number,
      a.scheduled_at,
      a.consultation_type,
      a.consultation_method,
      a.status,
      a.payment_status,
      String(a.total_amount ?? 0),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pada-health-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
              Revenue & Operational Reports
            </h2>
            <p className="mt-0.5 text-xs text-[#6B8794]">
              Financial summaries, consultation outcomes, and doctor performance
              metrics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#DCE7EC] bg-white p-1">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "day", label: "By Day" },
                  { key: "week", label: "By Week" },
                  { key: "month", label: "By Month" },
                ] as { key: ReportPeriod; label: string }[]
              ).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriod(p.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    period === p.key
                      ? "bg-[#138A72] text-white"
                      : "text-[#4C6B7A] hover:text-[#0D3B55]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B5250]"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <PastelStatCard
            title="Paid Revenue (Filtered)"
            value={`₱${paidRevenue.toLocaleString()}`}
            subtitle={`Today: ₱${Number(stats.total_revenue_today).toLocaleString()}`}
            tone="peach"
            icon={<Wallet className="h-4 w-4" />}
          />
          <PastelStatCard
            title="This Month Revenue"
            value={`₱${Number(stats.total_revenue_this_month).toLocaleString()}`}
            subtitle="Month to Date"
            tone="blue"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Completed"
            value={completedCount}
            subtitle="Consultations"
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <PastelStatCard
            title="Cancelled"
            value={cancelledCount}
            subtitle="Filtered Range"
            tone="pink"
            icon={<XCircle className="h-4 w-4" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <WeeklyBarChart
              title="Consultation Method Volume"
              primaryLabel="Chat"
              secondaryLabel="Video"
              data={weeklyBars}
            />
          </div>
          <div className="lg:col-span-5">
            <DonutOverviewCard
              title="Status Distribution"
              centerLabel="Visits"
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

        {/* Doctor Performance Table */}
        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#0D3B55]">
            <Award className="h-4 w-4 text-[#1D9A8E]" />
            Doctor Performance Statistics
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
                  <th className="py-2 pr-4">No Show</th>
                  <th className="py-2 text-right">Revenue Generated</th>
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
                    <td className="py-2.5 pr-4 text-[#6B8794]">
                      {row.no_show_appointments}
                    </td>
                    <td className="py-2.5 text-right font-bold text-[#0D3B55]">
                      ₱{Number(row.total_revenue_generated ?? 0).toLocaleString()}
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
