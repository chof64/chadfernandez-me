# Design System

Minimal, flat, Apple-inspired portfolio. Round shapes, generous whitespace, and
circular accents — no cards, no decorative fills.

## Principles

- **Flat over contained.** Sections are separated by whitespace alone. Borders,
  fills, and card padding are avoided on content groupings.
- **Round and spacious.** Circular portrait and toggles, pill links and tags,
  large radii on media, generous section rhythm, 8pt grid for layout with
  4pt steps for fine detail (pill padding, small gaps).
- **Quiet interaction.** Hover fills and underlines, press-down scale on
  buttons and pills, a menu overlay that materializes (fade + blur), and a
  header shadow that appears on scroll; no lifts or scroll-linked entrance
  and parallax motion.
- **System-first type.** `-apple-system` leads the font stack with Inter as the
  webfont fallback, tight tracking on headings only.

## Tokens (`src/styles/globals.css`, `src/styles/local.css`)

- `--radius: 1.25rem`; `sm`/`md`/`lg` derive from it. Tailwind's fixed
  `rounded-3xl` (1.5rem) is used for large media; `rounded-full` for pills,
  portrait, and the theme toggle.
- Colors are oklch pairs for light/dark: `background`, `foreground`, `muted`,
  `muted-foreground`, `border`, `ring`. GitHub contribution greens live in
  `--github-0`…`--github-4` with dark variants.
- `::selection` is inverted (foreground fill, background text).
- `body` is `antialiased` with a 200ms theme transition.

## Typography

| Use | Style |
|-----|-------|
| Page/display titles | `text-4xl sm:text-5xl` (post: `sm:text-[2.75rem]`), semibold, `tracking-tight`, `text-balance` |
| Section headings | `text-lg`, semibold, `tracking-tight` |
| Body | Base/`text-lg` relaxed on hero; `text-sm` relaxed for meta and descriptions |
| Meta | `text-sm text-muted-foreground`; secondary text uses `muted-foreground/80` |

## Layout & Spacing

- Content column: `max-w-2xl`, `px-6 sm:px-8`, page margins `my-24`.
- Home hero sits `mt-16` below the header; home sections use `mt-20 space-y-16`.
- Blog list rows use `space-y-10`; post article starts `mt-10` with `mt-10`
  blocks (image, prose) inside.
- Header is sticky and frosted with no permanent divider; a soft separation
  shadow fades in once content scrolls underneath (`is-scrolled`, toggled by
  a passive scroll listener). The fullscreen popover menu is offset to the
  header's exact height (`top-[3.75rem]`).
- `prefers-reduced-transparency` and `prefers-contrast: more` render the
  header and menu solid (high contrast adds a defined bottom border).

## Patterns

- **Hero** (`src/pages/index.astro`): centered circular portrait (`size-28`,
  `rounded-full`, hairline ring), display name, role line, short bio. The only
  place using the `fade-up` entrance (staggered, honors reduced-motion).
- **Pills:** skill tags, contact links, post terms, and the "← All posts" back
  link are all `rounded-full` hairline-bordered and transparent. Everything
  except post terms fills on hover.
- **Blog list:** flat rows — date, `text-xl` title with `group-hover:underline`,
  two-line excerpt. No dividers, no fills.
- **Post page:** pill back-link, display title, date/author line, term pills,
  `rounded-3xl` featured image, `.emdash-prose` body (token-driven, follows
  dark mode).
- **Activity graph:** borderless section; contribution cells use `rounded-[4px]`.
- **Header controls:** circular bordered theme toggle; existing pill "Menu"
  button opening the fullscreen overlay. Overlay links are semibold
  foreground for legibility over the blur.

## Deliberately Avoided

Card containers of any kind (border + fill + padding groupings), decorative
background fills, gradients, glow/shadows on surfaces, icon grids, bento
layouts, all-caps kickers, and scroll-in animation beyond the hero.
