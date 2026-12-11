# Rozmarra redesign brief — "warm editorial calm"

Read this whole file before changing anything. It replaces the current look (stock shadcn: neutral greys, system font, 10px radius, border lines under the header and above the tabs, emoji category chips). That stock look is why the app reads as "AI-generated".

## 1. Direction

Rozmarra should feel like a well-made paper khata turned into a calm, expensive app: **warm paper, bahi red, one turmeric (haldi) accent, big serif numbers, quiet motion.**

What to borrow, from apps known for their design:

- **Copilot Money** (Apple Design Award finalist): calm and data-first. The number is the hero and there's no chrome noise.
- **Revolut:** restraint. Near-black ink does the structural work and colour is a rare accent. Pill buttons, a medium weight instead of shouting bold, no drop-shadow soup.
- **CRED:** a strong personality for Indian users, including a serif for headings. Premium means *deciding*, not decorating.
- **Apple Wallet / iOS Settings:** grouped inset lists, generous tap targets, sticky section headers.

**Rule of thumb:** every screen has exactly one hero (usually a number), everything else is quiet, and colour means something.

## 2. Tokens (replace the shadcn defaults in `app/globals.css`)

### Colour

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F7F4EE` | App background (warm, not white) |
| `--surface` | `#FFFDF9` | Cards, sheets, inputs |
| `--sunk` | `#EDE8DE` | Pressed states, inactive chips, input wells |
| `--line` | ink at 8% | Hairlines only (1px). Never a grey border box |
| `--ink` | `#1C1917` | Text, focus ring, quiet buttons |
| `--ink-2` | `#6B6560` | Secondary text |
| `--ink-3` | `#958E87` | Decoration only: too faint for text |
| `--brand` | `#8A1C1C` | Bahi red. Logo, Samjho / Save, active tab, selected tile or chip. Never an error |
| `--gold` | `#E9A820` | Haldi. 3px underline under the totals, outline of a card without a price, the save tick. Only dark text on it, never text in it on paper |
| `--up` | `#B4532A` | Spending went up (terracotta, not alarm red) |
| `--down` | `#2F7A4D` | Spending went down |
| `--danger` | `#B54708` | Errors and deleting: burnt orange, because red is the brand. Errors always have an icon (`FieldError`) |

- Map the shadcn variables onto these (`--background: var(--paper)`, `--card: var(--surface)`, `--primary: var(--brand)`, `--border: var(--line)`, `--muted: var(--sunk)`, `--muted-foreground: var(--ink-2)`, `--foreground: var(--ink)`, `--radius: 1rem`), so existing components inherit the look.
- **One palette:** bahi-khata, light and dark (`:root[data-theme="dark"]` in `app/globals.css`), with no colour picker. Components only use tokens; `lib/brand.test.ts` checks the contrast of every pair in use.
- **Category icons:** one style everywhere: an ink line icon with nothing behind it.
- **Category colours:** give each built-in category one muted tint, used only for its Insights bar. Use one palette with no neon: forest, clay, ochre, slate-blue, plum, teal, sand, rose, olive, stone, ink.

### Type

Load with `next/font/google`. This is built into Next.js, not a new npm package, so it's approved.

- **Display and numbers: `Instrument Serif`** (400, plus italic for one-word emphasis). Use it for big amounts, screen titles and day/month totals. This single choice removes most of the "generic" feeling.
- **UI and body: `Instrument Sans`** (400/500/600). Don't use Inter, and don't use the system font as the brand face.
- Set `font-variant-numeric: tabular-nums` on every amount in a list or table.
- Scale (px): 12 · 13 · 15 · 17 · 20 · 28 · 40 · 56. Body text is 15–17. Line height 1.0 for display, 1.45 for body.
- Section eyebrows: 12px, weight 600, uppercase, letter-spacing 0.08em, `--ink-3`. Use sparingly.
- The ₹ sign before a big amount is 0.55em, `--ink-3`, top-aligned. The digits are the hero, not the symbol.

### Space, shape, depth

- 4pt grid. Screen padding 20px. Between sections 32px, within a group 12px, label to field 6px. The space around a group must be clearly bigger than the space inside it.
- Radius: cards and sheets 20px, list groups 18px, inputs 14px, buttons and chips fully round (pill).
- **No shadows on cards.** Separate with `--surface` on `--paper` plus hairlines. Only floating things get a shadow: the tab bar, sheets and toasts, using `0 10px 30px -12px rgba(20,32,26,0.28)`.
- No border line under the header or above the tab bar. Remove both.

### Motion

- Easings: `--ease-out: cubic-bezier(0.22,1,0.36,1)`; `--ease-spring: linear(0, 0.36 9%, 0.81 20%, 1.03 30%, 1.07 38%, 1.02 52%, 0.99 66%, 1)`.
- Durations: press 120ms, state change 220ms, enter 360ms, list stagger 30ms per row (cap at 8 rows).
- **Press:** every tappable item scales to 0.97 on `:active` with the press duration. That's the single biggest "feels expensive" fix.
- **Screen enter:** content fades in plus `translateY(8px)` to 0, 360ms `--ease-out`, with sections staggered.
- **Numbers:** totals on Insights count up from 0 over 600ms on first view. The Add amount's digits rise in (`translateY(30%)`, opacity 0 to 1, 160ms) as they're typed.
- **Bars:** grow from 0 width with the spring, staggered.
- Everything respects `prefers-reduced-motion` (turn it off, no partial motion). No infinite animations, no bounce on things that aren't physical.
- Optional `navigator.vibrate(8)` on Save, inside try/catch.

## 3. Screen by screen

### App shell

- Header: no border, on paper. Space name in Instrument Serif 22px, left. Settings is a 44px round button with the icon on `--sunk`.
- **Tab bar:** a floating pill, inset 12px from the sides and 12px plus the safe area from the bottom, `--surface` at 92% with backdrop blur and the floating shadow. Three tabs, each with an icon and a 12px label (labels stay, per CLAUDE.md). The active tab gets a `--brand` pill behind it with paper-coloured icon and label, and that pill **slides** between tabs (one absolutely positioned indicator, transform with `--ease-spring`). Inactive tabs use `--ink-3`. Height 64px.
- Page bottom padding must clear the floating bar.

### Add (the hero screen; spend the most care here)

1. **Amount:** a huge Instrument Serif amount, 56px, left-aligned with a small ₹, and a blinking 2px `--brand` caret. Placeholder "0" in `--ink-3`. No underline or input box; the amount *is* the screen. Use Indian digit grouping while typing (1,24,500).
2. **Category grid:** replace the emoji chips with **icon tiles**: a 3-column grid of 76px-tall tiles, each with a 36px round tinted icon (lucide) and a 13px label below. Selected: `--brand` background, paper text, icon tile inverted, with a spring scale-in. The most-used 6 sit on top and the rest sit behind "More ▾". Emoji can stay as the fallback for custom categories only.
3. **Meta row:** date, payment mode and note as one horizontal row of small quiet pills (`--sunk`, 36px tall, 13px). The selected one is white on `--brand`.
4. **Items:** a collapsed row, "+ Items add karo", with a chevron. When open, show the item grid as surface cards with stepper pills.
5. **Save:** a full-width 56px `--brand` pill fixed above the tab bar (`SaveBar`). The page leaves the bar's height free at the end, so nothing stays hidden behind it (`e2e/add.spec.ts`). Disabled is `--sunk` with `--ink-2` text, and the reason is written above it. On success, the button briefly becomes "✓ Added" with a gold coin dot that pops (spring), then resets. The toast still offers Undo.

### History

- Month header: the month in Instrument Serif 28px, and the total on the right in serif 28px, tabular.
- **Days:** a sticky day header (13px eyebrow style: "AAJ · ₹340"), then one `--surface` group with 18px radius holding that day's rows, separated by hairlines inset from the icon.
- **Row:** a 40px category icon tile, the title (first items or category) in 15px/500, a meta line in 13px `--ink-2` ("Abdus · 9:41 · UPI"), and the amount on the right in 17px tabular, ink. Amounts are **not** coloured. "Price missing" is a small clay text tag, not an orange box.
- Filter chips become one horizontal row of quiet pills under the month header.
- Rows stagger in on first load only.

### Insights

- **Hero:** an eyebrow ("DECEMBER"), the total in Instrument Serif 56px (counts up), and next to it a delta pill like "↑ 18% vs Nov" in `--up` or `--down` at 10% tint.
- The one-sentence summary right below in 17px, ink, with the category name in *Instrument Serif italic*.
- Fixed vs variable: one split bar (two segments, 10px tall, fully round) plus two numbers beneath. Tap to expand, as already built.
- **Categories:** rows with icon tile, name, amount and a thin 6px bar on `--sunk` filled with that category's colour, growing in with the spring.
- **Top items:** a numbered list (01, 02… in serif `--ink-3`).
- Month switcher: a segmented pill with `‹ Dec 2026 ›`, 44px.

### Settings

- iOS-style grouped inset lists on paper: `--surface` groups with 18px radius and hairline separators, 52px rows, a value on the right in `--ink-2`, and a chevron.
- The invite code is shown as big monospace-feel letters in a `--sunk` well, with Copy and WhatsApp as two pills.

### Login and welcome

- Full paper background. The logo mark (from `public/icons/icon.svg`) at 64px, then the headline in Instrument Serif 40px, two lines, left-aligned: "Roz ka hisaab, / *ab saaf*." The subtitle is in `--ink-2`.
- Google is a 56px `--ink` pill. Email is a text button below it. No blue anywhere.
- Welcome cards become surface cards in a vertical stack with an icon tile, title and one line; tapping one opens it.

### Toasts, sheets, empty states

- Toast: an `--ink` pill with paper text and the Undo action in `--gold`, floating above the tab bar.
- Sheets: 24px top radius, a grab handle, slide up with `--ease-out` 360ms, and the backdrop is `--ink` at 30%.
- Empty states: the logo mark outline in `--ink-3`, one serif line and one action. No stock illustrations.

## 4. Banned (these read as "AI-generated")

- Inter or system-ui as the brand font; pure white `#fff` backgrounds; neutral grey borders around everything.
- Emoji as UI icons (except custom categories); purple, blue or gradient buttons; glows.
- Shadow plus border plus rounded-2xl card soup; borders under headers or above tab bars.
- Everything centered; equal spacing everywhere; more than one accent colour per screen.
- Coloured amounts in lists; washed-out disabled colours; spinners where a skeleton fits.
- Decorative motion that delays a task. The Add flow must stay under 5 seconds.

## 5. How to work

1. Don't touch business logic, server actions, the database or i18n keys. This is a visual pass. New user-facing text goes in both `lib/i18n` files.
2. Order, **with a separate commit for each step:** tokens and fonts → shell and tab bar → Add → History → Insights → Settings → Login/Welcome → toasts, sheets and empty states.
3. After each step: typecheck, lint, tests and build; then **screenshot the screen at 390×844 before and after** and check it against this brief and the banned list. Check that touch targets are ≥ 48px and contrast is AA.
4. Keep performance: fonts as `display: swap` with the `latin` + `latin-ext` subsets only; animate only transform and opacity.
5. Stop after the tokens + shell step and show me screenshots before doing the rest.
