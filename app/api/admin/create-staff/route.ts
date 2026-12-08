import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { requireUserProfile } from "@/lib/auth/getCurrentProfile";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";

export async function POST(request: Request) {
  try {
    const { profile } = await requireUserProfile();
    if (!hasSuperAdminAccess(profile)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
      role?: "doctor" | "secretary" | "super_admin";
      mobileNumber?: string;
      specialty?: string;
      prcLicenseNumber?: string;
    };

    const fullName = body.fullName?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const role = body.role ?? "doctor";

    if (!fullName || !email || password.length < 8) {
      return NextResponse.json(
        { error: "Full name, valid email, and password (8+ chars) are required." },
        { status: 400 }
      );
    }

    if (!["doctor", "secretary", "super_admin"].includes(role)) {
      return NextResponse.json({ error: "Invalid staff role." }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Server missing Supabase service role configuration." },
        { status: 500 }
      );
    }

    const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey);

    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          role,
          full_name: fullName,
        },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? "Failed to create auth user." },
        { status: 400 }
      );
    }

    const userId = created.user.id;

    await adminClient.from("profiles").upsert(
      {
        id: userId,
        role,
        full_name: fullName,
        email,
        mobile_number: body.mobileNumber?.trim() || null,
        is_active: true,
      },
      { onConflict: "id" }
    );

    if (role === "doctor") {
      await adminClient.from("doctor_profiles").upsert(
        {
          user_id: userId,
          specialty: body.specialty || "general_physician",
          prc_license_number: body.prcLicenseNumber?.trim() || null,
          is_available: true,
          is_accepting_patients: true,
          supports_chat: true,
          supports_video: true,
        },
        { onConflict: "user_id" }
      );
    }

    return NextResponse.json({ id: userId, email, role });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}
