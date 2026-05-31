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
  name: "Anna Le Nguyen",

  /** Your current job title */
  currentRole: "Marketing Specialist",

  /** Your current employer */
  currentCompany: "Greenhouse Juice Co.",

  /** One-line description of your company (used in AI context) */
  companyDescription: "Consumer CPG brand, Toronto — organic juice & wellness products",

  /** Your location */
  location: "Toronto, ON",

  // ── Job Search ────────────────────────────────────────────────────────────
  /** The level/function of roles you're targeting */
  targetRoles: "Marketing Specialist / Digital Marketing Manager / Content Strategist roles",

  /** Salary range you're targeting (used in comp advisor) */
  salaryRange: "$55,000–$85,000+ CAD",

  /** Your base comp target and variable expectations (used in comp advisor) */
  compTarget: "$55,000–$85,000 base, open to performance bonus",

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
- Current: Marketing Specialist at Greenhouse Juice Co. (Toronto CPG brand); drove 31% ROAS improvement, $135K+ GMV in 6 months via TikTok Shop, Meta Ads, Google Ads
- Previous: Email Marketing Specialist at Plus10 Technical Recruiters — 2,000+ emails/month, 28%→35% open rate lift; Marketing Intern at Rise Desk — 120+ videos/month, 50M+ views, 164% website conversion lift
- Creator: @FeminineFounder & @CanadianTechGirls — 40K+ followers, 800K+ reach, 567K+ organic views via short-form content and AI-assisted workflows
- Strengths: short-form video (TikTok/Reels), paid social (Meta/Google/TikTok Ads), email marketing, content strategy, audience growth
- Domain expertise: DTC/CPG brands, creator-led marketing, digital performance, financial literacy content
- Education: BCom Human Resource Management, York University; Google Digital Marketing & E-Commerce Certificate (2025)
`.trim(),

  // ── Email ─────────────────────────────────────────────────────────────────
  /**
   * The email address that receives weekly digest alerts.
   * Can also be set via RECIPIENT_EMAIL env var (env var takes precedence).
   */
  recipientEmail: process.env.RECIPIENT_EMAIL ?? "anna.nguyen890@outlook.com",
};
