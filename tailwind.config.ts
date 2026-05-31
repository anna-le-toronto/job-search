import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    // ── Spacing — 4px base, every step a multiple of 4 ─────────────────────
    spacing: {
      px: "1px",
      0: "0px",
      0.5: "2px",
      1: "4px",
      1.5: "6px",
      2: "8px",
      2.5: "10px",
      3: "12px",
      3.5: "14px",
      4: "16px",
      5: "20px",
      6: "24px",
      7: "28px",
      8: "32px",
      9: "36px",
      10: "40px",
      11: "44px",
      12: "48px",
      14: "56px",
      16: "64px",
      18: "72px",
      20: "80px",
      24: "96px",
      28: "112px",
      32: "128px",
    },

    // ── Breakpoints — mobile-first, md is the primary pivot ─────────────────
    screens: {
      sm: "640px",   // Single-col layout, slight spacing increase
      md: "768px",   // Primary breakpoint: 2-col layouts, nav expansion
      lg: "1024px",  // Full desktop, 3-col sections
      xl: "1280px",  // Max container lock
      "2xl": "1536px",
    },

    extend: {
      // ── Colors — semantic Rorra palette ──────────────────────────────────
      colors: {
        // Canvas & surfaces
        bg:        "#f4f4f4",   // Page canvas — always outermost background
        panel:     "#ffffff",   // Card surfaces, nav, modals
        "panel-2": "#f4f4f4",   // Subtle fills inside panels, FAQ bg, hover fills
        "panel-3": "#eeeeee",   // Chip bg, thumbnail tracks, skeleton loaders

        // Text
        fg:        "#0a102a",   // Primary — dark navy
        muted:     "#7a8199",   // Secondary — cool gray

        // Structure
        line:      "#e8e8e8",   // Borders, hairline dividers

        // Primary action (one blue, used exclusively for interactive states)
        accent:        "#3863f6",  // CTA buttons, active states, links
        "accent-hover":"#3c6ae0",  // CTA hover — 10% darker
        "accent-subtle":"#e8effe", // Selected radio cards, info banners

        // Authority fill (hero block + footer only)
        brand:     "#0a102a",   // Same as fg — used for large filled sections

        // Semantic status
        good:          "#1a7a4a",
        "good-subtle": "#e8f2ec",
        mid:           "#b87000",
        "mid-subtle":  "#fdf6e8",
        bad:           "#c44040",
        "bad-subtle":  "#fce8e8",
      },

      // ── Typography — Instrument Sans, single family ───────────────────────
      fontFamily: {
        sans: [
          "var(--font-sans)",
          '"Instrument Sans"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },

      fontSize: {
        // token-name: [font-size, { lineHeight, letterSpacing, fontWeight }]
        "2xs": ["0.625rem",  { lineHeight: "1rem" }],           // 10px — micro labels
        xs:    ["0.75rem",   { lineHeight: "1rem" }],            // 12px — pill labels, timestamps
        sm:    ["0.8125rem", { lineHeight: "1.25rem" }],         // 13px — secondary body
        base:  ["0.875rem",  { lineHeight: "1.4rem" }],          // 14px — primary body (app default)
        md:    ["1rem",      { lineHeight: "1.5rem" }],          // 16px — CTA labels, prominent body
        lg:    ["1.25rem",   { lineHeight: "1.75rem" }],         // 20px — small subheads, card titles
        xl:    ["1.5rem",    { lineHeight: "2rem" }],            // 24px — section subheads
        "2xl": ["1.75rem",   { lineHeight: "2.25rem" }],         // 28px — section heads md+
        "3xl": ["2.125rem",  { lineHeight: "2.5rem" }],          // 34px — product/page title
        "4xl": ["2.5rem",    { lineHeight: "2.75rem" }],         // 40px — hero headline
      },

      fontWeight: {
        normal:   "400",   // Body copy
        medium:   "500",   // Buttons, nav links, subheads
        semibold: "600",   // Card titles, KPI numbers
        bold:     "700",   // Hero emphasis, key data
      },

      lineHeight: {
        tight:   "1.1",    // Large display headlines only
        snug:    "1.25",   // Section subheads
        normal:  "1.4",    // Card titles
        relaxed: "1.6",    // Body copy — always
      },

      letterSpacing: {
        normal:  "0",
        wide:    "0.08em",  // Uppercase section eyebrows
        wider:   "0.12em",  // Micro uppercase labels
        widest:  "0.14em",  // Smallest labels
      },

      // ── Border radius — generous, pill-forward ────────────────────────────
      borderRadius: {
        none:  "0",
        sm:    "6px",     // Small chips, badges
        md:    "12px",    // Accordion rows, small cards
        lg:    "16px",    // Standard cards (job cards, stat tiles) — DEFAULT CARD
        xl:    "20px",    // Feature cards, comparison cards
        "2xl": "24px",    // Hero block, large panels (page bg peeks through)
        full:  "9999px",  // All CTAs, pills, nav capsule, filter chips
      },

      // ── Shadows — minimal, structural not decorative ──────────────────────
      boxShadow: {
        none:   "none",
        card:   "0 1px 3px rgba(0,0,0,0.06)",          // Standard card
        float:  "0 2px 12px rgba(0,0,0,0.08)",         // Nav capsule, sticky CTA
        modal:  "0 8px 32px rgba(0,0,0,0.12)",         // Modals, drawers
      },

      // ── Max widths — container system ─────────────────────────────────────
      maxWidth: {
        sm:      "640px",
        md:      "768px",
        lg:      "1024px",
        xl:      "1280px",
        "page":  "1312px",  // App max — matches Rorra's observed container
      },

      // ── Transition timing ─────────────────────────────────────────────────
      transitionDuration: {
        instant: "100ms",  // Button press, checkbox
        fast:    "150ms",  // Color, border changes — DEFAULT HOVER
        normal:  "200ms",  // Accordion, dropdown
        slow:    "300ms",  // Drawer, card expand
        reveal:  "500ms",  // Scroll-triggered fade-in
      },

      transitionTimingFunction: {
        DEFAULT:   "ease",
        "ease-out": "ease-out",
      },

      // ── Animations ────────────────────────────────────────────────────────
      keyframes: {
        "fade-in": {
          "0%":   { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          "0%":   { opacity: "0", transform: "translateY(-4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in":    "fade-in 200ms ease-out",
        "slide-down": "slide-down 150ms ease-out",
      },
    },
  },
  safelist: [
    "md:grid-cols-6",
    "animate-fade-in",
    "animate-slide-down",
  ],
  plugins: [],
};

export default config;
