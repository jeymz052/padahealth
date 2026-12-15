import { NextRequest, NextResponse } from "next/server";
import { getMessengerAuthContext } from "@/lib/messenger/server";
import type {
  ChatConversationItem,
  ChatParticipantSummary,
} from "@/lib/types/messenger";
import { hasSuperAdminAccess, type UserRole } from "@/lib/types/dashboard";

export async function GET(request: NextRequest) {
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.role === "doctor" && !ctx.isStaff) {
    return NextResponse.json({
      conversations: [],
      contacts: [],
      totalUnread: 0,
      staffMemberIds: [],
    });
  }

  const includeContacts =
    request.nextUrl.searchParams.get("includeContacts") === "1";

  // Fetch conversations visible to this user
  let convQuery = adminClient
    .from("chat_conversations")
    .select(
      "id, type, patient_id, staff_user_a, staff_user_b, last_message_at, last_message_preview, last_sender_id, created_at"
    )
    .order("last_message_at", { ascending: false });

  if (!ctx.isStaff) {
    // Patient: only their own patient_support thread
    convQuery = convQuery
      .eq("type", "patient_support")
      .eq("patient_id", ctx.userId);
  }

  const { data: rawConvs, error: convError } = await convQuery;
  if (convError) {
    return NextResponse.json({ error: convError.message }, { status: 500 });
  }

  // Filter staff_direct threads to only those involving ctx.userId
  const visibleConvs = (rawConvs ?? []).filter((c) => {
    if (c.type === "patient_support") {
      return ctx.isStaff || c.patient_id === ctx.userId;
    }
    if (c.type === "staff_direct") {
      return (
        ctx.isStaff &&
        (c.staff_user_a === ctx.userId || c.staff_user_b === ctx.userId)
      );
    }
    return false;
  });

  // Collect peer user IDs
  const peerIds = new Set<string>();
  const patientIds = new Set<string>();
  for (const c of visibleConvs) {
    if (c.type === "patient_support" && c.patient_id) {
      patientIds.add(c.patient_id);
      if (ctx.isStaff) peerIds.add(c.patient_id);
    } else if (c.type === "staff_direct") {
      const otherId =
        c.staff_user_a === ctx.userId ? c.staff_user_b : c.staff_user_a;
      if (otherId) peerIds.add(otherId);
    }
  }

  // Fetch staff profiles (for patient view & staff contacts)
  const { data: staffRows } = await adminClient
    .from("profiles")
    .select(
      "id, full_name, role, has_admin_access, avatar_url, email, mobile_number, last_seen_at"
    )
    .or("role.in.(secretary,super_admin),has_admin_access.eq.true")
    .eq("is_active", true);

  const staffMemberIds = (staffRows ?? []).map((s) => s.id as string);

  // Fetch peer profiles for conversations
  const peerMap = new Map<string, ChatParticipantSummary>();
  for (const s of staffRows ?? []) {
    peerMap.set(s.id, {
      id: s.id,
      full_name: s.full_name,
      role: s.role as UserRole,
      has_admin_access: Boolean(s.has_admin_access),
      avatar_url: s.avatar_url ?? null,
      email: s.email ?? null,
      mobile_number: s.mobile_number ?? null,
      last_seen_at: s.last_seen_at ?? null,
    });
  }

  const missingPeerIds = Array.from(peerIds).filter((id) => !peerMap.has(id));
  if (missingPeerIds.length > 0) {
    const { data: peerProfiles } = await adminClient
      .from("profiles")
      .select(
        "id, full_name, role, has_admin_access, avatar_url, email, mobile_number, last_seen_at"
      )
      .in("id", missingPeerIds);

    for (const p of peerProfiles ?? []) {
      peerMap.set(p.id, {
        id: p.id,
        full_name: p.full_name,
        role: p.role as UserRole,
        has_admin_access: Boolean(p.has_admin_access),
        avatar_url: p.avatar_url ?? null,
        email: p.email ?? null,
        mobile_number: p.mobile_number ?? null,
        last_seen_at: p.last_seen_at ?? null,
      });
    }
  }

  // Fetch read receipts & unread counts for visible conversations
  const convIds = visibleConvs.map((c) => c.id);
  const receiptMap = new Map<string, string>();
  const unreadMap = new Map<string, number>();

  if (convIds.length > 0) {
    const { data: receipts } = await adminClient
      .from("chat_read_receipts")
      .select("conversation_id, last_read_at")
      .eq("user_id", ctx.userId)
      .in("conversation_id", convIds);

    for (const r of receipts ?? []) {
      receiptMap.set(r.conversation_id, r.last_read_at);
    }

    // Fetch recent messages for unread calculation (since last_read_at)
    const { data: recentMsgs } = await adminClient
      .from("chat_messages")
      .select("conversation_id, sender_id, created_at")
      .in("conversation_id", convIds)
      .neq("sender_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(500);

    for (const m of recentMsgs ?? []) {
      const lastRead = receiptMap.get(m.conversation_id);
      if (!lastRead || new Date(m.created_at) > new Date(lastRead)) {
        unreadMap.set(
          m.conversation_id,
          (unreadMap.get(m.conversation_id) ?? 0) + 1
        );
      }
    }
  }

  // Fetch booking counts per patient for staff
  const bookingCountMap = new Map<string, number>();
  if (ctx.isStaff && patientIds.size > 0) {
    const { data: appts } = await adminClient
      .from("appointments")
      .select("patient_id")
      .in("patient_id", Array.from(patientIds));

    for (const a of appts ?? []) {
      bookingCountMap.set(
        a.patient_id,
        (bookingCountMap.get(a.patient_id) ?? 0) + 1
      );
    }
  }

  // Latest secretary/staff last_seen_at for patient view
  const latestStaffLastSeen =
    (staffRows ?? [])
      .map((s) => s.last_seen_at as string | null)
      .filter((v): v is string => Boolean(v))
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null;

  const conversations: ChatConversationItem[] = visibleConvs.map((c) => {
    let peer: ChatParticipantSummary;
    if (c.type === "patient_support") {
      if (ctx.isStaff) {
        peer = peerMap.get(c.patient_id!) ?? {
          id: c.patient_id!,
          full_name: "Patient",
          role: "patient",
          avatar_url: null,
          last_seen_at: null,
        };
      } else {
        peer = {
          id: "clinic-secretary-staff",
          full_name: "Clinic Secretary Staff",
          role: "secretary",
          avatar_url: null,
          last_seen_at: latestStaffLastSeen,
        };
      }
    } else {
      const otherId =
        c.staff_user_a === ctx.userId ? c.staff_user_b! : c.staff_user_a!;
      peer = peerMap.get(otherId) ?? {
        id: otherId,
        full_name: "Clinic Staff",
        role: "secretary",
        avatar_url: null,
        last_seen_at: null,
      };
    }

    return {
      id: c.id,
      type: c.type as ChatConversationItem["type"],
      patient_id: c.patient_id,
      staff_user_a: c.staff_user_a,
      staff_user_b: c.staff_user_b,
      last_message_at: c.last_message_at,
      last_message_preview: c.last_message_preview,
      last_sender_id: c.last_sender_id,
      created_at: c.created_at,
      unread_count: unreadMap.get(c.id) ?? 0,
      last_read_at: receiptMap.get(c.id) ?? null,
      peer,
      bookings_count:
        c.type === "patient_support" && c.patient_id
          ? bookingCountMap.get(c.patient_id) ?? 0
          : undefined,
    };
  });

  // Contacts list for staff (+ New Chat modal)
  let contacts: ChatParticipantSummary[] = [];
  if (includeContacts && ctx.isStaff) {
    const { data: allContacts } = await adminClient
      .from("profiles")
      .select(
        "id, full_name, role, has_admin_access, avatar_url, email, mobile_number, last_seen_at"
      )
      .neq("id", ctx.userId)
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    contacts = (allContacts ?? [])
      .filter(
        (p) =>
          p.role === "patient" ||
          p.role === "secretary" ||
          hasSuperAdminAccess({
            role: p.role as UserRole,
            has_admin_access: Boolean(p.has_admin_access),
          })
      )
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        role: p.role as UserRole,
        has_admin_access: Boolean(p.has_admin_access),
        avatar_url: p.avatar_url ?? null,
        email: p.email ?? null,
        mobile_number: p.mobile_number ?? null,
        last_seen_at: p.last_seen_at ?? null,
      }));
  }

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

  return NextResponse.json({
    conversations,
    contacts,
    totalUnread,
    staffMemberIds,
  });
}

export async function POST(request: NextRequest) {
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.role === "doctor" && !ctx.isStaff) {
    return NextResponse.json(
      { error: "Messaging is not enabled for this role." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const targetUserId =
    typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";

  // Patient opening or creating their own clinic support thread
  if (!ctx.isStaff) {
    const { data: existing } = await adminClient
      .from("chat_conversations")
      .select("id")
      .eq("type", "patient_support")
      .eq("patient_id", ctx.userId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ conversationId: existing.id });
    }

    const { data: created, error } = await adminClient
      .from("chat_conversations")
      .insert({
        type: "patient_support",
        patient_id: ctx.userId,
        last_message_preview: "Started a conversation with Clinic Staff",
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ conversationId: created.id }, { status: 201 });
  }

  // Staff opening or creating a thread with a patient or another staff member
  if (!targetUserId || targetUserId === ctx.userId) {
    return NextResponse.json(
      { error: "Valid targetUserId is required." },
      { status: 400 }
    );
  }

  const { data: targetProfile } = await adminClient
    .from("profiles")
    .select("id, role, has_admin_access")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!targetProfile) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const targetIsStaff =
    targetProfile.role === "secretary" ||
    hasSuperAdminAccess({
      role: targetProfile.role as UserRole,
      has_admin_access: Boolean(targetProfile.has_admin_access),
    });

  if (!targetIsStaff) {
    // Patient support thread
    const { data: existing } = await adminClient
      .from("chat_conversations")
      .select("id")
      .eq("type", "patient_support")
      .eq("patient_id", targetUserId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ conversationId: existing.id });
    }

    const { data: created, error } = await adminClient
      .from("chat_conversations")
      .insert({
        type: "patient_support",
        patient_id: targetUserId,
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ conversationId: created.id }, { status: 201 });
  }

  // Staff-to-staff direct thread
  const [userA, userB] =
    ctx.userId < targetUserId
      ? [ctx.userId, targetUserId]
      : [targetUserId, ctx.userId];

  const { data: existing } = await adminClient
    .from("chat_conversations")
    .select("id")
    .eq("type", "staff_direct")
    .eq("staff_user_a", userA)
    .eq("staff_user_b", userB)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ conversationId: existing.id });
  }

  const { data: created, error } = await adminClient
    .from("chat_conversations")
    .insert({
      type: "staff_direct",
      staff_user_a: userA,
      staff_user_b: userB,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ conversationId: created.id }, { status: 201 });
}
