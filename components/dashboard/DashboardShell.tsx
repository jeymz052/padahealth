"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { DashboardProfile, UserRole } from "@/lib/types/dashboard";
import FloatingMessengerWidget from "@/components/messenger/FloatingMessengerWidget";
import {
  LayoutDashboard,
  CalendarPlus,
  CalendarDays,
  FileText,
  Pill,
  FileBadge2,
  Users,
  Stethoscope,
  MessageSquare,
  Settings,
  BarChart3,
  Activity,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  Calendar,
  CalendarClock,
  CheckCheck,
  Loader2,
  ChevronDown,
} from "lucide-react";

interface NotificationItem {
  id: string;
  appointment_id: string | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  patient: [
    { label: "Dashboard", href: "/dashboard/patient", icon: LayoutDashboard },
    { label: "Book Consultation", href: "/dashboard/patient/book", icon: CalendarPlus },
    { label: "Appointments", href: "/dashboard/patient/appointments", icon: CalendarDays },
    { label: "Messages", href: "/dashboard/messages", icon: MessageSquare },
    { label: "Medical Records", href: "/dashboard/patient/records", icon: FileText },
    { label: "Profile Settings", href: "/dashboard/patient/profile", icon: Settings },
  ],
  doctor: [
    { label: "Dashboard", href: "/dashboard/doctor", icon: LayoutDashboard },
    { label: "Consultations", href: "/dashboard/doctor/consultations", icon: Stethoscope },
    { label: "My Patients", href: "/dashboard/doctor/patients", icon: Users },
    { label: "Schedule", href: "/dashboard/doctor/schedule", icon: CalendarClock },
    { label: "Profile Settings", href: "/dashboard/doctor/profile", icon: Settings },
  ],
  secretary: [
    { label: "Dashboard", href: "/dashboard/secretary", icon: LayoutDashboard },
    { label: "All Bookings", href: "/dashboard/secretary/bookings", icon: CalendarDays },
    { label: "Patients", href: "/dashboard/secretary/patients", icon: Users },
    { label: "Messages", href: "/dashboard/messages", icon: MessageSquare },
    { label: "Inquiries", href: "/dashboard/secretary/inquiries", icon: MessageSquare },
    { label: "Documents", href: "/dashboard/secretary/documents", icon: FileText },
    { label: "Profile Settings", href: "/dashboard/secretary/profile", icon: Settings },
  ],
  super_admin: [
    { label: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
    { label: "Appointments", href: "/dashboard/admin/appointments", icon: CalendarDays },
    { label: "Doctors & Staff", href: "/dashboard/admin/staff", icon: Users },
    { label: "Messages", href: "/dashboard/messages", icon: MessageSquare },
    { label: "Revenue Reports", href: "/dashboard/admin/reports", icon: BarChart3 },
    { label: "Activity Logs", href: "/dashboard/admin/activity", icon: Activity },
    { label: "Pricing & Settings", href: "/dashboard/admin/settings", icon: Settings },
    { label: "Profile Settings", href: "/dashboard/admin/profile", icon: Settings },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  patient: "Patient",
  doctor: "Doctor",
  secretary: "Secretary",
  super_admin: "Super Admin",
};

export interface DateRangeFilter {
  from: string;
  to: string;
}

interface DashboardShellProps {
  profile: DashboardProfile;
  unreadNotifications?: number;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  dateRange?: DateRangeFilter;
  onDateRangeChange?: (range: DateRangeFilter) => void;
  children: React.ReactNode;
}

export default function DashboardShell({
  profile,
  unreadNotifications = 0,
  searchQuery = "",
  onSearchChange,
  dateRange,
  onDateRangeChange,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [unreadCount, setUnreadCount] = useState(unreadNotifications);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUnreadCount(unreadNotifications);
  }, [unreadNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        dateRef.current &&
        !dateRef.current.contains(event.target as Node)
      ) {
        setDateOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      setLoadingNotifs(true);
      const { data } = await supabase
        .from("notifications")
        .select("id, appointment_id, type, title, message, is_read, created_at")
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!active) return;
      setLoadingNotifs(false);
      if (data) {
        setNotifications(data as NotificationItem[]);
        setUnreadCount(data.filter((n) => !n.is_read).length);
      }
    };

    loadNotifications();

    const channel = supabase
      .channel(`notifications:${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${profile.id}`,
        },
        (payload) => {
          const item = payload.new as NotificationItem;
          setNotifications((prev) => [item, ...prev].slice(0, 20));
          if (!item.is_read) {
            setUnreadCount((c) => c + 1);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [profile.id, supabase]);

  const roleNotifTarget: Record<UserRole, string> = {
    patient: "/dashboard/patient/appointments",
    doctor: "/dashboard/doctor/consultations",
    secretary: "/dashboard/secretary",
    super_admin: "/dashboard/admin",
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotifOpen(false);
    router.push(roleNotifTarget[profile.role] ?? "/dashboard");
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const todayLabel = new Date().toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });

  const hasDateFilter = Boolean(dateRange?.from || dateRange?.to);

  const dateFilterLabel = (() => {
    if (!onDateRangeChange) return `${todayLabel} · 24/7`;
    if (dateRange?.from && dateRange?.to) {
      if (dateRange.from === dateRange.to) return dateRange.from;
      return `${dateRange.from} – ${dateRange.to}`;
    }
    if (dateRange?.from) return `From ${dateRange.from}`;
    if (dateRange?.to) return `Until ${dateRange.to}`;
    return "All Dates";
  })();

  const applyDatePreset = (preset: "all" | "today" | "week" | "month") => {
    if (!onDateRangeChange) return;
    const now = new Date();
    const toIso = (d: Date) => d.toISOString().slice(0, 10);
    if (preset === "all") {
      onDateRangeChange({ from: "", to: "" });
    } else if (preset === "today") {
      const t = toIso(now);
      onDateRangeChange({ from: t, to: t });
    } else if (preset === "week") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      onDateRangeChange({ from: toIso(start), to: toIso(now) });
    } else if (preset === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      onDateRangeChange({ from: toIso(start), to: toIso(now) });
    }
    setDateOpen(false);
  };

  const navItems = ROLE_NAV_ITEMS[profile.role] ?? ROLE_NAV_ITEMS.patient;
  const isDoctorWithAdminAccess =
    profile.role === "doctor" && Boolean(profile.has_admin_access);
  const adminNavItems = isDoctorWithAdminAccess
    ? ROLE_NAV_ITEMS.super_admin
        .filter((item) => item.href !== "/dashboard/admin/profile")
        .map((item) =>
          item.href === "/dashboard/admin"
            ? { ...item, label: "Admin Overview" }
            : item
        )
    : [];
  const roleLabel = isDoctorWithAdminAccess
    ? "Doctor · Owner Admin"
    : ROLE_LABELS[profile.role];

  const handleSignOut = async () => {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.push("/auth");
    router.refresh();
  };

  const initials = profile.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#073B3A] px-4 py-5 text-white">
      <div>
        {/* Brand Header */}
        <div className="mb-7 flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
              <Image
                src="/images/padahealthlogo.png"
                alt="PADA Health"
                width={32}
                height={32}
                className="h-7 w-7 object-contain"
              />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">
                PADA Health
              </span>
              <span className="block text-[10px] uppercase tracking-wider text-emerald-200/80">
                {roleLabel}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-emerald-100 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const baseHref = item.href.split("?")[0];
            const isActive =
              pathname === item.href ||
              (item.label === "Dashboard" && pathname === baseHref);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${isActive
                  ? "bg-white/15 text-white shadow-xs"
                  : "text-emerald-100/75 hover:bg-white/10 hover:text-white"
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.href === "/dashboard/messages" && unreadMessages > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1.5 text-[10px] font-bold text-[#073B3A]">
                    {unreadMessages > 9 ? "9+" : unreadMessages}
                  </span>
                )}
              </Link>
            );
          })}

          {isDoctorWithAdminAccess && (
            <div className="pt-4">
              <p className="mb-1.5 px-3.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200/60">
                Owner · Super Admin
              </p>
              <div className="space-y-1">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const baseHref = item.href.split("?")[0];
                  const isActive = pathname === item.href || pathname === baseHref;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${isActive
                        ? "bg-white/15 text-white shadow-xs"
                        : "text-emerald-100/75 hover:bg-white/10 hover:text-white"
                        }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Logout */}
      <div className="border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F7F8] text-[#0D3B55]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#E3ECEF] bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#D7E4EA] p-2 text-[#0D3B55] hover:bg-[#F4F8FA] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-medium text-[#6B8794]">Welcome back</p>
              <h1 className="text-lg font-bold tracking-tight text-[#0D3B55] sm:text-xl">
                {profile.full_name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Search Box (only shown on pages that support search) */}
            {onSearchChange && (
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7E98A5]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search..."
                  className="w-52 rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] py-2 pr-3 pl-9 text-xs text-[#0D3B55] outline-none transition placeholder:text-[#8CA3AE] focus:border-[#1D9A8E] focus:bg-white md:w-64"
                />
              </div>
            )}

            {/* Date Range Filter Pill */}
            <div className="relative hidden md:block" ref={dateRef}>
              {onDateRangeChange ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDateOpen((prev) => !prev)}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      hasDateFilter
                        ? "border-[#1D9A8E] bg-[#E8F8F4] text-[#0D3B55]"
                        : "border-[#DCE7EC] bg-white text-[#355362] hover:bg-[#F4F8FA]"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5 text-[#1D9A8E]" />
                    <span>{dateFilterLabel}</span>
                    <ChevronDown className="h-3 w-3 text-[#6B8794]" />
                  </button>

                  {dateOpen && (
                    <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-[#DCE7EC] bg-white p-4 shadow-xl">
                      <p className="text-xs font-bold text-[#0D3B55]">
                        Filter by Date Range
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {(
                          [
                            { key: "all", label: "All Dates" },
                            { key: "today", label: "Today" },
                            { key: "week", label: "Last 7 Days" },
                            { key: "month", label: "This Month" },
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => applyDatePreset(p.key)}
                            className="rounded-lg border border-[#DCE7EC] bg-[#F8FBFD] px-2.5 py-1 text-[11px] font-semibold text-[#355362] hover:border-[#1D9A8E] hover:bg-[#E8F8F4]"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <label className="mb-1 block font-semibold text-[#4C6B7A]">
                            From
                          </label>
                          <input
                            type="date"
                            value={dateRange?.from ?? ""}
                            onChange={(e) =>
                              onDateRangeChange({
                                from: e.target.value,
                                to: dateRange?.to ?? "",
                              })
                            }
                            className="w-full rounded-lg border border-[#DCE7EC] px-2 py-1.5 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-[#4C6B7A]">
                            To
                          </label>
                          <input
                            type="date"
                            value={dateRange?.to ?? ""}
                            onChange={(e) =>
                              onDateRangeChange({
                                from: dateRange?.from ?? "",
                                to: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#DCE7EC] px-2 py-1.5 text-xs text-[#0D3B55] outline-none focus:border-[#1D9A8E]"
                          />
                        </div>
                      </div>

                      {hasDateFilter && (
                        <button
                          type="button"
                          onClick={() => applyDatePreset("all")}
                          className="mt-3 w-full rounded-lg border border-[#DCE7EC] py-1.5 text-[11px] font-semibold text-[#4C6B7A] hover:bg-[#F4F8FA]"
                        >
                          Clear Filter
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-2 text-xs font-medium text-[#355362]">
                  <Calendar className="h-3.5 w-3.5 text-[#1D9A8E]" />
                  <span>{dateFilterLabel}</span>
                </div>
              )}
            </div>

            {/* Notification Bell + Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-haspopup="menu"
                className="relative rounded-xl border border-[#DCE7EC] bg-white p-2 text-[#355362] transition hover:bg-[#F4F8FA]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1D9A8E] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-2xl border border-[#DCE7EC] bg-white shadow-xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-[#EDF3F6] px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-[#0D3B55]">
                        Notifications
                      </p>
                      <p className="text-[11px] text-[#6B8794]">
                        {unreadCount} unread
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#1D9A8E] hover:bg-[#E8F8F4]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F2F6F8]">
                    {loadingNotifs && notifications.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B8794]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading notifications...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-[#6B8794]">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNotificationClick(item)}
                          className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition hover:bg-[#F8FBFD] ${
                            !item.is_read ? "bg-[#F0FAF7]" : "bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0D3B55]">
                              {item.title}
                            </span>
                            {!item.is_read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#1D9A8E]" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#4C6B7A]">
                            {item.message}
                          </p>
                          <span className="mt-0.5 text-[10px] text-[#8CA3AE]">
                            {new Date(item.created_at).toLocaleString("en-PH", {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Avatar Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-[#DCE7EC] bg-white py-1 pr-2.5 pl-1 transition hover:bg-[#F4F8FA]"
              >
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#0D3B55] to-[#1D9A8E] text-xs font-bold text-white">
                    {initials || "PH"}
                  </div>
                )}
                <span className="hidden text-xs font-semibold text-[#0D3B55] md:inline">
                  {ROLE_LABELS[profile.role]}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#587482] transition-transform ${userMenuOpen ? "rotate-180" : ""
                    }`}
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-[#DCE7EC] bg-white p-1.5 shadow-lg"
                >
                  <div className="border-b border-[#EDF3F6] px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#0D3B55]">
                      {profile.full_name}
                    </p>
                    <p className="truncate text-[11px] text-[#6B8794]">
                      {profile.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                  >
                    {signingOut ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    <span>{signingOut ? "Logging out..." : "Log out"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <FloatingMessengerWidget
        profile={profile}
        onUnreadCountChange={setUnreadMessages}
      />
    </div>
  );
}
