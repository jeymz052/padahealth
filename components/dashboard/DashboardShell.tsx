"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { DashboardProfile, UserRole } from "@/lib/types/dashboard";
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
  Loader2,
  ChevronDown,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  patient: [
    { label: "Dashboard", href: "/dashboard/patient", icon: LayoutDashboard },
    { label: "Book Consultation", href: "/dashboard/patient?tab=book", icon: CalendarPlus },
    { label: "Appointments", href: "/dashboard/patient?tab=appointments", icon: CalendarDays },
    { label: "Medical Records", href: "/dashboard/patient?tab=records", icon: FileText },
    { label: "Prescriptions", href: "/dashboard/patient?tab=prescriptions", icon: Pill },
    { label: "Med Certificates", href: "/dashboard/patient?tab=certificates", icon: FileBadge2 },
    { label: "Profile Settings", href: "/dashboard/patient?tab=profile", icon: Settings },
  ],
  doctor: [
    { label: "Dashboard", href: "/dashboard/doctor", icon: LayoutDashboard },
    { label: "Appointments", href: "/dashboard/doctor?tab=appointments", icon: CalendarDays },
    { label: "My Patients", href: "/dashboard/doctor?tab=patients", icon: Users },
    { label: "Consultations", href: "/dashboard/doctor?tab=consultations", icon: Stethoscope },
    { label: "Prescriptions", href: "/dashboard/doctor?tab=prescriptions", icon: Pill },
    { label: "Med Certificates", href: "/dashboard/doctor?tab=certificates", icon: FileBadge2 },
    { label: "Schedule", href: "/dashboard/doctor?tab=schedule", icon: Settings },
  ],
  secretary: [
    { label: "Dashboard", href: "/dashboard/secretary", icon: LayoutDashboard },
    { label: "All Bookings", href: "/dashboard/secretary?tab=bookings", icon: CalendarDays },
    { label: "Inquiries", href: "/dashboard/secretary?tab=inquiries", icon: MessageSquare },
    { label: "Doctor Schedules", href: "/dashboard/secretary?tab=schedules", icon: Stethoscope },
    { label: "Documents", href: "/dashboard/secretary?tab=documents", icon: FileText },
    { label: "Daily Stats", href: "/dashboard/secretary?tab=stats", icon: BarChart3 },
  ],
  super_admin: [
    { label: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
    { label: "Appointments", href: "/dashboard/admin?tab=appointments", icon: CalendarDays },
    { label: "Doctors & Staff", href: "/dashboard/admin?tab=staff", icon: Users },
    { label: "Revenue Reports", href: "/dashboard/admin?tab=reports", icon: BarChart3 },
    { label: "Activity Logs", href: "/dashboard/admin?tab=activity", icon: Activity },
    { label: "Pricing & Settings", href: "/dashboard/admin?tab=settings", icon: Settings },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  patient: "Patient",
  doctor: "Doctor",
  secretary: "Secretary",
  super_admin: "Super Admin",
};

interface DashboardShellProps {
  profile: DashboardProfile;
  unreadNotifications?: number;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  children: React.ReactNode;
}

export default function DashboardShell({
  profile,
  unreadNotifications = 0,
  searchQuery = "",
  onSearchChange,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navItems = ROLE_NAV_ITEMS[profile.role] ?? ROLE_NAV_ITEMS.patient;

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
                {ROLE_LABELS[profile.role]}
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
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white/15 text-white shadow-xs"
                    : "text-emerald-100/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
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
            {/* Search Box */}
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7E98A5]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search appointments..."
                className="w-52 rounded-xl border border-[#DCE7EC] bg-[#F8FBFD] py-2 pr-3 pl-9 text-xs text-[#0D3B55] outline-none transition placeholder:text-[#8CA3AE] focus:border-[#1D9A8E] focus:bg-white md:w-64"
              />
            </div>

            {/* 24/7 Period Pill */}
            <div className="hidden items-center gap-1.5 rounded-xl border border-[#DCE7EC] bg-white px-3 py-2 text-xs font-medium text-[#355362] md:flex">
              <Calendar className="h-3.5 w-3.5 text-[#1D9A8E]" />
              <span>Today · 24/7</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="relative rounded-xl border border-[#DCE7EC] bg-white p-2 text-[#355362] transition hover:bg-[#F4F8FA]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1D9A8E] px-1 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {/* User Avatar Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-[#DCE7EC] bg-white py-1 pr-2.5 pl-1 transition hover:bg-[#F4F8FA]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#0D3B55] to-[#1D9A8E] text-xs font-bold text-white">
                  {initials || "PH"}
                </div>
                <span className="hidden text-xs font-semibold text-[#0D3B55] md:inline">
                  {ROLE_LABELS[profile.role]}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#587482] transition-transform ${
                    userMenuOpen ? "rotate-180" : ""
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
    </div>
  );
}
