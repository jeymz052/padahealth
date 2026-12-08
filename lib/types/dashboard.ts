export type UserRole = "patient" | "doctor" | "secretary" | "super_admin";

export interface DashboardProfile {
  id: string;
  role: UserRole;
  has_admin_access?: boolean;
  full_name: string;
  email: string;
  mobile_number: string | null;
  avatar_url: string | null;
}

export function hasSuperAdminAccess(
  profile: Pick<DashboardProfile, "role" | "has_admin_access">
): boolean {
  return profile.role === "super_admin" || Boolean(profile.has_admin_access);
}

const KNOWN_CONSULTATION_LABELS: Record<string, string> = {
  general_physician: "General Physician",
  internal_medicine: "Internal Medicine",
  pediatrics: "Pediatrics",
  ob_gyn: "OB-GYN",
};

export function formatConsultationTypeLabel(code: string): string {
  if (KNOWN_CONSULTATION_LABELS[code]) return KNOWN_CONSULTATION_LABELS[code];
  return code
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface AppointmentRow {
  id: string;
  appointment_number: string;
  patient_id: string;
  doctor_id: string | null;
  is_next_available_doctor: boolean;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  status: string;
  chief_complaint: string;
  total_amount: number;
  payment_status: string;
  payment_method_name?: string | null;
  payment_reference_number?: string | null;
  payment_proof_url?: string | null;
  requested_reschedule_at?: string | null;
  reschedule_reason?: string | null;
  reschedule_status?: "pending" | "approved" | "rejected" | null;
  consultation_link?: string | null;
  medical_certificate_requested: boolean;
  patient?: { full_name: string | null; email: string | null } | null;
  doctor?: {
    user_id: string;
    specialty: string;
    fb_link?: string | null;
    profile?: { full_name: string | null } | null;
  } | null;
}

export interface AdminDashboardStats {
  total_consultations_today: number;
  pending_appointments: number;
  confirmed_appointments: number;
  ongoing_consultations: number;
  completed_consultations: number;
  cancelled_appointments: number;
  total_revenue_today: number;
  total_revenue_this_month: number;
}

export interface DoctorPerformanceRow {
  doctor_id: string;
  doctor_name: string;
  specialty: string;
  total_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  no_show_appointments: number;
  total_revenue_generated: number;
}

export interface DoctorOption {
  user_id: string;
  specialty: string;
  supports_chat: boolean;
  supports_video: boolean;
  is_available: boolean;
  is_accepting_patients: boolean;
  bio: string | null;
  profile: {
    full_name: string;
  } | null;
}

export interface ConsultationTypeOption {
  code: string;
  name: string;
  tier: "gp" | "specialist";
  category?: string;
  base_fee: number;
  description: string | null;
}

export interface PaymentMethodOption {
  id: string;
  name: string;
  account_name: string | null;
  account_number: string | null;
  instructions: string | null;
  qr_code_url: string | null;
  is_active: boolean;
  sort_order: number;
}
