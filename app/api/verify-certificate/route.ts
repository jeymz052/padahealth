import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

interface LegacyCertificateRow {
  certificate_number: string;
  patient_last_name: string;
  issue_date: string | null;
  issuing_physician: string | null;
  status: string | null;
  created_at: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawCertNumber = String(body?.certificateNumber ?? "").trim();
    const certificateNumber = rawCertNumber.toUpperCase();
    const rawLastName = String(body?.lastName ?? "").trim();
    const lastName = rawLastName.toLowerCase();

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

    // 1. Check old/legacy Supabase project (`certificates` table) if configured
    const legacyUrl =
      process.env.LEGACY_CERTIFICATES_SUPABASE_URL ||
      "https://zrsspotanceosfuqvowt.supabase.co";
    const legacyKey = process.env.LEGACY_CERTIFICATES_SUPABASE_KEY;

    if (legacyUrl && legacyKey) {
      const legacyClient = createClient(legacyUrl, legacyKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: legacyCert } = await legacyClient
        .from("certificates")
        .select(
          "certificate_number, patient_last_name, issue_date, issuing_physician, status, created_at"
        )
        .ilike("certificate_number", rawCertNumber)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<LegacyCertificateRow>();

      if (legacyCert) {
        const storedLastName = (legacyCert.patient_last_name ?? "")
          .trim()
          .toLowerCase();
        const isValidStatus =
          (legacyCert.status ?? "valid").trim().toLowerCase() === "valid";

        if (!isValidStatus || !storedLastName || storedLastName !== lastName) {
          return NextResponse.json({
            valid: false,
            message: `No verified medical certificate matching "${certificateNumber}" and last name "${rawLastName}".`,
          });
        }

        return NextResponse.json({
          valid: true,
          certificateNumber: legacyCert.certificate_number,
          issuedAt: legacyCert.issue_date ?? legacyCert.created_at,
          consultationDate: legacyCert.issue_date ?? legacyCert.created_at,
          doctorName: legacyCert.issuing_physician || "PADA Health Physician",
          specialty: "General Practitioner",
        });
      }
    }

    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 2. Check `certificates` table in the current Supabase project (if imported)
    const { data: localLegacyCert } = await supabase
      .from("certificates")
      .select(
        "certificate_number, patient_last_name, issue_date, issuing_physician, status, created_at"
      )
      .ilike("certificate_number", rawCertNumber)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<LegacyCertificateRow>();

    if (localLegacyCert) {
      const storedLastName = (localLegacyCert.patient_last_name ?? "")
        .trim()
        .toLowerCase();
      const isValidStatus =
        (localLegacyCert.status ?? "valid").trim().toLowerCase() === "valid";

      if (!isValidStatus || !storedLastName || storedLastName !== lastName) {
        return NextResponse.json({
          valid: false,
          message: `No verified medical certificate matching "${certificateNumber}" and last name "${rawLastName}".`,
        });
      }

      return NextResponse.json({
        valid: true,
        certificateNumber: localLegacyCert.certificate_number,
        issuedAt: localLegacyCert.issue_date ?? localLegacyCert.created_at,
        consultationDate: localLegacyCert.issue_date ?? localLegacyCert.created_at,
        doctorName: localLegacyCert.issuing_physician || "PADA Health Physician",
        specialty: "General Practitioner",
      });
    }

    // 3. Fallback to `medical_certificates` issued in the current platform
    const { data, error } = await supabase
      .from("medical_certificates")
      .select(
        `
        certificate_number,
        issued_at,
        valid_from,
        valid_until,
        appointment:appointments!medical_certificates_appointment_id_fkey(scheduled_at),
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
        message: `No verified medical certificate matching "${certificateNumber}" and last name "${rawLastName}".`,
      });
    }

    const doctorObj = data.doctor as unknown as {
      specialty?: string;
      profile?: { full_name?: string };
    } | null;
    const apptObj = data.appointment as unknown as {
      scheduled_at?: string;
    } | null;

    return NextResponse.json({
      valid: true,
      certificateNumber: data.certificate_number,
      issuedAt: data.issued_at,
      consultationDate: apptObj?.scheduled_at ?? data.issued_at,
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
