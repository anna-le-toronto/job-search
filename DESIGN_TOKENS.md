# Design Tokens — Rorra System
> Derived from reverse-engineering rorra.com. One typeface, one blue, white cards on a gray canvas.
> The premium comes from what you leave out.

---

## 1. Semantic Colors

### Base Palette (the only colors that exist)

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#f4f4f4` | Page canvas — always the outermost background |
| `--panel` | `#ffffff` | Card surfaces, nav capsule, modal backgrounds |
| `--panel-2` | `#f4f4f4` | Subtle fills inside panels (e.g., FAQ bg, hover fills) |
| `--panel-3` | `#eeeeee` | Chip backgrounds, thumbnail tracks, skeleton loaders |
| `--fg` | `#0a102a` | Primary text — dark navy, all headings and body |
| `--muted` | `#7a8199` | Secondary text, labels, metadata, placeholder |
| `--line` | `#e8e8e8` | Borders, hairline dividers, table rows |
| `--accent` | `#3863f6` | Primary action: CTA buttons, active states, links, icon tint |
| `--accent-hover` | `#3c6ae0` | CTA hover state only |
| `--accent-subtle` | `#e8effe` | Accent tint for selected radio cards, info banners |
| `--brand` | `#0a102a` | Dark navy fill: hero section, footer, high-authority blocks |

### Semantic Status Colors

| Token | Hex | Use |
|---|---|---|
| `--good` | `#1a7a4a` | Positive signal: apply-now, high scores |
| `--good-subtle` | `#e8f2ec` | Good tint background |
| `--mid` | `#b87000` | Warning/neutral: verify-first, mid scores |
| `--mid-subtle` | `#fdf6e8` | Mid tint background |
| `--bad` | `#c44040` | Negative: skip decisions, rejected |
| `--bad-subtle` | `#fce8e8` | Bad tint background |

### Color Rules
- `--accent` (`#3863f6`) is the **only saturated color** on white/gray surfaces. Nothing else competes.
- `--brand` (`#0a102a`) appears in exactly two places: the hero/header block and the footer. It's a bookend, not a body color.
- Never use `--good`, `--mid`, or `--bad` for UI chrome — only for data-driven semantic states.
- No gradients. No shadows with color. No tinted backgrounds except the subtle variants above.

---

## 2. Spacing Scale

Base unit: **8px**. Every spacing value is a multiple of 4 or 8.

| Token | Value | Use |
|---|---|---|
| `--space-1` | `4px` | Micro: icon-to-label gap, badge inner padding |
| `--space-2` | `8px` | Tight: between inline trust items, between chips |
| `--space-3` | `12px` | Small: between grouped form controls |
| `--space-4` | `16px` | Default: between sub-elements within a section |
| `--space-5` | `20px` | Comfortable: list item gap, sub-section spacing |
| `--space-6` | `24px` | Card inner padding (horizontal) |
| `--space-7` | `28px` | Card inner padding (vertical top/bottom) |
| `--space-8` | `32px` | Between major groups within a section |
| `--space-10` | `40px` | Standard horizontal page padding |
| `--space-12` | `48px` | Section top padding |
| `--space-14` | `56px` | Section bottom padding (standard) |
| `--space-20` | `80px` | Section bottom padding (sell sections — extra breath) |
| `--space-24` | `96px` | Max section bottom padding (before major transitions) |

---

## 3. Radius Scale

Rorra uses generous radius throughout. The direction is: **softer = more premium**.

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | `6px` | Small chips, badges, table cells |
| `--radius-md` | `12px` | Accordion rows, small cards |
| `--radius-lg` | `16px` | Standard cards (job cards, stat tiles, photo cards) |
| `--radius-xl` | `20px` | Feature cards, comparison cards |
| `--radius-2xl` | `24px` | Hero section card, large panel blocks |
| `--radius-full` | `9999px` | All pill CTAs, nav capsule, filter chips, badges |

**Radius Rules:**
- The nav capsule = `--radius-full`
- CTA buttons = always `--radius-full`. Never square or lightly rounded.
- Job cards, stat tiles = `--radius-lg` (16px)
- Section hero blocks (navy, brand bg) = `--radius-2xl` (24px) — so page bg peeks through
- Never mix radius within the same component family (all cards the same, all pills the same)

---

## 4. Shadow Scale

One shadow used consistently, at different opacities for depth layering.

| Token | Value | Use |
|---|---|---|
| `--shadow-none` | `none` | Most cards — shadows are minimal |
| `--shadow-card` | `0 1px 3px rgba(0,0,0,0.06)` | Standard card lift |
| `--shadow-float` | `0 2px 12px rgba(0,0,0,0.08)` | Floating elements (nav capsule, sticky CTA) |
| `--shadow-modal` | `0 8px 32px rgba(0,0,0,0.12)` | Modals, drawers only |

**Shadow Rules:**
- Most content cards use `--shadow-card` or no shadow at all — the border carries the weight
- Never use colored shadows
- Never use `box-shadow` with spread > 4px on content cards
- The nav capsule uses `--shadow-float` to separate from page without being dramatic

---

## 5. Typography Scale

Single typeface: **Instrument Sans**. All sizing in `px`, specified as `rem` in CSS for accessibility.

### Size Scale

| Token | px | rem | Use |
|---|---|---|---|
| `--text-2xs` | `10px` | `0.625rem` | Micro labels, uppercase tracking labels |
| `--text-xs` | `12px` | `0.75rem` | Pill labels, legal text, timestamps |
| `--text-sm` | `13px` | `0.8125rem` | Secondary body, metadata, badge text |
| `--text-base` | `14px` | `0.875rem` | Primary body copy (app default) |
| `--text-md` | `16px` | `1rem` | CTA button labels, prominent body |
| `--text-lg` | `20px` | `1.25rem` | Small subheads, card titles |
| `--text-xl` | `24px` | `1.5rem` | Section subheads |
| `--text-2xl` | `28px` | `1.75rem` | Section heads (md screens) |
| `--text-3xl` | `34px` | `2.125rem` | Product/page title |
| `--text-4xl` | `40px` | `2.5rem` | Hero headline, section hero heads |

### Weight Scale

| Token | Value | Use |
|---|---|---|
| `--weight-normal` | `400` | Body copy, secondary labels |
| `--weight-medium` | `500` | Buttons, nav links, section subheads |
| `--weight-semibold` | `600` | Card titles, data numbers |
| `--weight-bold` | `700` | Hero emphasis words, KPI numbers |

### Line Height Scale

| Token | Value | Use |
|---|---|---|
| `--leading-tight` | `1.1` | Large display headlines only |
| `--leading-snug` | `1.25` | Section subheads |
| `--leading-normal` | `1.4` | Card titles |
| `--leading-relaxed` | `1.6` | Body copy — always |

### Letter Spacing

| Token | Value | Use |
|---|---|---|
| `--tracking-normal` | `0` | All body text and headings |
| `--tracking-wide` | `0.08em` | Uppercase section eyebrows |
| `--tracking-wider` | `0.12em` | Micro uppercase labels (e.g., "TODAY'S ACTIONS") |
| `--tracking-widest` | `0.14em` | Smallest labels in the app |

**Typography Rules:**
- Never use tracking on text larger than 14px
- Mixed-weight headlines: regular weight for the first line, bold for the name/key word. This is intentional emphasis.
- Text alignment: left-align all data and structure. Center-align only for benefit/marketing sections (3-column cards).
- Uppercase labels only at `--text-2xs` or `--text-xs` — never uppercase at `--text-base` or above.

---

## 6. Container Widths

| Token | Value | Use |
|---|---|---|
| `--container-sm` | `640px` | Narrow content: modals, auth flows |
| `--container-md` | `768px` | Centered article-style content |
| `--container-lg` | `1024px` | Standard dashboard column |
| `--container-xl` | `1280px` | Wide dashboard, full-width sections |
| `--container-max` | `1312px` | Max page width (matches Rorra's observed max) |

**Container Rules:**
- Main page content: `max-width: var(--container-xl)` centered with `padding: 0 var(--space-10)`
- On mobile (`< 768px`): `padding: 0 var(--space-4)` (16px)
- Never stretch content to 100vw on desktop without border-radius framing

---

## 7. Section Spacing

How sections breathe relative to each other.

| Pattern | Top | Bottom | When |
|---|---|---|---|
| Standard section | `48px` | `56px` | Default between sections |
| Sell section | `48px` | `80px` | After a key conversion moment — extra pause |
| Hero / brand block | `0` (no top — starts page) | `0` (no gap — adjacent content flows) | First section |
| FAQ / info section | `48px` | `48px` | Utility sections |
| Footer | `50px` | `50px` | Always consistent |

**Section Spacing Rules:**
- Never use `<hr>` or divider lines between sections — whitespace does this job
- Only one section should have a different background (`--panel-2` / `#f4f4f4`) — use it for the FAQ/info utility section, never for sell sections
- The brand/navy block is a design object with `--radius-2xl` — it should feel like a card placed on the canvas, not a banner

---

## 8. Card Padding Rules

| Card type | Padding |
|---|---|
| Stat tile / small info card | `10px 12px` (mobile) → `10px 16px` (md) |
| Job card / feature card | `16px` (mobile) → `20px` (md) |
| Large section card | `24px` (mobile) → `30px 36px` (md) |
| Hero brand block | `20px 24px` (mobile) → `32px 40px` (md) |
| Modal / drawer | `24px` |
| Inline badge / chip | `2px 8px` (vertical 2px, horizontal 8px) |
| Pill CTA button | `10px 20px` |

---

## 9. Responsive Breakpoints

Matches Tailwind defaults, aligned to Rorra's observed mobile-first behavior.

| Breakpoint | Width | Prefix | Behavior |
|---|---|---|---|
| Default | `< 640px` | (none) | Single column, 16px margins |
| `sm` | `≥ 640px` | `sm:` | Still single-col, slight spacing increase |
| `md` | `≥ 768px` | `md:` | **Primary breakpoint**: nav switches, 2-col layouts activate |
| `lg` | `≥ 1024px` | `lg:` | Full desktop layout, 3-col sections |
| `xl` | `≥ 1280px` | `xl:` | Max container width locks |

**Mobile-First Rules:**
- Design for `< 768px` first, then layer in `md:` overrides
- The nav capsule on mobile becomes hamburger + CTA only
- Product detail block: single column on mobile (image top, info bottom), 50/50 on `md:`
- Stat tiles: 2-col grid on mobile, 6-col on `md:`

---

## 10. Interaction Timing

| Token | Value | Use |
|---|---|---|
| `--duration-instant` | `100ms` | Button press feedback, checkbox |
| `--duration-fast` | `150ms` | Color transitions, border changes |
| `--duration-normal` | `200ms` | Hover states, accordion open |
| `--duration-slow` | `300ms` | Dropdown reveal, card expand |
| `--duration-reveal` | `500ms` | Section fade-in on scroll |
| `--ease-default` | `ease` | All standard transitions |
| `--ease-out` | `ease-out` | Elements entering the screen |
| `--ease-in-out` | `ease-in-out` | Elements that transition both in and out |

---

## 11. Hover Behavior

| Element | Hover change |
|---|---|
| CTA button (filled blue) | `background: #3c6ae0` (`--accent-hover`) — 150ms |
| Ghost pill button | `background: #f4f4f4` (`--panel-2`) — 150ms |
| Nav link | `background: #f4f4f4` — 150ms |
| Job card / stat tile | `border-color: #d0d0d0` — 150ms, no shadow change |
| Text link | `color: #3c6ae0`, underline — 150ms |
| Icon button | `opacity: 0.7` — 100ms |
| Accordion row | `background: #fafafa` — 150ms |

**Hover Rules:**
- Never move or translate elements on hover (no lift transform on cards)
- Never change `box-shadow` on hover for content cards — border color change only
- CTA button hover = color darkens by ~10%, no scale, no shadow
- Cursor: `pointer` on all interactive elements, including accordion headers

---

## 12. Border Usage Rules

| Use case | Border style |
|---|---|
| Content cards | `1px solid #e8e8e8` (`--line`) |
| Active/selected card | `1px solid #3863f6` (`--accent`) + optional `ring-1 ring-[#3863f6]/20` |
| Pill CTA (ghost variant) | `1.5px solid` with matching text color |
| Dividers within cards | `1px solid #e8e8e8` — only horizontal |
| Table rows | `1px solid #e8e8e8` — bottom only |
| Focus ring | `2px solid #3863f6`, `outline-offset: 2px` |
| Nav capsule | `1px solid #e8e8e8` on white bg — subtle container |

**Border Rules:**
- Never use border-top + border-bottom on the same element — use padding instead
- No decorative borders, only structural (dividers between logical groups)
- The "selected" state for any card uses BOTH `border-color: --accent` AND a faint ring — the ring at `/20` opacity adds glow without harshness
- Inputs and selects: `1px solid #e8e8e8`, focus → `1px solid #3863f6`

---

## Summary: The 10 Laws of This System

1. **One blue.** `#3863f6` is the only action color. It appears nowhere decoratively.
2. **White cards on gray canvas.** Always. Never gray cards on white, never white on white.
3. **Pills everywhere.** CTAs, filters, badges, nav — all `border-radius: 9999px`. Squares are for tables.
4. **Breathing room is structural.** 50px section padding is not generous — it's minimum. Sell sections need 80px.
5. **Navy = authority.** `#0a102a` fills only hero and footer. If you use it mid-page, it loses its weight.
6. **No shadows as borders.** Borders define cards, shadows float them. Don't conflate.
7. **Instrument Sans, nothing else.** Weight variation inside one family is richer than two families.
8. **Uppercase only at 12px and below.** Tracked uppercase is a label pattern, not a heading pattern.
9. **Hover = color, not movement.** No transforms, no scale, no lifts.
10. **Leave it out.** Every element you don't add is whitespace that makes the elements you kept look intentional.
