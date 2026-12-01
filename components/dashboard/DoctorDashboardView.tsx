"use client";

import { useEffect, useState } from "react";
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
import type { AppointmentRow, DashboardProfile } from "@/lib/types/dashboard";
import { Users, Clock, CheckCircle2, CalendarCheck } from "lucide-react";

export default function DoctorDashboardView({
  profile,
  appointments: initialAppointments,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  appointments: AppointmentRow[];
  unreadNotifications: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [appointments, setAppointments] = useState(initialAppointments);
  const [searchQuery, setSearchQuery] = useState("");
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
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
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
            appointments={appointments}
            perspective="doctor"
            searchQuery={searchQuery}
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
