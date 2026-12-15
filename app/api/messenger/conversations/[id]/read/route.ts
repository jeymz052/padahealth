import { NextRequest, NextResponse } from "next/server";
import {
  canUserAccessConversation,
  getMessengerAuthContext,
} from "@/lib/messenger/server";

export async function POST(
  _request: NextRequest,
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

  const { error } = await adminClient.from("chat_read_receipts").upsert(
    {
      conversation_id: conversationId,
      user_id: ctx.userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,user_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
