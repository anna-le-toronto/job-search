# Component Usage Rules
> Companion to DESIGN_TOKENS.md. Answers: "how do I build X in this system?"
> When a rule says "always" or "never", it means it — not "usually."

---

## Nav / Header

**Pattern:** Floating pill-shaped capsule on white, isolated CTA pill outside.

```tsx
// ✅ Correct
<nav className="bg-white border border-line rounded-full shadow-float px-4 py-2">

// ❌ Wrong — nav should never have dark background mid-page
<nav className="bg-brand">
```

Rules:
- Nav capsule = `bg-white border-line rounded-full shadow-float`
- CTA button = `bg-accent text-white rounded-full` — always separate from nav capsule visually
- Active link = `bg-accent text-white rounded-full`
- Inactive link = `text-fg hover:bg-panel-2 rounded-full transition-colors duration-fast`
- On scroll: collapse to minimal (hamburger + CTA only), same pill shape
- Never put the CTA inside the nav capsule — it floats alongside

---

## Page Layout

**Pattern:** Gray canvas, white cards, 40px horizontal padding on md+.

```tsx
// ✅ Correct — use the .page-container class or these Tailwind equivalents
<main className="max-w-page mx-auto px-4 md:px-10">
  {/* sections here */}
</main>

// ❌ Wrong — no bg set means inheriting from body (correct), but don't override to white
<main className="bg-white">
```

Rules:
- `<body>` / root = `bg-bg` (`#f4f4f4`) — the canvas
- All content lives in white cards on that canvas — never content directly on canvas without a card wrapper
- Max width: `max-w-page` (1312px)
- Horizontal padding: `px-4 md:px-10`

---

## Section Spacing

```tsx
// ✅ Standard section
<section className="py-12 pb-14">

// ✅ Sell section (after major conversion moment)
<section className="py-12 pb-20">

// ❌ Wrong — inconsistent spacing
<section className="my-6 py-4">
```

Rules:
- Every section: `pt-12` (48px) minimum
- Standard section bottom: `pb-14` (56px)
- Sell / key sections: `pb-20` (80px) — after the Today's Actions block, before a new content area
- Never use `margin-top` on sections — only `padding-top`
- Never add a visual divider between sections — whitespace is the divider

---

## Cards — Standard Job Card

```tsx
// ✅ Correct
<article className="bg-white border border-line rounded-lg shadow-card p-4 md:p-5 mb-3.5">

// ❌ Wrong — rounded-md is too tight, shadow-xl is too heavy
<article className="bg-white rounded-md shadow-xl p-6">
```

Rules:
- Radius: `rounded-lg` (16px) — always. Not `rounded-xl`, not `rounded-md`.
- Shadow: `shadow-card` (0 1px 3px rgba(0,0,0,0.06)) — not heavier
- Border: `border border-line` — always present on white cards
- Padding: `p-4 md:p-5` (16px / 20px)
- Hover: `hover:border-[#d0d0d0]` — border color warms slightly, nothing else changes
- Never use `hover:-translate-y-1` or any transform on cards
- `scroll-mt-24` if the card can be anchor-scrolled to

---

## Cards — Stat Tiles

```tsx
// ✅ Correct
<div className="bg-white border border-line rounded-lg shadow-card px-3 py-2.5">
  <div className="text-xl md:text-2xl font-bold text-fg leading-none">{n}</div>
  <div className="text-2xs text-muted mt-1 uppercase tracking-wider">{label}</div>
</div>

// Active state
<div className="bg-accent border-accent rounded-lg ... ring-1 ring-accent/20">
```

Rules:
- Same `rounded-lg shadow-card border-line` as job cards
- Active tile: `bg-accent border-accent text-white` + `ring-1 ring-accent/20`
- Number: `text-xl md:text-2xl font-bold leading-none`
- Label: `text-2xs uppercase tracking-wider text-muted` (10px, tracked)
- Padding: `px-3 py-2.5`

---

## Cards — Brand / Hero Block

```tsx
// ✅ Correct — dark navy, full corner radius so page bg peeks through
<div className="bg-brand rounded-2xl px-6 py-5 md:px-10 md:py-8 text-white">

// ❌ Wrong — rounded-none makes it look like a full-bleed banner, not a designed object
<div className="bg-brand w-full text-white">
```

Rules:
- Must use `rounded-2xl` (24px) — the page background peeking at corners is intentional
- Padding: `px-6 py-5 md:px-10 md:py-8`
- Only used for: hero section, high-authority email-digest-style blocks
- Text on brand block: `text-white` for headings, `text-white/70` for secondary text, `text-accent` for accent labels (use sparingly)

---

## Buttons — CTA (Primary)

```tsx
// ✅ Correct
<button className="bg-accent hover:bg-accent-hover text-white rounded-full px-5 py-2 text-md font-medium transition-colors duration-fast">
  Add to Cart — $199
</button>

// ❌ Wrong — rounded-md destroys the pill aesthetic
<button className="bg-accent text-white rounded-md px-4 py-2">

// ❌ Wrong — using a second color for a secondary action
<button className="bg-good text-white rounded-full ...">
```

Rules:
- Shape: **always** `rounded-full` (9999px)
- Fill: `bg-accent` only. No green, no navy CTAs mid-page.
- Hover: `hover:bg-accent-hover` — no scale, no shadow
- Size: `px-5 py-2.5 text-md` standard / `px-4 py-2 text-sm` compact
- Font: `font-medium` (500)
- The price or action label goes inside the button: "Apply on Indeed →", "Add to Cart — $199"

---

## Buttons — Ghost / Secondary

```tsx
// ✅ Correct
<button className="border border-line/50 text-fg hover:bg-panel-2 rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-fast">
  View details
</button>
```

Rules:
- Shape: `rounded-full` — always
- Border: `border-line` at ~50% opacity for the softest ghost, or `border-accent text-accent` for an accent ghost
- Never use `bg-gray-200` or any gray fill — ghost means transparent
- Hover: `hover:bg-panel-2` only

---

## Badges / Decision Chips

```tsx
// ✅ Correct — pill, semantic color pairing
// Apply Now
<span className="bg-good-subtle text-good border border-good/30 rounded-full px-2 py-0.5 text-xs font-medium">
  Apply Now
</span>

// Skip
<span className="bg-bad-subtle text-bad border border-bad/30 rounded-full px-2 py-0.5 text-xs font-medium">
  Skip
</span>
```

Semantic color map:
| Decision | bg | text | border |
|---|---|---|---|
| apply_now | `bg-good-subtle` | `text-good` | `border-good/30` |
| apply_week | `bg-accent-subtle` | `text-accent` | `border-accent/30` |
| low_effort_rep | `bg-mid-subtle` | `text-mid` | `border-mid/30` |
| verify_first | `bg-mid-subtle` | `text-mid` | `border-mid/30` |
| skip | `bg-bad-subtle` | `text-bad` | `border-bad/30` |

Rules:
- All badges: `rounded-full px-2 py-0.5 text-xs font-medium`
- Never use `bg-accent` directly for a badge — use `bg-accent-subtle text-accent`
- Never use raw `bg-green-100` etc — only the semantic tokens

---

## Filter Bar / Pill Toggles

```tsx
// Active
<button className="bg-accent text-white border-accent rounded-full px-3 py-1.5 text-xs border transition-colors duration-fast">

// Inactive
<button className="bg-white border-line text-muted hover:bg-panel-2 rounded-full px-3 py-1.5 text-xs border transition-colors duration-fast">
```

Rules:
- Active state: `bg-accent text-white border-accent`
- Inactive: `bg-white border-line text-muted hover:bg-panel-2`
- Always `rounded-full` — never `rounded-md` or `rounded-lg`
- Never use `font-bold` on filter pills — `text-xs` weight-normal is correct

---

## Today's Actions / Eyebrow Sections

```tsx
// ✅ Correct
<section className="bg-white border border-line rounded-2xl p-4 md:p-5 mb-6 shadow-none">
  <h2 className="eyebrow mb-3">Today's Actions</h2>  {/* or Tailwind equiv: text-2xs uppercase tracking-wider font-semibold text-muted */}
  <ol className="...">
```

Rules:
- White card, `rounded-2xl` for this section (larger than job cards — it's a section card)
- Section label: `text-2xs uppercase tracking-wider font-semibold text-muted` — this is the eyebrow pattern
- "When" pills inside: `bg-accent text-white rounded-full text-2xs uppercase tracking-widest font-semibold px-2 py-0.5`
- The section itself: `shadow-none` — sections with `rounded-2xl` don't use shadow-card

---

## Scores / KPI Numbers

```tsx
// ✅ Correct — large, colored by semantic meaning
<div className="text-xl md:text-2xl font-bold leading-none text-accent">8.2</div>
<div className="text-2xs text-muted uppercase tracking-wider mt-1">Blended</div>

// ✅ Score breakdown sub-numbers
<div className="text-base font-semibold text-fg">7.5</div>
<div className="text-xs text-muted">Role Fit</div>
```

Rules:
- Primary score: `text-xl md:text-2xl font-bold leading-none`
- Score color: use `text-accent` for blended, `text-fg` for sub-scores (role fit, company)
- Label below: always `text-2xs uppercase tracking-wider text-muted`
- Never use `text-green-500` or raw colors — use semantic tokens

---

## Accordion / Expand Rows

```tsx
// ✅ Correct — border-top toggle, text-muted, no background
<button className="mt-3 w-full flex items-center justify-between text-2xs uppercase tracking-wider text-muted py-2 border-t border-line hover:text-fg transition-colors duration-fast">
  <span>{expanded ? "Collapse" : "View details"}</span>
  <span>{expanded ? "▴" : "▾"}</span>
</button>
```

Rules:
- Toggle = `border-t border-line` divider — not a card, not a button with bg
- Text: `text-2xs uppercase tracking-wider text-muted hover:text-fg`
- Expanded content fades in: use `animate-fade-in` or `transition-all`
- Arrow indicator: simple `▴` / `▾` — no icon library needed

---

## Tables / Pipeline Tracker

```tsx
// ✅ Correct
<table className="w-full text-sm">
  <thead>
    <tr className="border-b border-line">
      <th className="text-2xs uppercase tracking-wider text-muted font-semibold text-left py-2 px-3">Role</th>
    </tr>
  </thead>
  <tbody>
    <tr className="border-b border-line hover:bg-panel-2 transition-colors duration-fast">
      <td className="py-3 px-3 text-sm text-fg">...</td>
    </tr>
  </tbody>
</table>
```

Rules:
- Header cells: `text-2xs uppercase tracking-wider text-muted font-semibold`
- Row divider: `border-b border-line` on `<tr>` — never on cells
- Row hover: `hover:bg-panel-2` — not a card lift, just a subtle fill
- No outer border on table itself — let the containing card's border do that work

---

## Inline Info Blocks (Why It Fits, Credibility Notes)

```tsx
// ✅ Correct — left border accent strip
<div className="bg-panel-2 border-l-[3px] border-accent rounded-r-lg px-3.5 py-3 mt-3.5">
  <h4 className="eyebrow mb-1.5">Why the role fits</h4>
  <ul className="list-disc pl-5 text-sm space-y-1">...</ul>
</div>

// Warning tone
<div className="bg-panel-2 border-l-[3px] border-mid rounded-r-lg px-3 py-2 mt-2.5 text-sm text-muted">
```

Rules:
- Use `border-l-[3px]` + semantic border color to communicate tone
- `rounded-r-lg` (only right corners rounded — left side is flush at the border strip)
- Background: `bg-panel-2` (`#f4f4f4`) — never white (would disappear into card)
- Never use border-radius on all four corners for these blocks

---

## Email Template (resend.ts)

The email uses the same token values but as inline CSS (no Tailwind in email HTML).

| Design token | Email inline value |
|---|---|
| `--bg` | `background: #f4f4f4` |
| `--panel` | `background: #ffffff` |
| `--brand` | `background: #0a102a` |
| `--accent` | `color: #3863f6` / `background: #3863f6` |
| `--accent-subtle` | `background: #e8effe` |
| `--fg` | `color: #0a102a` |
| `--muted` | `color: #7a8199` |
| `--line` | `border: 1px solid #e8e8e8` |
| Pill CTA | `border-radius: 9999px` |
| Card | `border-radius: 12px` (reduced for email client compat) |

---

## Anti-Patterns — Never Do These

| What | Why |
|---|---|
| `rounded-md` on buttons | Destroys pill language |
| `shadow-lg` on cards | Too heavy, feels e-commerce cheap |
| `hover:-translate-y-1` on cards | Cards don't lift — only color changes |
| `bg-green-500` anywhere | Use `--good` / `--good-subtle` only |
| `text-2xl font-bold uppercase` | Uppercase only at `text-xs` and below |
| Two different blue shades | `--accent` is the only blue. `--accent-hover` is for button hover only |
| Section backgrounds alternating white/gray | Only the FAQ/utility section uses `--panel-2`. Everything else is white cards on `--bg` |
| `border-2` anywhere | Always `border` (1px). Bold borders are for emphasis — use `border-l-[3px]` for accent strips only |
| Hardcoded `#3d3e25` or `#9dc069` | Track B colors — not in this system |
| Hardcoded `hsl(220 25% 16%)` | Legacy dark gradient — replaced entirely |
| `font-bold` on regular body copy | Bold is for KPI numbers and hero emphasis only |
| Multiple colored CTAs on one screen | One blue CTA per view. All others are ghost/text links |
