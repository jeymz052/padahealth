import { NextRequest, NextResponse } from "next/server";
import {
  canUserAccessConversation,
  getMessengerAuthContext,
} from "@/lib/messenger/server";

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15MB

export async function POST(request: NextRequest) {
  const { ctx, adminClient } = await getMessengerAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const conversationId = formData.get("conversationId");

  if (!(file instanceof File) || typeof conversationId !== "string" || !conversationId) {
    return NextResponse.json(
      { error: "file and conversationId are required." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds 15MB limit." },
      { status: 400 }
    );
  }

  const { data: conv } = await adminClient
    .from("chat_conversations")
    .select("id, type, patient_id, staff_user_a, staff_user_b")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv || !canUserAccessConversation(ctx, conv)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${conversationId}/${crypto.randomUUID()}-${safeName}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await adminClient.storage
    .from("chat-attachments")
    .upload(storagePath, arrayBuffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: signed } = await adminClient.storage
    .from("chat-attachments")
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json({
    attachment_url: storagePath,
    attachment_name: file.name,
    attachment_type: file.type || "application/octet-stream",
    attachment_size: file.size,
    signed_attachment_url: signed?.signedUrl ?? null,
  });
}
