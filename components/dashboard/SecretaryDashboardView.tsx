"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { triggerAppointmentNotification } from "@/lib/notifications/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type {
  AdminDashboardStats,
  AppointmentRow,
  DashboardProfile,
} from "@/lib/types/dashboard";
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  Wallet,
  Video,
  MessageSquare,
} from "lucide-react";

export default function SecretaryDashboardView({
  profile,
  appointments: initialAppointments,
  stats,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  stats: AdminDashboardStats;
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] = useState(initialAppointments);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const todayManila = useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
    []
  );

  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date()),
    []
  );

  const todaysAppointments = useMemo(() => {
    return appointments
      .filter((a) => {
        const apptDay = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Manila",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(a.scheduled_at));
        return apptDay === todayManila && a.status !== "cancelled";
      })
      .sort(
        (a, b) =>
          new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      );
  }, [appointments, todayManila]);

  const handleStatusAction = async (
    appointmentId: string,
    nextStatus: string
  ) => {
    setUpdatingId(appointmentId);
    const payload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === "completed") {
      payload.completed_at = new Date().toISOString();
    }
    const { error } = await supabase
      .from("appointments")
      .update(payload)
      .eq("id", appointmentId);

    if (!error) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId ? { ...a, status: nextStatus } : a
        )
      );
      if (nextStatus === "completed") {
        triggerAppointmentNotification({
          event: "consultation_completed",
          appointmentId,
        });
      }
      router.refresh();
    }
    setUpdatingId(null);
  };

  const handleSaveConsultationLink = async (
    appointmentId: string,
    link: string | null
  ) => {
    setUpdatingId(appointmentId);
    const { error } = await supabase
      .from("appointments")
      .update({ consultation_link: link })
      .eq("id", appointmentId);

    if (!error) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId ? { ...a, consultation_link: link } : a
        )
      );
      router.refresh();
    }
    setUpdatingId(null);
  };

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <PastelStatCard
              title="Consultations Today"
              value={stats.total_consultations_today}
              subtitle="Today"
              tone="blue"
              icon={<CalendarDays className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Pending Bookings"
              value={stats.pending_appointments}
              subtitle="Action Needed"
              tone="pink"
              icon={<Clock className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Confirmed"
              value={stats.confirmed_appointments}
              subtitle={`${stats.ongoing_consultations} Ongoing`}
              tone="green"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <PastelStatCard
              title="Revenue Today"
              value={`₱${Number(stats.total_revenue_today).toLocaleString()}`}
              subtitle="Paid"
              tone="peach"
              icon={<Wallet className="h-4 w-4" />}
            />
          </div>
        </div>

        <div className="space-y-5 xl:col-span-4">
          <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0D3B55]">
                  Appointments Today
                </h3>
                <p className="text-[11px] font-medium text-[#6B8794]">
                  {todayLabel}
                </p>
              </div>
              <span className="rounded-full bg-[#E6F7EE] px-2.5 py-1 text-xs font-bold text-[#138A72]">
                {todaysAppointments.length}
              </span>
            </div>

            {todaysAppointments.length === 0 ? (
              <div className="rounded-xl bg-[#F7FAFC] p-5 text-center text-xs text-[#6B8794]">
                No appointments scheduled for today.
              </div>
            ) : (
              <div className="space-y-2.5">
                {todaysAppointments.map((appt) => {
                  const timeLabel = new Date(
                    appt.scheduled_at
                  ).toLocaleTimeString("en-PH", {
                    timeZone: "Asia/Manila",
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={appt.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF3F6] bg-[#FAFDFE] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0D3B55]">
                          {appt.patient?.full_name || "Patient"}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B8794]">
                          <Clock className="h-3 w-3 text-[#138A72]" />
                          <span>{timeLabel}</span>
                          <span>&bull;</span>
                          <span className="truncate">
                            {appt.doctor?.profile?.full_name || "Unassigned"}
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold capitalize text-[#0D3B55] shadow-2xs">
                          {appt.consultation_method === "video" ? (
                            <Video className="h-3 w-3 text-[#138A72]" />
                          ) : (
                            <MessageSquare className="h-3 w-3 text-[#138A72]" />
                          )}
                          {appt.consultation_method}
                        </span>
                        <span className="text-[10px] font-medium capitalize text-[#5A7684]">
                          {appt.status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="xl:col-span-12">
          <AppointmentsTable
            title="All Incoming Bookings"
            appointments={appointments}
            perspective="staff"
            onStatusAction={handleStatusAction}
            onSaveConsultationLink={handleSaveConsultationLink}
            updatingId={updatingId}
          />
        </div>
      </div>
    </DashboardShell>
  );
}
