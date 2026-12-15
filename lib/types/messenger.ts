import type { UserRole } from "./dashboard";

export type ChatConversationType = "patient_support" | "staff_direct";

export interface ChatParticipantSummary {
  id: string;
  full_name: string;
  role: UserRole;
  has_admin_access?: boolean;
  avatar_url: string | null;
  email?: string | null;
  mobile_number?: string | null;
  last_seen_at: string | null;
}

export interface ChatConversationItem {
  id: string;
  type: ChatConversationType;
  patient_id: string | null;
  staff_user_a: string | null;
  staff_user_b: string | null;
  last_message_at: string;
  last_message_preview: string | null;
  last_sender_id: string | null;
  created_at: string;
  unread_count: number;
  last_read_at: string | null;
  /** The primary contact shown in the conversation list/header */
  peer: ChatParticipantSummary;
  /** For staff viewing a patient_support thread: count of patient's bookings */
  bookings_count?: number;
}

export interface ChatMessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
  signed_attachment_url?: string | null;
  created_at: string;
  sender?: {
    id: string;
    full_name: string;
    role: UserRole;
    has_admin_access?: boolean;
    avatar_url: string | null;
  } | null;
}

export interface ChatReadReceipt {
  user_id: string;
  full_name: string;
  role: UserRole;
  has_admin_access?: boolean;
  avatar_url: string | null;
  last_read_at: string;
}

export interface ChatBookingSummary {
  id: string;
  appointment_number: string;
  consultation_type: string;
  consultation_method: "chat" | "video";
  scheduled_at: string;
  status: string;
  payment_status: string;
  total_amount: number;
  chief_complaint: string | null;
}
