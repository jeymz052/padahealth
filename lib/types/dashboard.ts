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
