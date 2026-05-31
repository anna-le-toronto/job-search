import "server-only";
import nodemailer from "nodemailer";
import { USER_PROFILE } from "@/lib/user-profile";

export const RECIPIENT = USER_PROFILE.recipientEmail;

// ── Email helpers ─────────────────────────────────────────────────────────────

export interface SendEmailOpts {
  subject: string;
  html: string;
  text?: string;
}

export async function sendAlert(opts: SendEmailOpts): Promise<{ id: string }> {
  const gmailUser = process.env.GMAIL_USER ?? USER_PROFILE.recipientEmail;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (!gmailPass) throw new Error("GMAIL_APP_PASSWORD is not set");
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: gmailUser, pass: gmailPass },
  });
  await transporter.sendMail({
    from: `"Job Search Alerts" <${gmailUser}>`,
    to: RECIPIENT,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  });
  return { id: "" };
}

// ── HTML email template ───────────────────────────────────────────────────────
//
// Rorra design system — matches app visual language exactly:
//   - Dark navy (#0a102a) header with opacity-stepped hierarchy (DashboardHero)
//   - White card on #f4f4f4 canvas, 16px radius, float shadow
//   - Blue (#3863f6) for KPI signal + CTA only — nothing else
//   - Panel-2 (#f4f4f4) footer
//   - ExpandableLogicPanel-style ## section labels (9px uppercase 0.20em tracking)
//   - Instrument Sans with system-ui fallback

/** Apply inline formatting: **bold** and _muted span_ */
function inlineFmt(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#0a102a;font-weight:600">$1</strong>')
    .replace(/_([^_]+)_/g, '<span style="color:#7a8199">$1</span>');
}

/**
 * Convert markdown to email-safe HTML by splitting into blocks first,
 * then rendering each block independently — avoids wrapping block elements
 * (h2, ul, hr) inside <p> tags which creates phantom whitespace in email clients.
 */
function renderMarkdown(md: string): string {
  // Normalise line endings, split into blocks on blank lines
  const blocks = md.replace(/\r\n/g, "\n").split(/\n{2,}/);
  let isFirst = true;

  return blocks.map(block => {
    const t = block.trim();
    if (!t) return "";

    // ## Section heading — ExpandableLogicPanel label style
    // First ## gets no border-top (it's flush with the body padding)
    if (t.startsWith("## ")) {
      const text = t.slice(3);
      const borderStyle = isFirst
        ? ""
        : "padding-top:18px;border-top:1px solid #e8e8e8;";
      isFirst = false;
      return `<h2 style="font-size:9px;text-transform:uppercase;letter-spacing:0.20em;font-weight:600;color:#7a8199;margin:0 0 10px;${borderStyle}">${inlineFmt(text)}</h2>`;
    }

    // ### Sub-heading
    if (t.startsWith("### ")) {
      isFirst = false;
      const text = t.slice(4);
      return `<h3 style="font-size:15px;font-weight:600;color:#0a102a;margin:14px 0 5px;letter-spacing:-0.01em;line-height:1.25">${inlineFmt(text)}</h3>`;
    }

    // --- Hairline divider
    if (t === "---") {
      isFirst = false;
      return `<hr style="border:none;border-top:1px solid #e8e8e8;margin:20px 0">`;
    }

    // Bullet list — collect consecutive "- " lines
    if (t.startsWith("- ")) {
      isFirst = false;
      const items = t.split("\n")
        .filter(l => l.startsWith("- "))
        .map(l => `<li style="font-size:13px;color:#0a102a;line-height:1.6;margin-bottom:5px">${inlineFmt(l.slice(2))}</li>`)
        .join("");
      return `<ul style="margin:6px 0 14px;padding-left:18px">${items}</ul>`;
    }

    // Plain paragraph
    isFirst = false;
    return `<p style="font-size:14px;color:#0a102a;line-height:1.6;margin:0 0 10px">${inlineFmt(t.replace(/\n/g, " "))}</p>`;
  }).filter(Boolean).join("\n");
}

export function buildEmailHtml({
  title,
  subtitle,
  kpiSummary,
  analysisMarkdown,
  ctaUrl,
  ctaLabel,
}: {
  title: string;
  subtitle: string;
  kpiSummary: string;
  analysisMarkdown: string;
  ctaUrl?: string;
  ctaLabel?: string;
}): string {
  const body = renderMarkdown(analysisMarkdown);

  // CTA pill — matches app's rounded-full apply button exactly
  const cta = ctaUrl
    ? `<div style="margin:24px 0 0">
        <a href="${ctaUrl}" style="display:inline-block;background:#3863f6;color:#ffffff;font-size:13px;font-weight:600;padding:12px 28px;border-radius:9999px;text-decoration:none;letter-spacing:0.01em">${ctaLabel ?? "Open Dashboard →"}</a>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:'Instrument Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">

  <div style="max-width:600px;margin:40px auto;padding:0 16px">
    <div style="background:#ffffff;border-radius:16px;border:1px solid #e8e8e8;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08)">

      <!-- Header — dark navy, DashboardHero opacity hierarchy -->
      <div style="background:#0a102a;padding:24px 28px">
        <p style="margin:0 0 8px;font-size:9px;text-transform:uppercase;letter-spacing:0.20em;font-weight:500;color:rgba(255,255,255,0.38)">${subtitle}</p>
        <h1 style="margin:0 0 6px;font-size:21px;font-weight:600;color:#ffffff;letter-spacing:-0.015em;line-height:1.2">${title}</h1>
      </div>

      <!-- KPI signal strip — blue-pale, one accent color -->
      <div style="background:#e8effe;padding:13px 28px;border-bottom:1px solid #c5d5fc">
        <p style="margin:0;font-size:13px;font-weight:500;color:#3863f6;line-height:1.5">${kpiSummary}</p>
      </div>

      <!-- Analysis body -->
      <div style="padding:24px 28px 28px">
        ${body}
        ${cta}
      </div>

      <!-- Footer — panel-2 bg, muted text -->
      <div style="border-top:1px solid #e8e8e8;padding:13px 28px;background:#f4f4f4">
        <p style="margin:0;font-size:11px;color:#7a8199">Generated by your Job Search advisor · <a href="https://indeed-search-app.vercel.app/triggers" style="color:#3863f6;text-decoration:none">Manage triggers</a></p>
      </div>

    </div>
  </div>

</body>
</html>`;
}
