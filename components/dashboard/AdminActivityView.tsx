"use client";

import { useMemo, useState } from "react";
import DashboardShell, {
  type DateRangeFilter,
} from "@/components/dashboard/DashboardShell";
import type { DashboardProfile } from "@/lib/types/dashboard";
import { Activity } from "lucide-react";

export interface ActivityLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  actor: {
    full_name: string | null;
    role: string | null;
    email: string | null;
  } | null;
}

export default function AdminActivityView({
  profile,
  logs,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  logs: ActivityLogRow[];
  unreadNotifications: number;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    from: "",
    to: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const day = log.created_at.slice(0, 10);
      if (dateRange.from && day < dateRange.from) return false;
      if (dateRange.to && day > dateRange.to) return false;
      if (!q) return true;
      return [
        log.action,
        log.entity_type,
        log.entity_id,
        log.actor?.full_name,
        log.actor?.role,
        log.actor?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [logs, searchQuery, dateRange]);

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0D3B55]">
            Platform Activity Logs
          </h2>
          <p className="mt-0.5 text-xs text-[#6B8794]">
            Audit trail of bookings, status changes, approvals, and system
            updates.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2ECEE] bg-white p-5 text-xs shadow-2xs">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-[#6B8794]">
              <Activity className="mx-auto mb-2 h-8 w-8 text-[#9AB3BF]" />
              No activity logs recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#EFF5F7]">
              {filtered.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#E8F8F4] px-2.5 py-0.5 font-semibold text-[#116E63]">
                        {log.action}
                      </span>
                      <span className="rounded-full bg-[#F2F6F8] px-2 py-0.5 text-[11px] font-medium text-[#4C6B7A]">
                        {log.entity_type}
                      </span>
                    </div>
                    <p className="text-[#355362]">
                      <span className="font-semibold text-[#0D3B55]">
                        {log.actor?.full_name ?? "System"}
                      </span>
                      {log.actor?.role ? ` (${log.actor.role})` : ""}
                      {log.entity_id ? ` · Target: ${log.entity_id}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#6B8794]">
                    {new Date(log.created_at).toLocaleString("en-PH")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
