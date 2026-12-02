import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const certificateNumber = String(body?.certificateNumber ?? "")
      .trim()
      .toUpperCase();
    const lastName = String(body?.lastName ?? "").trim().toLowerCase();

    if (!certificateNumber || !lastName) {
      return NextResponse.json(
        {
          valid: false,
          message:
            "Please enter both the certificate number and the patient's last name.",
        },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      return NextResponse.json(
        {
          valid: false,
          message: "Verification service is not configured yet.",
        },
        { status: 500 }
      );
    }

    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabase
      .from("medical_certificates")
      .select(
        `
        certificate_number,
        issued_at,
        valid_from,
        valid_until,
        patient:profiles!medical_certificates_patient_id_fkey(full_name),
        doctor:doctor_profiles!medical_certificates_doctor_id_fkey(
          specialty,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        )
      `
      )
      .eq("certificate_number", certificateNumber)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({
        valid: false,
        message: `No verified medical certificate found for "${certificateNumber}".`,
      });
    }

    const patientObj = data.patient as unknown as {
      full_name?: string;
    } | null;
    const patientFullName = (patientObj?.full_name ?? "").trim().toLowerCase();

    if (!patientFullName || !patientFullName.includes(lastName)) {
      return NextResponse.json({
        valid: false,
        message: `No verified medical certificate matching "${certificateNumber}" and last name "${body?.lastName}".`,
      });
    }

    const doctorObj = data.doctor as unknown as {
      specialty?: string;
      profile?: { full_name?: string };
    } | null;

    return NextResponse.json({
      valid: true,
      certificateNumber: data.certificate_number,
      issuedAt: data.issued_at,
      validFrom: data.valid_from,
      validUntil: data.valid_until,
      doctorName: doctorObj?.profile?.full_name ?? "PADA Health Physician",
      specialty:
        doctorObj?.specialty?.replace(/_/g, " ") ?? "General Practitioner",
    });
  } catch {
    return NextResponse.json(
      { valid: false, message: "Unable to verify certificate right now." },
      { status: 500 }
    );
  }
}
