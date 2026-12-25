# Design System

Minimal, flat, Apple-inspired portfolio. Left-aligned type, generous
whitespace — no cards, no decorative fills, no pills on the homepage.

## Principles

- **Flat over contained.** Sections are separated by whitespace alone. Borders,
  fills, and card padding are avoided on content groupings.
- **Type does the work.** Hierarchy comes from size and weight alone: display
  name, semibold section headings, muted body and meta. Links are plain text
  with underlines on hover or when active.
- **Quiet interaction.** Hover underlines, press-down scale on the theme
  toggle, and a single hero entrance; no lifts, no scroll-linked motion, no
  overlays.
- **System-first type.** `-apple-system` leads the font stack with Inter as the
  webfont fallback, tight tracking on headings only.

## Tokens (`src/styles/globals.css`, `src/styles/local.css`)

- `--radius: 1.25rem`; `sm`/`md`/`lg` derive from it. Tailwind's fixed
  `rounded-3xl` (1.5rem) is used for large media; `rounded-full` for the
  theme toggle hit area and the remaining post-page pills.
- Colors are oklch pairs for light/dark: `background`, `foreground`, `muted`,
  `muted-foreground`, `border`, `ring`. GitHub contribution greens live in
  `--github-0`…`--github-4` with dark variants.
- `::selection` is inverted (foreground fill, background text).
- `body` is `antialiased` with a 200ms theme transition.

## Typography

| Use | Style |
|-----|-------|
| Page/display titles | `text-4xl sm:text-5xl` (detail: `text-3xl sm:text-4xl`), semibold, `tracking-tight`, `text-balance` |
| Section headings | `text-lg`, semibold, `tracking-tight` |
| Body | Base/`text-lg` relaxed on hero; `text-sm` relaxed for meta and descriptions |
| Meta | `text-sm text-muted-foreground`; secondary text uses `muted-foreground/80` |

## Layout & Spacing

- Content column: `max-w-2xl`, `px-6 sm:px-8`, page margins `my-24`.
- Home hero sits `mt-16` below the header; home sections use `mt-20 space-y-16`.
- Blog list rows use `space-y-10`; post article starts `mt-10` with `mt-10`
  blocks (image, prose) inside.
- Header is static and minimal: inline nav links on the left, a borderless
  theme toggle on the right, no site title, no divider. The current page is
  underlined. A Home link is always present — prepended when the CMS menu
  lacks one.

## Patterns

- **Hero** (`src/pages/index.astro`): left-aligned display name, role line,
  short bio, and a plain text links row (email, GitHub, LinkedIn). The only
  place using the `fade-up` entrance (staggered, honors reduced-motion).
- **Text links:** nav and contact links are `text-sm` muted text that turns
  foreground on hover. The current nav page stays underlined; contact links
  underline on hover.
- **Tech stack:** a single comma-separated text line under the section
  heading — no tags.
- **Home featured work:** `Projects` then `Engagements` sections above Recent
  Activity — `featured` entries only, capped at five each, with a muted "View
  more" link to the full list. Rows are minimal: title plus repo/site icon
  links for projects, title alone for engagements. Empty sections render
  nothing.
- **Blog list:** flat rows — the whole row links, with a subtle hover wash
  instead of an underline. Date, `text-xl` title, two-line excerpt. No
  dividers, no static fills.
- **Projects list:** divided rows — the whole row links to the case study via
  a stretched title link, with repo/site icon links floating above it at
  right and a muted excerpt below. Hover wash, no dates, no static fills.
- **Detail pages (post, project, engagement):** pill back-link, `text-3xl
  sm:text-4xl` title, read-time/date line (`Updated …` tooltip on hover when
  revised), term pills, `rounded-3xl` featured image on posts,
  `.emdash-prose` body in system serif at 18px (token-driven, follows dark
  mode). The only pages still using pills.
- **Activity graph:** borderless section; contribution cells use `rounded-[4px]`.
- **Header:** inline nav links plus a borderless circular theme toggle with
  press-down scale.

## Deliberately Avoided

Card containers of any kind (border + fill + padding groupings), decorative
background fills, gradients, glow/shadows on surfaces, icon grids, bento
layouts, all-caps kickers, and scroll-in animation beyond the hero.
