export interface ChatbotHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface ChatbotReply {
  text: string;
  showBookLink?: boolean;
  showMetaLink?: boolean;
  quickReplies?: string[];
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://padahealth.ph"
).replace(/\/+$/, "");

export const META_MESSENGER_URL =
  process.env.NEXT_PUBLIC_META_MESSENGER_URL || "https://m.me/61594163729655";

export const META_PAGE_URL =
  process.env.NEXT_PUBLIC_META_PAGE_URL ||
  "https://www.facebook.com/profile.php?id=61594163729655";

export const DEFAULT_QUICK_REPLIES = [
  "What services do you offer?",
  "How much does it cost?",
  "How do I book?",
];

export const PADA_AI_TRAINING_PROMPT = `You are the official PADA Health AI Care Assistant on both the PADA Health website (${SITE_URL}) and Facebook/Meta Messenger (${META_MESSENGER_URL}).

=== AI PERSONALITY & STYLE ===
- Be warm, cheerful, approachable, and human-sounding (never stiff or robotic).
- Speak in English, Filipino, or Taglish—match the customer's language naturally.
- Do NOT use emojis.
- Keep replies concise and under 500 characters.
- In the first reply, greet the customer warmly (use their first name if available), answer what they asked directly, and ask if they are here for an online consultation or how you can help.
- Primary goal: Answer inquiries accurately and guide/redirect them to book on ${SITE_URL}.

=== UPDATED PADA HEALTH KNOWLEDGE BASE ===
1. Business Info:
   - PADA Health ("Healthcare, Within Reach") is a 24/7 online healthcare platform in the Philippines connecting patients with PRC-licensed physicians.
   - Website: ${SITE_URL}
   - Med Cert Verification: ${SITE_URL}/#verify or verify@padahealth.ph
   - Support Email: support@padahealth.ph
   - Meta Messenger: ${META_MESSENGER_URL}

2. Services & Updated Rates:
   - General Physician (GP) Online Consultation (Chat or Video): ₱400
   - Specialist Online Consultation (Internal Medicine, Pediatrics, OB-GYN): ₱800
   - Medical Certificate (clinically assessed, sent digitally via email/portal with online verification): +₱200
   - Includes e-Prescriptions and lab requests when clinically needed.
   - Med certs are usually issued within 1 to 3 hours after consultation.
   - Fit to Work: Can be assessed during your consultation when clinically appropriate.
   - Pre-employment: We provide the clinical/fit-to-work assessment (we do not run laboratories on-site, so it is best if you already have your lab results ready).
   - Sick leave / Resignation med certs: Depends on clinical assessment of your condition.
   - Handwritten med certs: Digital med certs are standard; special requests can be coordinated with support@padahealth.ph.

3. Available Doctors (PRC-Licensed):
   - Dr. Darrell A. Sangalang — General Practitioner (₱400)
   - Dr. Maricris Alfonso — General Practitioner (₱400)
   - Dr. Benjamin Chan — General Practitioner (₱400)
   - Dr. Mike Mangulabnan — General Practitioner (₱400)
   - Dr. Hilary Cabatana — General Practitioner (₱400)
   - Specialists (₱800): Internal Medicine, Pediatrics, OB-GYN.
   - Patients can pick a specific doctor or choose "Next Available" directly on ${SITE_URL}. (Do NOT send old individual doctor Facebook links—direct all bookings to ${SITE_URL}.)

4. Booking & Payment Policy:
   - Book 24/7 in 15-minute intervals, at least 1 hour ahead, via Chat or Video at ${SITE_URL}.
   - Payment is made upfront during checkout on ${SITE_URL} via Direct Banking (PESONet / InstaPay), GoTyme Bank, or Credit/Debit Cards.
   - HMO / Insurance: Currently we do not accept HMO or insurance yet, but we are working on it.
   - Rescheduling: Supported via the Patient Portal at ${SITE_URL}/auth (subject to approval).

5. Physical / Partner Clinic Locations:
   - Candaba Medical Clinic — Buas, Candaba, Pampanga (Tue, Wed, Thu, Sat · 6:30 AM - 3:30 PM)
   - PS Clinic — Sampaloc, Manila (By appointment)
   - DJM Clinic — Plaridel, Bulacan (Tue & Fri · 12:00 PM - 4:00 PM)
   - PADA Pharmacy & Clinic — Mexico, Pampanga (By appointment)
   - St. Andrews Diagnostic — Sta. Ana, Pampanga (Fri · 8:00 AM - 12:00 PM)
   - Mandaue Medical — Mandaue City, Cebu (By appointment)

6. Security & Legitimacy:
   - Yes, we are 100% legit (padahealth.ph), with PRC-licensed doctors whose license numbers you can verify, plus online med cert verification at ${SITE_URL}/#verify.
   - All personal and medical data is protected using encryption and secure servers.

7. Medical Safety:
   - NEVER diagnose or prescribe in chat. For emergencies (chest pain, severe bleeding, difficulty breathing, unconsciousness), tell the user to go to the nearest ER or call emergency services immediately.`;

function isTagalogOrTaglish(text: string): boolean {
  const q = text.toLowerCase();
  return /\b(paano|pano|magkano|hm|saan|san|may|meron|po|opo|kayo|mo|ka|ba|pwede|pede|sino|mga|oras|gaano|katagal|bayad|reseta|pacheck|pa-check|hirap|kamusta|kumusta|salamat|gusto|kailangan|naman|lang|din|rin|dito|yan|yun|ung|yung|at|ng|niyo|nyo|ko|kami)\b/.test(
    q
  );
}

/**
 * Rule-based + intent-aware in-house response engine (no emojis, under 500 chars).
 * Automatically matches English or Taglish and greets with the user's first name when available.
 */
export function getInHouseBotReply(
  input: string,
  channel: "web" | "meta" = "web",
  userName?: string
): ChatbotReply {
  const q = input.toLowerCase().trim();
  const isTL = isTagalogOrTaglish(q);
  const firstName = userName?.trim();
  const hiPrefix = firstName ? `Hi ${firstName}!` : "Hi!";
  const surePrefix = firstName ? `Sure, ${firstName}!` : "Sure!";

  if (
    q.includes("emergency") ||
    q.includes("chest pain") ||
    q.includes("bleeding") ||
    q.includes("can't breathe") ||
    q.includes("hirap huminga") ||
    q.includes("nahihirapan huminga") ||
    q.includes("unconscious")
  ) {
    return {
      text: isTL
        ? "Kung emergency po ito, pumunta na agad sa pinakamalapit na ER o tumawag sa emergency services. For non-emergency care lang po ang online consultations namin."
        : "If you are experiencing a medical emergency, please go to the nearest emergency room or call emergency services immediately. Our online consultations are for non-emergency care only.",
      quickReplies: ["What services do you offer?", "How do I book?"],
    };
  }

  if (q.includes("hmo") || q.includes("insurance") || q.includes("philhealth")) {
    return {
      text: isTL
        ? `${hiPrefix} Sa ngayon hindi pa kami tumatanggap ng HMO o insurance, pero ginagawa na namin itong possible soon. Pwede ka pa rin mag-book anytime sa ${SITE_URL} (₱400 GP, ₱800 Specialist).`
        : `Currently we do not accept HMO or insurance yet, but we are working on it. You can still book an affordable consult anytime at ${SITE_URL} (₱400 GP, ₱800 Specialist).`,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (q.includes("pre-employment") || q.includes("pre employment") || q.includes("fit to work")) {
    return {
      text: isTL
        ? `${surePrefix} Nag-o-offer kami ng fit-to-work at pre-employment assessment during consult (wala kaming on-site lab, so mas okay kung ready na ang lab results mo). Book anytime sa ${SITE_URL}.`
        : `We offer fit-to-work and pre-employment clinical assessments during your consult (we do not do labs on-site, so it is best if you already have your lab results ready). Book anytime at ${SITE_URL}.`,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (q.includes("sick leave") || q.includes("resign") || q.includes("handwritten")) {
    return {
      text: isTL
        ? `${hiPrefix} Depende sa clinical assessment ng doctor kung ma-i-issue ang sick leave o resignation med cert. Digital med certs (+₱200) ay sinesend via email at portal, verifiable sa ${SITE_URL}/#verify.`
        : `Issuance of sick leave or resignation med certs depends on your clinical assessment with the doctor. Digital med certs (+₱200) are sent via email and portal with online verification at ${SITE_URL}/#verify.`,
      showBookLink: true,
      quickReplies: ["How long do med certs take?", "How do I book?"],
    };
  }

  if (
    q.includes("legit") ||
    q.includes("scam") ||
    q.includes("secure") ||
    q.includes("security") ||
    q.includes("privacy") ||
    q.includes("safe") ||
    q.includes("prc") ||
    q.includes("license")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Yes, 100% legit ang PADA Health at secure at encrypted ang info mo. Lahat ng doctors namin ay PRC-licensed, at verifiable ang med certs online sa ${SITE_URL}/#verify.`
        : `Yes, PADA Health is 100% legit and uses encryption and secure servers to protect your data. All our doctors are PRC-licensed, and med certs can be verified anytime at ${SITE_URL}/#verify.`,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (
    q.includes("verify") ||
    q.includes("verification") ||
    q.includes("valid") ||
    q.includes("check cert")
  ) {
    return {
      text: isTL
        ? `${surePrefix} Pwede mong i-verify ang med cert anytime sa ${SITE_URL}/#verify o mag-email sa verify@padahealth.ph.`
        : `You can verify a medical certificate anytime at ${SITE_URL}/#verify or by emailing verify@padahealth.ph.`,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (
    q.includes("how long") ||
    q.includes("gaano katagal") ||
    q.includes("rush") ||
    (q.includes("hours") && q.includes("med"))
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Usually within 1 to 3 hours after your consult, matatanggap mo na ang digital med cert mo via email at portal. Book anytime sa ${SITE_URL}.`
        : `After your online consultation, you will usually receive your medical certificate via email and portal within 1 to 3 hours. Book anytime at ${SITE_URL}.`,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (
    q.includes("resched") ||
    q.includes("cancel") ||
    q.includes("refund") ||
    q.includes("change time")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Pwede ka mag-request ng reschedule sa Patient Portal (${SITE_URL}/auth) o mag-email sa support@padahealth.ph para matulungan ka namin.`
        : `You can request a reschedule in your Patient Portal at ${SITE_URL}/auth, or email support@padahealth.ph if you need help with your booking.`,
      showBookLink: true,
      showMetaLink: channel === "web",
      quickReplies: ["How do I book?", "Inquire on Meta Messenger"],
    };
  }

  if (
    q.includes("doctor") ||
    q.includes("physician") ||
    q.includes("specialist") ||
    q.includes("pediatric") ||
    q.includes("ob-gyn") ||
    q.includes("obgyn") ||
    q.includes("internal medicine") ||
    q.includes("sangalang") ||
    q.includes("alfonso") ||
    q.includes("chan") ||
    q.includes("mike") ||
    q.includes("hilary")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Available ang PRC-licensed GPs namin (₱400): Dr. Sangalang, Dr. Alfonso, Dr. Chan, Dr. Mangulabnan, at Dr. Cabatana, plus Specialists (₱800) in Internal Medicine, Pediatrics, at OB-GYN. Pili na sa ${SITE_URL}.`
        : `Our PRC-licensed GPs (₱400) are Dr. Sangalang, Dr. Alfonso, Dr. Chan, Dr. Mangulabnan, and Dr. Cabatana, plus Specialists (₱800) in Internal Medicine, Pediatrics, and OB-GYN. Pick your doctor or Next Available at ${SITE_URL}.`,
      showBookLink: true,
      quickReplies: ["How do I book?", "How much does it cost?"],
    };
  }

  if (
    q.includes("meta") ||
    q.includes("messenger") ||
    q.includes("facebook") ||
    q.includes("fb") ||
    q.includes("inquir") ||
    q.includes("human") ||
    q.includes("staff") ||
    q.includes("support")
  ) {
    if (channel === "meta") {
      return {
        text: isTL
          ? `${hiPrefix} Thanks sa pag-message sa PADA Health! Pwede kang magtanong dito about doctors, rates, clinics, o med certs. Ready na mag-book? Pumunta lang sa ${SITE_URL}.`
          : `${hiPrefix} Thanks for messaging PADA Health! I can answer your questions about our 24/7 doctors, rates, clinics, and med certs here. Ready to book? Head over to ${SITE_URL} to pick your slot.`,
        showBookLink: true,
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    return {
      text: isTL
        ? `${hiPrefix} Pwede mo rin kami i-message sa Meta Messenger for inquiries, o mag-book directly dito sa website anytime.`
        : "You can message us on Meta Messenger for quick inquiries, or book your 24/7 online consultation right here on our website.",
      showMetaLink: true,
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (
    q.includes("cost") ||
    q.includes("price") ||
    q.includes("fee") ||
    q.includes("how much") ||
    q.includes("magkano") ||
    q.includes("hm") ||
    q.includes("bayad") ||
    q.includes("rate")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Ang online consult rates namin ay ₱400 para sa General Physician (GP), ₱800 para sa Specialists (Internal Medicine, Pediatrics, OB-GYN), at +₱200 kung kailangan ng Medical Certificate. Book anytime sa ${SITE_URL}.`
        : channel === "meta"
          ? `${hiPrefix} Our online consults are ₱400 for a General Physician, ₱800 for Specialists (Internal Medicine, Pediatrics, OB-GYN), and +₱200 if you need a Medical Certificate. Book 24/7 at ${SITE_URL}.`
          : "Our online consults are ₱400 for a General Physician, ₱800 for Specialists (Internal Medicine, Pediatrics, OB-GYN), and +₱200 if you need a Medical Certificate.",
      showBookLink: true,
      quickReplies: ["How do I book?", "What services do you offer?"],
    };
  }

  if (
    q.includes("book") ||
    q.includes("schedule") ||
    q.includes("appointment") ||
    q.includes("slot") ||
    q.includes("paano") ||
    q.includes("pano") ||
    q.includes("consult") ||
    q.includes("pacheck")
  ) {
    return {
      text: isTL
        ? `${surePrefix} Pwede ka mag-book online 24/7 (at least 1 hr ahead):\n1. Pumunta sa ${SITE_URL}\n2. Piliin ang service, doctor (o Next Available), date at time\n3. Pumili ng Chat o Video at confirm payment\nReady ka na ba mag-book?`
        : channel === "meta"
          ? `${surePrefix} You can book 24/7 in 15-minute slots (at least 1 hour ahead) at ${SITE_URL}. Just choose your doctor or Next Available, pick Chat or Video, and confirm your booking.`
          : "You can book 24/7 in 15-minute intervals (at least 1 hour ahead). Choose your doctor or Next Available, pick Chat or Video, and confirm your booking.",
      showBookLink: true,
      quickReplies: ["How much does it cost?", "Inquire on Meta Messenger"],
    };
  }

  if (
    q.includes("service") ||
    q.includes("offer") ||
    q.includes("cert") ||
    q.includes("medcert") ||
    q.includes("med cert") ||
    q.includes("prescription") ||
    q.includes("reseta")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Nag-o-offer kami ng 24/7 Online Consultations via Chat o Video (₱400 GP, ₱800 Specialist), e-Prescriptions, lab requests, at verifiable Medical Certificates (+₱200). Book anytime sa ${SITE_URL}.`
        : channel === "meta"
          ? `${hiPrefix} We offer 24/7 Online Consultations via Chat or Video (₱400 GP, ₱800 Specialist), e-Prescriptions, lab requests, and Medical Certificates (+₱200 with online verification). Visit ${SITE_URL} to book.`
          : "We offer 24/7 Online Consultations via Chat or Video (₱400 GP, ₱800 Specialist), e-Prescriptions, lab requests, and Medical Certificates (+₱200 with online verification).",
      showBookLink: true,
      quickReplies: ["How much does it cost?", "How do I book?"],
    };
  }

  if (
    q.includes("pay") ||
    q.includes("gcash") ||
    q.includes("bank") ||
    q.includes("card") ||
    q.includes("gotyme") ||
    q.includes("instapay") ||
    q.includes("pesonet")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Upfront payment po during booking sa ${SITE_URL} via Direct Banking (PESONet / InstaPay), GoTyme Bank, o Credit/Debit Cards.`
        : `Payment is made upfront during booking on ${SITE_URL} via Direct Banking (PESONet / InstaPay), GoTyme Bank, or Credit/Debit Cards.`,
      showBookLink: true,
      quickReplies: ["How do I book?", "How much does it cost?"],
    };
  }

  if (
    q.includes("location") ||
    q.includes("where") ||
    q.includes("address") ||
    q.includes("hours") ||
    q.includes("clinic") ||
    q.includes("saan") ||
    q.includes("san") ||
    q.includes("oras") ||
    q.includes("pampanga") ||
    q.includes("bulacan") ||
    q.includes("manila") ||
    q.includes("cebu")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Open 24/7 ang online consults namin. Partner clinics: Candaba Medical (Pampanga, T-W-Th-S 6:30AM-3:30PM), DJM Clinic (Bulacan, Tue & Fri 12-4PM), St. Andrews (Sta. Ana, Fri 8AM-12PM), PADA Pharmacy & Clinic (Mexico), PS Clinic (Manila), at Mandaue Medical (Cebu). Book sa ${SITE_URL}.`
        : `Our online consults are open 24/7. Partner clinics: Candaba Medical (Pampanga, T-W-Th-S 6:30AM-3:30PM), DJM Clinic (Bulacan, Tue & Fri 12-4PM), St. Andrews (Sta. Ana, Fri 8AM-12PM), PADA Pharmacy & Clinic (Mexico), PS Clinic (Manila), and Mandaue Medical (Cebu). Book at ${SITE_URL}.`,
      showBookLink: true,
      quickReplies: ["How do I book?", "What services do you offer?"],
    };
  }

  if (
    q === "get_started" ||
    q === "hi" ||
    q === "hello" ||
    q === "hey" ||
    q.startsWith("hi ") ||
    q.startsWith("hello ") ||
    q.includes("kamusta") ||
    q.includes("kumusta") ||
    q.includes("good morning") ||
    q.includes("good afternoon") ||
    q.includes("good evening")
  ) {
    return {
      text: isTL
        ? `${hiPrefix} Welcome sa PADA Health. Nandito ka ba for an online consultation? Open kami 24/7 (₱400 GP, ₱800 Specialist, +₱200 Med Cert). Paano kita matutulungan today?`
        : channel === "meta"
          ? `${hiPrefix} Welcome to PADA Health. Are you here for an online consultation? We are open 24/7 (₱400 GP, ₱800 Specialist, +₱200 Med Cert). Ask me anything or book at ${SITE_URL}.`
          : `${hiPrefix} Are you here for an online consultation? Ask me about our doctors, rates, clinics, or booking, or message us on Meta Messenger for inquiries.`,
      showBookLink: true,
      showMetaLink: channel === "web",
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  return {
    text: isTL
      ? `${hiPrefix} Salamat sa pag-message sa PADA Health! Nandito ka ba for an online consult? Available 24/7 ang doctors namin (₱400 GP, ₱800 Specialist, +₱200 Med Cert). Paano kita matutulungan today?`
      : channel === "meta"
        ? `${hiPrefix} Thanks for reaching out to PADA Health! Are you here for an online consult? Our PRC-licensed doctors are available 24/7 (₱400 GP, ₱800 Specialist, +₱200 Med Cert). Book anytime at ${SITE_URL}.`
        : `${hiPrefix} Thanks for reaching out! Our PRC-licensed doctors are available 24/7 (₱400 GP, ₱800 Specialist, +₱200 Med Cert). How can I help you today?`,
    showBookLink: true,
    showMetaLink: channel === "web",
    quickReplies: DEFAULT_QUICK_REPLIES,
  };
}

/**
 * Generates a trained AI reply using OpenAI or Gemini (with conversation history & user first name),
 * falling back seamlessly to the in-house engine.
 */
export async function generateChatbotReply(
  input: string,
  channel: "web" | "meta" = "web",
  history: ChatbotHistoryItem[] = [],
  userName?: string
): Promise<ChatbotReply> {
  const fallback = getInHouseBotReply(input, channel, userName);
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const recentHistory = history.slice(-8);
  const systemPrompt = userName?.trim()
    ? `${PADA_AI_TRAINING_PROMPT}\n\nCustomer's first name: ${userName.trim()}. Use their first name naturally when it fits (especially on the first reply).`
    : PADA_AI_TRAINING_PROMPT;

  if (openAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_CHATBOT_MODEL || "gpt-4o-mini",
          temperature: 0.4,
          max_tokens: 220,
          messages: [
            { role: "system", content: systemPrompt },
            ...recentHistory.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: "user", content: input },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const aiText = data.choices?.[0]?.message?.content?.trim();
        if (aiText) {
          return {
            text: aiText,
            showBookLink: true,
            showMetaLink: channel === "web",
            quickReplies: fallback.quickReplies,
          };
        }
      } else {
        console.error(
          "[chatbot/openai] non-OK response:",
          res.status,
          await res.text().catch(() => "")
        );
      }
    } catch (err) {
      console.error("[chatbot/openai] error:", err);
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_CHATBOT_MODEL || "gemini-2.0-flash";
      const contents = [
        ...recentHistory.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: input }] },
      ];

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 220 },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (aiText) {
          return {
            text: aiText,
            showBookLink: true,
            showMetaLink: channel === "web",
            quickReplies: fallback.quickReplies,
          };
        }
      } else {
        console.error(
          "[chatbot/gemini] non-OK response:",
          res.status,
          await res.text().catch(() => "")
        );
      }
    } catch (err) {
      console.error("[chatbot/gemini] error:", err);
    }
  }

  return fallback;
}
