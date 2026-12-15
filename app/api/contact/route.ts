import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { sendResendEmail } from "@/lib/notifications/resend";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      email?: string;
      phone?: string;
      message?: string;
    };

    const name = body.name?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const phone = body.phone?.trim() ?? "";
    const message = body.message?.trim() ?? "";

    if (!name || !email || !phone || !message) {
      return NextResponse.json(
        { error: "Name, email, phone number, and message are required." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Store in patient_inquiries so staff also see it in the Secretary portal
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      await adminClient.from("patient_inquiries").insert({
        sender_name: name,
        sender_email: email,
        sender_phone: phone,
        subject: "Website Contact Us Inquiry",
        message,
        status: "open",
      });
    }

    const html = `
      <div style="font-family: Arial, sans-serif; color: #0d1e24; line-height: 1.6; max-width: 600px;">
        <h2 style="color: #073B3A; margin-bottom: 12px;">New Contact Us Message — PADA Health</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef; font-weight: bold; width: 130px;">Name</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef;">${escapeHtml(name)}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef; font-weight: bold;">Email</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef;">${escapeHtml(email)}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef; font-weight: bold;">Phone Number</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2ecef;">${escapeHtml(phone)}</td>
          </tr>
        </table>
        <div style="background: #f4f9fb; border: 1px solid #dce7ec; border-radius: 8px; padding: 14px;">
          <p style="margin: 0 0 6px; font-weight: bold; color: #0d3b55;">Message:</p>
          <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(message)}</p>
        </div>
      </div>
    `;

    const emailResult = await sendResendEmail({
      to: "support@padahealth.ph",
      subject: `[PADA Health Contact] Inquiry from ${name}`,
      html,
      replyTo: email,
    });

    if (emailResult.status === "failed") {
      return NextResponse.json(
        { error: emailResult.error || "Failed to send your message." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      emailStatus: emailResult.status,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to send your message right now. Please try again." },
      { status: 500 }
    );
  }
}
