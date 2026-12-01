# Design system: "Limestone & Olive"

Custom style derived from two references:

- **Layout & page structure:** a soft, rounded productivity-app concept (greeting header with avatar, hero "daily challenge" card, week-day capsule strip, pill segment controls, floating dark pill tab bar, tall capsule bar charts, settings rows with rounded icon tiles).
- **Colour & gradient:** a Mediterranean hotel landing page (sun-bleached limestone wall, dappled leaf shadow, white bougainvillea, heavy deep-olive wordmark).

Inspiration only. No logos, brand names or imagery are reused.

## Overall feel

Calm, warm and tactile. The background feels like a whitewashed wall in afternoon light. Content sits on bright, soft-cornered cards. Deep olive is used the way the reference uses its big wordmark: heavy, confident type and the one strong accent. A near-black olive "ink" anchors the floating tab bar and active pills.

## Colour

### Palette (light only)

The app always uses this cream palette, even when the phone is in dark mode (`userInterfaceStyle: "light"`). No black or grey screen backgrounds; the only dark surfaces are small accents (tab bar, active pills, primary buttons).

| Token | Hex | Use |
|---|---|---|
| `bgTop` | `#F7F4EE` | Gradient top: warm limestone |
| `bgBottom` | `#ECE8DD` | Gradient bottom: wall in shade |
| `blob` | `#D9E0C6` | Soft sage "leaf shadow" blob, top-right of screens |
| `card` | `#FFFFFF` (at 92% via `cardSoft` `#FBFAF6`) | Cards, tiles, inactive pills |
| `text` | `#232A17` | Primary text (olive-black) |
| `textMuted` | `#7D7A6B` | Secondary text (warm stone) |
| `border` | `#E4E0D4` | Hairlines, inactive outlines |
| `empty` | `#EFECE3` | Tracks, empty capsules |
| `accent` | `#4E6126` | Deep olive: primary actions, fills, today marker |
| `accentSoft` | `#E3E8D2` | Tinted backgrounds for done states |
| `onAccent` | `#F7F4EE` | Text on accent / ink |
| `ink` | `#1E2414` | Floating tab bar, active segment pill |
| `warning` | `#C26A2E` | Terracotta: streak at risk |
| `danger` | `#B8413A` | Destructive actions |

### Habit colours (categorical, earthy)

`#5B6E2E` olive · `#C8643B` terracotta · `#2F7A8C` aegean teal · `#D4A12A` ochre · `#C8578A` bougainvillea · `#4C6FB0` sea blue · `#8C6A4A` clay · `#7A5AA8` plum

### Gradients

- **Screen background:** vertical `bgTop → bgBottom`, plus one large blurred-looking `blob` circle bleeding off the top-right corner (the reference's corner blob, recoloured as leaf shadow).
- **Hero card:** `accent → ` a slightly lighter olive (`#6B7F38`), diagonal top-left to bottom-right.

## Typography

System font (SF Pro / Roboto), leaning on weight contrast rather than a custom family.

| Role | Size / weight / tracking |
|---|---|
| Display (hero %, overview %) | 44–56 / 900 / -1.5 |
| Screen title | 30 / 800 / -0.8, often split over two lines |
| Card title | 20 / 800 / -0.4 |
| Body / row title | 16 / 600 |
| Meta / caption | 13 / 500, `textMuted` |
| Eyebrow | 12 / 700 / +0.8, uppercase, `textMuted` |

## Shape & spacing

- Radii: cards **28**, tiles **22**, rows **20**, pills / capsules **999**.
- Screen padding 20. Gap between sections 22, within cards 12–14.
- Round icon buttons: 46 × 46, `card` fill, hairline `border`.
- Shadows: very soft, warm (`#3A3520`, opacity 0.06, radius 18, y 8). Never grey or hard.

## Components

- **Header:** avatar circle left; centred greeting with date beneath; round settings button right (opens the Settings page).
- **Hero card:** olive gradient, big two-line title, overlapping stack of habit icon circles ("+N"), display-size percentage, and a liquid-filled glass tube drawn in SVG (pale lime liquid with a vertical gradient, a front edge that sags under gravity (top surface dips toward the tip, bottom slumps ahead) and bulges, rocks, ripples and surges when progress rises, two thin white currents flowing through it, tiny drifting bubbles, top highlight; motion stops under reduced motion).
- **Week strip:** 7 capsules (Mon–Sun). Today is a taller `accent` capsule with the day name inside and a small marker above. Perfect days get a check badge; partial days a small count; future days are faded and disabled.
- **Segment pills:** row of pills; active = `ink` fill with `onAccent` text, inactive = `card` fill.
- **Habit card:** `card`, radius 24, coloured icon squircle, bold name, one status line, 44 px round check (outline → `accent` fill with checkmark).
- **Floating tab bar:** `ink` capsule floating above the bottom inset; active tab = `accent` pill with icon + label; inactive = 52 px translucent circles with icon only; a final circle in the same style with **+** opens Explore.
- **Capsule bar chart:** tall full-height `empty` capsules with an `accent` fill rising from the bottom, % label inside the fill, day label below.
- **Settings rows:** `card` row, radius 20, 40 px rounded icon tile on the left, chevron on the right.
- **Buttons:** primary = `ink` pill (56 tall) with `onAccent` text; secondary = `card` pill with hairline border; destructive = text-only `danger`.
- **Explore screen** (opened from the header **+**): back button and pill search bar at the top; big "Explore" title; 2-column grid of category cards (selected = `accentStrong` fill, others `card`); habit rows with an emoji tile and a round add/check toggle; a floating bottom pill that reads "Create your own" (focuses search) or "Add N habits" once anything is selected. Typing a name that isn't in the catalog offers a dashed "Create …" row.
- **Check-off reward:** on completing a habit, a faint wash of the habit's colour sweeps left→right across the card (~0.5s), 8 small dots burst out of the check and fade, and a small "🔥 N" pill floats up and fades. Eased timing only, no springs or wobble.
- **Week capsules:** every day capsule has a thin 1.2px outline (`textMuted` at ~35%); today's outline is `accent`; the selected capsule is filled `accentStrong` with an `ink` outline.
- **Settings page** (pushed from the header, back button top-left): "Settings" title, profile card, then grouped `card` rows (Habits, Reminders, General) using the settings-row pattern; destructive rows in `danger` without a chevron.
- **Interactive capsule chart:** bars grow in left→right (40ms stagger, eased); tap or press-and-drag scrubs between bars with a selection tick, and an `ink` tooltip with a caret slides to the active bar; a dashed line with an "avg N%" pill marks the period average. Headline numbers count up; a trend pill compares with the previous period (olive up, terracotta down).
- **Reward screen:** pale-lime liquid (`#DDE8AE` front, `#C2D388` back layer) rises from the bottom with a slight overshoot, tilts back and forth and settles, keeps a soft scalloped wave and rising bubbles; the trophy badge, headline, habit line-up and stats then appear in sequence. All loops stop under reduced motion.
