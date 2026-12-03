export type UserRole = "patient" | "doctor" | "secretary" | "super_admin";

export interface DashboardProfile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  mobile_number: string | null;
  avatar_url: string | null;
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
  medical_certificate_requested: boolean;
  patient?: { full_name: string | null; email: string | null } | null;
  doctor?: {
    user_id: string;
    specialty: string;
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
