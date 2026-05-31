/**
 * USER PROFILE CONFIG
 *
 * This is the only file you need to edit to make this app yours.
 * Update every field to reflect your background, role, and job search criteria.
 *
 * After editing: restart the dev server (or redeploy to Vercel) for changes to take effect.
 */

export const USER_PROFILE = {
  // ── Identity ──────────────────────────────────────────────────────────────
  /** Your full name — used in advisor AI prompts */
  name: "Your Name",

  /** Your current job title */
  currentRole: "Your Current Role",

  /** Your current employer */
  currentCompany: "Your Current Company",

  /** One-line description of your company (used in AI context) */
  companyDescription: "~$XXM revenue, industry, city",

  /** Your location */
  location: "Your City",

  // ── Job Search ────────────────────────────────────────────────────────────
  /** The level/function of roles you're targeting */
  targetRoles: "Director/VP-level [function] roles",

  /** Salary range you're targeting (used in comp advisor) */
  salaryRange: "$XXX,000–$XXX,000+ [currency]",

  /** Your base comp target and variable expectations (used in comp advisor) */
  compTarget: "$XXX,000–$XXX,000 base, meaningful variable comp",

  // ── Background (used verbatim in AI prompts) ──────────────────────────────
  /**
   * A bullet-point summary of your background.
   * This is injected directly into AI advisor prompts, so write it the way
   * you'd want an AI to describe you to a hiring manager.
   *
   * Tips:
   * - Include specific numbers / scale wherever possible
   * - Mention 2–3 prior employers with context
   * - Call out your strongest domains and skills
   * - Keep it under 150 words
   */
  backgroundBullets: `
- Current: [Your Role] at [Your Company] ([brief description])
- Previous: [Prior role] at [Prior company]; [Prior role] at [Prior company]
- Strengths: [Skill 1], [Skill 2], [Skill 3]
- Domain expertise: [Industry/vertical you know best]
`.trim(),

  // ── Email ─────────────────────────────────────────────────────────────────
  /**
   * The email address that receives weekly digest alerts.
   * Can also be set via RECIPIENT_EMAIL env var (env var takes precedence).
   */
  recipientEmail: process.env.RECIPIENT_EMAIL ?? "your@email.com",
};
