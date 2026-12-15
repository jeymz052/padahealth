import { NextRequest, NextResponse } from "next/server";
import {
  canUserAccessConversation,
  getMessengerAuthContext,
} from "@/lib/messenger/server";
import type {
  ChatBookingSummary,
  ChatMessageItem,
  ChatReadReceipt,
} from "@/lib/types/messenger";
import type { UserRole } from "@/lib/types/dashboard";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: conversationId } = await context.params;
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: conv } = await adminClient
    .from("chat_conversations")
    .select("id, type, patient_id, staff_user_a, staff_user_b")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv || !canUserAccessConversation(ctx, conv)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: rawMessages, error: msgError } = await adminClient
    .from("chat_messages")
    .select(
      "id, conversation_id, sender_id, body, attachment_url, attachment_name, attachment_type, attachment_size, created_at"
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(200);

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 500 });
  }

  const senderIds = Array.from(
    new Set((rawMessages ?? []).map((m) => m.sender_id as string))
  );
  const senderMap = new Map<
    string,
    {
      id: string;
      full_name: string;
      role: UserRole;
      has_admin_access?: boolean;
      avatar_url: string | null;
    }
  >();

  if (senderIds.length > 0) {
    const { data: senders } = await adminClient
      .from("profiles")
      .select("id, full_name, role, has_admin_access, avatar_url")
      .in("id", senderIds);

    for (const s of senders ?? []) {
      senderMap.set(s.id, {
        id: s.id,
        full_name: s.full_name,
        role: s.role as UserRole,
        has_admin_access: Boolean(s.has_admin_access),
        avatar_url: s.avatar_url ?? null,
      });
    }
  }

  // Generate signed URLs for attachments
  const attachmentPaths = (rawMessages ?? [])
    .map((m) => m.attachment_url)
    .filter((u): u is string => Boolean(u && !u.startsWith("http")));

  const signedUrlMap = new Map<string, string>();
  if (attachmentPaths.length > 0) {
    const { data: signedList } = await adminClient.storage
      .from("chat-attachments")
      .createSignedUrls(attachmentPaths, 3600);
    for (const item of signedList ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

  const messages: ChatMessageItem[] = (rawMessages ?? []).map((m) => ({
    id: m.id,
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    body: m.body,
    attachment_url: m.attachment_url,
    attachment_name: m.attachment_name,
    attachment_type: m.attachment_type,
    attachment_size: m.attachment_size,
    signed_attachment_url: m.attachment_url
      ? m.attachment_url.startsWith("http")
        ? m.attachment_url
        : signedUrlMap.get(m.attachment_url) ?? null
      : null,
    created_at: m.created_at,
    sender: senderMap.get(m.sender_id) ?? null,
  }));

  // Mark as read for current user
  await adminClient.from("chat_read_receipts").upsert(
    {
      conversation_id: conversationId,
      user_id: ctx.userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,user_id" }
  );

  // Fetch other participants' read receipts (for "Seen" avatars)
  const { data: rawReceipts } = await adminClient
    .from("chat_read_receipts")
    .select("user_id, last_read_at")
    .eq("conversation_id", conversationId)
    .neq("user_id", ctx.userId);

  const readerIds = (rawReceipts ?? []).map((r) => r.user_id as string);
  const readerProfileMap = new Map<
    string,
    {
      full_name: string;
      role: UserRole;
      has_admin_access?: boolean;
      avatar_url: string | null;
    }
  >();

  if (readerIds.length > 0) {
    const { data: readerProfiles } = await adminClient
      .from("profiles")
      .select("id, full_name, role, has_admin_access, avatar_url")
      .in("id", readerIds);

    for (const p of readerProfiles ?? []) {
      readerProfileMap.set(p.id, {
        full_name: p.full_name,
        role: p.role as UserRole,
        has_admin_access: Boolean(p.has_admin_access),
        avatar_url: p.avatar_url ?? null,
      });
    }
  }

  const readReceipts: ChatReadReceipt[] = (rawReceipts ?? []).map((r) => {
    const prof = readerProfileMap.get(r.user_id);
    return {
      user_id: r.user_id,
      full_name: prof?.full_name || "User",
      role: prof?.role || "patient",
      has_admin_access: prof?.has_admin_access,
      avatar_url: prof?.avatar_url ?? null,
      last_read_at: r.last_read_at,
    };
  });

  // Optionally include patient's bookings for staff
  let bookings: ChatBookingSummary[] = [];
  const includeBookings =
    request.nextUrl.searchParams.get("includeBookings") === "1";
  if (
    includeBookings &&
    ctx.isStaff &&
    conv.type === "patient_support" &&
    conv.patient_id
  ) {
    const { data: apptRows } = await adminClient
      .from("appointments")
      .select(
        "id, appointment_number, consultation_type, consultation_method, scheduled_at, status, payment_status, total_amount, chief_complaint"
      )
      .eq("patient_id", conv.patient_id)
      .order("scheduled_at", { ascending: false })
      .limit(20);

    bookings = (apptRows ?? []) as ChatBookingSummary[];
  }

  return NextResponse.json({ messages, bookings, readReceipts });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: conversationId } = await context.params;
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: conv } = await adminClient
    .from("chat_conversations")
    .select("id, type, patient_id, staff_user_a, staff_user_b")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv || !canUserAccessConversation(ctx, conv)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const payload = await request.json().catch(() => ({}));
  const body =
    typeof payload.body === "string" && payload.body.trim().length > 0
      ? payload.body.trim()
      : null;
  const attachmentUrl =
    typeof payload.attachment_url === "string" &&
    payload.attachment_url.trim().length > 0
      ? payload.attachment_url.trim()
      : null;
  const attachmentName =
    typeof payload.attachment_name === "string"
      ? payload.attachment_name.trim()
      : null;
  const attachmentType =
    typeof payload.attachment_type === "string"
      ? payload.attachment_type.trim()
      : null;
  const attachmentSize =
    typeof payload.attachment_size === "number"
      ? payload.attachment_size
      : null;

  if (!body && !attachmentUrl) {
    return NextResponse.json(
      { error: "Message text or attachment is required." },
      { status: 400 }
    );
  }

  const { data: inserted, error } = await adminClient
    .from("chat_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: ctx.userId,
      body,
      attachment_url: attachmentUrl,
      attachment_name: attachmentName,
      attachment_type: attachmentType,
      attachment_size: attachmentSize,
    })
    .select(
      "id, conversation_id, sender_id, body, attachment_url, attachment_name, attachment_type, attachment_size, created_at"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let signedAttachmentUrl: string | null = null;
  if (inserted.attachment_url) {
    if (inserted.attachment_url.startsWith("http")) {
      signedAttachmentUrl = inserted.attachment_url;
    } else {
      const { data: signed } = await adminClient.storage
        .from("chat-attachments")
        .createSignedUrl(inserted.attachment_url, 3600);
      signedAttachmentUrl = signed?.signedUrl ?? null;
    }
  }

  const message: ChatMessageItem = {
    ...inserted,
    signed_attachment_url: signedAttachmentUrl,
    sender: {
      id: ctx.userId,
      full_name: ctx.fullName,
      role: ctx.role,
      has_admin_access: ctx.hasAdminAccess,
      avatar_url: ctx.avatarUrl,
    },
  };

  return NextResponse.json({ message }, { status: 201 });
}
