export type EmailBadgeTone = "info" | "success" | "warning" | "error";

export interface EmailDetailRow {
  label: string;
  value: string;
}

export interface PadaEmailTemplateInput {
  preheader?: string;
  badgeText: string;
  badgeTone?: EmailBadgeTone;
  heading: string;
  recipientName?: string;
  intro: string;
  details?: EmailDetailRow[];
  noteBox?: {
    title: string;
    body: string;
  };
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  footerNote?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBadgeColors(tone: EmailBadgeTone = "info") {
  switch (tone) {
    case "success":
      return { bg: "#E6F4F1", text: "#006b5f", border: "#76f4e0" };
    case "warning":
      return { bg: "#FEF3C7", text: "#92400E", border: "#FDE68A" };
    case "error":
      return { bg: "#FFDAD6", text: "#93000A", border: "#FCA5A5" };
    case "info":
    default:
      return { bg: "#E5F6FF", text: "#0B3B53", border: "#AECEEA" };
  }
}

export function getSiteBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://padahealth.ph";
  return raw.replace(/\/+$/, "");
}

/**
 * Renders a branded Pada Health transactional HTML email using the
 * Clinical Clarity & Care palette (#00182f, #0B3B53, #208F89, #f3faff).
 */
export function renderPadaHealthEmail(input: PadaEmailTemplateInput): string {
  const siteUrl = getSiteBaseUrl();
  const logoUrl = `${siteUrl}/images/padahealthlogo.png`;
  const badge = getBadgeColors(input.badgeTone);

  const preheader = escapeHtml(
    input.preheader ?? `${input.heading} — Pada Health`
  );
  const heading = escapeHtml(input.heading);
  const greeting = input.recipientName
    ? `Hi ${escapeHtml(input.recipientName)},`
    : "Hello,";
  const intro = escapeHtml(input.intro);
  const badgeText = escapeHtml(input.badgeText);

  const detailsHtml =
    input.details && input.details.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 22px 0; background-color: #f3faff; border: 1px solid #d3e5ee; border-radius: 12px; overflow: hidden;">
        <tbody>
          ${input.details
            .map(
              (row, index) => `
            <tr>
              <td style="padding: 11px 16px; font-size: 13px; color: #43474d; font-weight: 600; width: 38%; vertical-align: top; ${
                index > 0 ? "border-top: 1px solid #d9ebf4;" : ""
              }">
                ${escapeHtml(row.label)}
              </td>
              <td style="padding: 11px 16px; font-size: 14px; color: #0d1e24; font-weight: 600; text-align: right; vertical-align: top; ${
                index > 0 ? "border-top: 1px solid #d9ebf4;" : ""
              }">
                ${escapeHtml(row.value)}
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : "";

  const noteBoxHtml = input.noteBox
    ? `
      <div style="margin: 20px 0; padding: 14px 16px; background-color: #E6F4F1; border-left: 4px solid #208F89; border-radius: 8px;">
        <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 700; color: #006b5f; text-transform: uppercase; letter-spacing: 0.04em;">
          ${escapeHtml(input.noteBox.title)}
        </p>
        <p style="margin: 0; font-size: 14px; line-height: 1.55; color: #0d1e24;">
          ${escapeHtml(input.noteBox.body)}
        </p>
      </div>`
    : "";

  const ctaHtml =
    input.ctaLabel && input.ctaUrl
      ? `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0 8px 0;">
        <tr>
          <td style="border-radius: 10px; background-color: #208F89;">
            <a href="${escapeHtml(input.ctaUrl)}" target="_blank" rel="noopener noreferrer"
              style="display: inline-block; padding: 13px 24px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 10px; background-color: #208F89;">
              ${escapeHtml(input.ctaLabel)}
            </a>
          </td>
          ${
            input.secondaryCtaLabel && input.secondaryCtaUrl
              ? `<td style="width: 12px;"></td>
                 <td style="border-radius: 10px; border: 1px solid #0B3B53; background-color: #ffffff;">
                   <a href="${escapeHtml(input.secondaryCtaUrl)}" target="_blank" rel="noopener noreferrer"
                     style="display: inline-block; padding: 12px 20px; font-size: 14px; font-weight: 600; color: #0B3B53; text-decoration: none; border-radius: 10px;">
                     ${escapeHtml(input.secondaryCtaLabel)}
                   </a>
                 </td>`
              : ""
          }
        </tr>
      </table>`
      : "";

  const footerNote = escapeHtml(
    input.footerNote ??
      "If you have any questions about your consultation, reply to this email or message us through your Pada Health portal."
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${heading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f3faff; font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0d1e24;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    ${preheader}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f3faff; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #d3e5ee; box-shadow: 0 8px 24px rgba(0, 24, 47, 0.06);">
          <!-- Branded Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #00182f 0%, #0B3B53 100%); background-color: #00182f; padding: 24px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: #ffffff; border-radius: 10px; padding: 5px; vertical-align: middle;">
                          <img src="${escapeHtml(logoUrl)}" alt="Pada Health" width="34" height="34" style="display: block; width: 34px; height: 34px; object-fit: contain; border: 0;" />
                        </td>
                        <td style="padding-left: 12px; vertical-align: middle;">
                          <div style="font-size: 18px; font-weight: 700; color: #ffffff; letter-spacing: -0.01em;">
                            Pada Health
                          </div>
                          <div style="font-size: 11px; font-weight: 500; color: #76f4e0; letter-spacing: 0.04em; text-transform: uppercase;">
                            Healthcare. Within. Reach
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align: middle;">
                    <span style="display: inline-block; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background-color: ${badge.bg}; color: ${badge.text}; border: 1px solid ${badge.border};">
                      ${badgeText}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Teal Accent Strip -->
          <tr>
            <td style="height: 4px; background: linear-gradient(90deg, #208F89 0%, #006b5f 100%); background-color: #208F89; font-size: 0; line-height: 0;">
              &nbsp;
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding: 30px 28px 24px 28px;">
              <h1 style="margin: 0 0 14px 0; font-size: 22px; line-height: 1.3; font-weight: 700; color: #00182f; letter-spacing: -0.01em;">
                ${heading}
              </h1>
              <p style="margin: 0 0 12px 0; font-size: 15px; line-height: 1.6; color: #0d1e24; font-weight: 600;">
                ${greeting}
              </p>
              <p style="margin: 0 0 8px 0; font-size: 15px; line-height: 1.65; color: #43474d;">
                ${intro}
              </p>

              ${detailsHtml}
              ${noteBoxHtml}
              ${ctaHtml}

              <p style="margin: 22px 0 0 0; font-size: 13px; line-height: 1.6; color: #73777e;">
                ${footerNote}
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F3F7F6; border-top: 1px solid #d3e5ee; padding: 18px 28px; text-align: center;">
              <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #0B3B53;">
                Pada Health &bull; padahealth.ph
              </p>
              <p style="margin: 0; font-size: 11px; color: #73777e;">
                This is an automated notification from Pada Health. Please do not share sensitive medical details over unencrypted channels.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
