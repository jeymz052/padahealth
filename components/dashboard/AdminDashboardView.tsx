"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { triggerAppointmentNotification } from "@/lib/notifications/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import {
  WeeklyBarChart,
  SmoothTrendChart,
  DonutOverviewCard,
} from "@/components/dashboard/DashboardCharts";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import AdminPaymentSettings from "@/components/dashboard/AdminPaymentSettings";
import type {
  AdminDashboardStats,
  AppointmentRow,
  DashboardProfile,
  DoctorPerformanceRow,
  PaymentMethodOption,
} from "@/lib/types/dashboard";
import {
  Wallet,
  TrendingUp,
  CalendarDays,
  Stethoscope,
  RefreshCw,
  Check,
  X,
} from "lucide-react";

export default function AdminDashboardView({
  profile,
  appointments: initialAppointments,
  stats,
  doctorPerformance,
  paymentMethods,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  stats: AdminDashboardStats;
  doctorPerformance: DoctorPerformanceRow[];
  paymentMethods: PaymentMethodOption[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const activeTab = searchParams.get("tab") ?? "overview";

  const [appointments, setAppointments] = useState(initialAppointments);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleApprovePayment = async (appointmentId: string) => {
    setUpdatingId(appointmentId);
    setActionError(null);
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("appointments")
      .update({
        payment_status: "paid",
        paid_at: nowIso,
        status: "confirmed",
        confirmed_at: nowIso,
      })
      .eq("id", appointmentId)
      .select("id")
      .maybeSingle();

    if (error) {
      setActionError(error.message);
    } else if (!data) {
      setActionError("Unable to update appointment. Please check your permissions.");
    } else {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? { ...a, payment_status: "paid", status: "confirmed" }
            : a
        )
      );
      router.refresh();
    }
    setUpdatingId(null);
  };

  const pendingReschedules = appointments.filter(
    (a) => a.reschedule_status === "pending" && a.requested_reschedule_at
  );

  const handleApproveReschedule = async (appt: AppointmentRow) => {
    if (!appt.requested_reschedule_at) return;
    setUpdatingId(appt.id);
    const nextStatus =
      appt.payment_status === "paid" ? "confirmed" : "pending_confirmation";
    const { error } = await supabase
      .from("appointments")
      .update({
        scheduled_at: appt.requested_reschedule_at,
        status: nextStatus,
        reschedule_status: "approved",
        requested_reschedule_at: null,
      })
      .eq("id", appt.id);

    if (!error) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appt.id
            ? {
                ...a,
                scheduled_at: appt.requested_reschedule_at!,
                status: nextStatus,
                reschedule_status: "approved",
                requested_reschedule_at: null,
              }
            : a
        )
      );
      triggerAppointmentNotification({
        event: "reschedule_decision",
        appointmentId: appt.id,
        decision: "approved",
      });
      router.refresh();
    }
    setUpdatingId(null);
  };

  const handleRejectReschedule = async (appt: AppointmentRow) => {
    setUpdatingId(appt.id);
    const restoredStatus =
      appt.payment_status === "paid" ? "confirmed" : "pending_confirmation";
    const { error } = await supabase
      .from("appointments")
      .update({
        status: restoredStatus,
        reschedule_status: "rejected",
        requested_reschedule_at: null,
      })
      .eq("id", appt.id);

    if (!error) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appt.id
            ? {
                ...a,
                status: restoredStatus,
                reschedule_status: "rejected",
                requested_reschedule_at: null,
              }
            : a
        )
      );
      triggerAppointmentNotification({
        event: "reschedule_decision",
        appointmentId: appt.id,
        decision: "rejected",
      });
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
    >
      {activeTab === "settings" ? (
        <AdminPaymentSettings initialMethods={paymentMethods} />
      ) : (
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

            {pendingReschedules.length > 0 && (
              <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-purple-700" />
                  <h3 className="text-sm font-bold text-[#0D3B55]">
                    Pending Reschedule Approvals ({pendingReschedules.length})
                  </h3>
                </div>
                <div className="mt-3 space-y-2.5">
                  {pendingReschedules.map((appt) => (
                    <div
                      key={appt.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-200/80 bg-white p-3.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#0D3B55]">
                          <span className="font-mono text-[#138A72]">
                            {appt.appointment_number}
                          </span>{" "}
                          · {appt.patient?.full_name || "Patient"}
                        </p>
                        <p className="text-[#4F6D7A]">
                          Current:{" "}
                          {new Date(appt.scheduled_at).toLocaleString("en-PH", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}{" "}
                          → Requested:{" "}
                          <strong className="text-purple-800">
                            {new Date(
                              appt.requested_reschedule_at!
                            ).toLocaleString("en-PH", {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </strong>
                        </p>
                        {appt.reschedule_reason && (
                          <p className="text-[11px] text-[#6B8794]">
                            Reason: {appt.reschedule_reason}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={updatingId === appt.id}
                          onClick={() => handleApproveReschedule(appt)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#138A72] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0F715D] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === appt.id}
                          onClick={() => handleRejectReschedule(appt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {actionError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {actionError}
              </div>
            )}

            <AppointmentsTable
              title="All Platform Bookings"
              appointments={appointments}
              perspective="admin"
              onApprovePayment={handleApprovePayment}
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
      )}
    </DashboardShell>
  );
}
