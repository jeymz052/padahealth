"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PastelStatCard from "@/components/dashboard/PastelStatCard";
import UpcomingAppointmentsRail from "@/components/dashboard/UpcomingAppointmentsRail";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import type {
  AdminDashboardStats,
  AppointmentRow,
  DashboardProfile,
} from "@/lib/types/dashboard";
import { CalendarDays, Clock, CheckCircle2, Wallet } from "lucide-react";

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

          <AppointmentsTable
            title="All Incoming Bookings"
            appointments={appointments}
            perspective="staff"
            onStatusAction={handleStatusAction}
            onSaveConsultationLink={handleSaveConsultationLink}
            updatingId={updatingId}
          />
        </div>

        <div className="space-y-5 xl:col-span-4">
          <UpcomingAppointmentsRail
            appointments={appointments}
            perspective="staff"
          />
        </div>
      </div>
    </DashboardShell>
  );
}
