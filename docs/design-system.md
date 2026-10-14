# Design system: Ledger precise

The interface is for people who sign off money. It has to read like a well-kept ledger: quiet surfaces, one ink, amounts that line up, and colour only where it says something about state. Every number on screen can be followed to the journal that produced it.

The tokens live in code, not in this document: `web/src/styles/tokens.css` defines them for Tailwind CSS v4 (`@theme`), `web/src/theme/tokens.ts` mirrors them for TypeScript (charts, contrast checks), and `web/src/theme/tokens.test.ts` fails if the two disagree or if a text pairing drops below its contrast floor.

## Principles

1. **Traceable numbers.** An amount links to its journal, a journal to its source (payment, settlement batch, statement line, exception), and a match shows the reasons it was proposed
2. **State is never colour alone.** Matched, suggested, exception and unmatched each have an icon and a label; colour is the third signal
3. **Amounts are columns.** Tabular numerals, right aligned, never wrapped. References (journal numbers, batch ids, transaction ids, virtual account numbers) are monospace so they can be read and compared character by character
4. **One ink on paper.** Navy carries text, primary actions and the sidebar; status hues appear only on status

## Colour tokens

| Token | Hex | Tailwind | Role |
|---|---|---|---|
| ink | `#0b2545` | `text-ink`, `bg-ink` | Primary text, primary buttons, sidebar, focus ring |
| ink-raised | `#13355f` | `bg-ink-raised` | Primary button hover, brand mark tile |
| ink-muted | `#4b5d73` | `text-ink-muted` | Secondary text, labels, table headers |
| ink-subtle | `#5d6d82` | `text-ink-subtle` | Captions, timestamps, request ids |
| paper | `#f7f9fc` | `bg-paper` | Page background, row hover |
| surface | `#ffffff` | `bg-surface` | Cards, tables, inputs |
| sunken | `#eef2f7` | `bg-sunken` | Table header band, segmented control track, loading skeletons |
| line | `#dbe2ea` | `border-line` | Hairline borders, row dividers, chart grid |
| line-strong | `#7d8da2` | `border-line-strong` | Form control borders, chart baseline |
| mint | `#0f9d7a` | `text-mint` | Matched: icons and marks only |
| mint-soft | `#e3f4ef` | `bg-mint-soft` | Matched badge background |
| amber | `#c27c0e` | `text-amber` | Suggested, waiting for a decision: icons and marks only |
| amber-soft | `#fbf1df` | `bg-amber-soft` | Suggested badge background |
| red | `#c0362c` | `text-red` | Exception state, errors, destructive action text |
| red-soft | `#fbe9e7` | `bg-red-soft` | Exception badge and inline error background |
| navy-soft | `#e6ecf4` | `bg-navy-soft` | Selected row, active segment count, meter track |
| sidebar-text | `#ffffff` | `text-sidebar-text` | Sidebar labels |
| sidebar-muted | `#a9b8cc` | `text-sidebar-muted` | Sidebar section titles and secondary text |
| chart-1 | `#16416f` | `bg-chart-1` | Cash at the bank; darkest ageing step |
| chart-2 | `#3f74b8` | `bg-chart-2` | Cash in transit; effective fee rate bars |
| chart-3 | `#8fb3e3` | `bg-chart-3` | Owed by providers |
| heat-1, heat-2 | `#eef3fa`, `#c9daf1` | `bg-heat-1`, `bg-heat-2` | The two lightest steps of the ageing heat ramp, which continues through chart-3, chart-2 and chart-1 |

The chart colours are one blue ramp, light to dark, so the cash series read as an ordered set (owed, in transit, at the bank) and never compete with the status hues. Text on an ageing heat cell is white or ink, whichever contrasts more (`textOn`).

## Typography

- **Inter Variable** for everything, bundled through `@fontsource-variable/inter` so nothing loads from the network, with the `cv11` and `ss01` features for a single-storey "a" and open digits
- **JetBrains Mono Variable** for references, through the `.ref` class (0.78 rem, tight tracking)
- **`.num`** for every amount and count: `font-variant-numeric: tabular-nums`, right aligned, no wrapping. `Amount` renders rupiah as `Rp 1.250.000` with Indonesian grouping; compact chart labels use `Rp 292,4 jt`
- Sizes come from Tailwind's scale plus two tokens: `text-table` (13 px on a 20 px line) for dense tables and `text-label` (12 px on 16 px) for column headers and field labels. Page titles are 20 px on small screens and 24 px from the `sm` breakpoint; card titles 14 px semibold; KPI values 20 px semibold

## Spacing, radii and elevation

- Spacing follows a 4 px unit (`SPACING_UNIT_PX` in `tokens.ts`, Tailwind's default scale). Card headers pad 16 px by 12 px, table cells 12 px by 8 px with 16 px at the row ends, sections sit 20 px apart
- Radii: `rounded-sm` 4 px (badges, small marks), `rounded-md` 6 px (buttons, inputs, segments), `rounded-lg` 8 px (cards, panels)
- Elevation: `shadow-card` is two faint navy shadows for resting cards; `shadow-panel` lifts tooltips and floating panels. Nothing else casts a shadow

## Components

| Component | File | Use |
|---|---|---|
| `Button` | `components/ui/button.tsx` | Primary (ink), secondary (outlined), ghost and danger variants; an icon slot; disabled states keep their shape |
| `Amount` | `components/ui/amount.tsx` | Rupiah with tabular numerals, an optional sign, and strong or muted emphasis; a missing value renders as a hyphen |
| `StatusBadge`, `StateIcon` | `components/ui/status-badge.tsx` | Line and exception states as icon plus label on the soft status background |
| `ConfidenceMeter` | `components/ui/confidence-meter.tsx` | A native `<meter>` for assistive technology plus a visual bar and the percentage |
| `Card`, `PageHeader`, `KpiTile` | `components/ui/` | Page structure: a titled surface, the page title with its description and actions, a headline figure with context |
| `Segmented` | `components/ui/segmented.tsx` | Filter tabs with counts (`role="tablist"`) |
| `Table` | `components/ui/table.tsx` | Dense tables with a sunken header band, `scope="col"` headers and selectable rows |
| `Input`, `Select`, `TextArea`, `FieldLabel`, `Ref` | `components/ui/fields.tsx` | Native form controls with a 3:1 border, and the monospace reference chip |
| `LoadingRows`, `EmptyState`, `ErrorState`, `InlineError` | `components/ui/states.tsx` | Every query has a loading, empty and error state; errors show the request id from the API envelope |
| `PostingsTable` | `components/ledger/postings-table.tsx` | Debit and credit columns with a total row and a "debits equal credits" check |
| `AppShell`, `Sidebar`, `BrandMark` | `components/layout/` | Navy sidebar with the exception count, the demo clock and the version |

## Charts

The cash position is a stacked column chart drawn as SVG at the measured container width, with a legend, a hairline grid, a tooltip per day, a keyboard-focusable hit target per column and a "Show table" view with the same figures. The fee analysis is a bullet chart: a bar for the effective rate and a tick for the contracted rate, with the table below it. Neither uses a second axis.

## Accessibility

Contrast ratios computed from the tokens with the WCAG 2 formula (`contrastRatio` in `tokens.ts`):

| Pair | Ratio | Floor enforced by `tokens.test.ts` |
|---|---|---|
| ink on paper | 14.59 | 7 |
| ink-muted on paper | 6.40 | 4.5 |
| ink-subtle on surface | 5.28 | 4.5 |
| red on surface | 5.52 | 4.5 on paper |
| red on red-soft | 4.71 | 4.5 |
| sidebar-muted on ink | 7.63 | 4.5 |
| mint on surface | 3.43 | at least 3 and below 4.5, so mint is never used for text |
| amber on surface | 3.40 | at least 3 and below 4.5, so amber is never used for text |
| line-strong on surface | 3.39 | 3 |

- Keyboard: every action is a native button, link or form control; `:focus-visible` draws a 2 px ink outline offset by 2 px
- Motion: pulses and transitions are wrapped in Tailwind's `motion-safe:` variant, so a reduced-motion setting turns them off
- Structure: one `h1` per page, labelled filters, `aria-live` on loading states, `role="alert"` on errors, tooltips that duplicate data already in the table view
- Layout: the Playwright smoke run checks that no page scrolls horizontally at 390 by 844

## Why these choices

Finance users compare numbers across rows and screens, so alignment and monospace references matter more than decoration. Status colour is kept to three hues with soft backgrounds so an exceptions inbox full of red does not become noise, and because mint and amber cannot reach text contrast on white they are confined to icons beside a label. A single navy ink keeps the product calm and makes the few coloured elements meaningful. Bundled fonts keep the screenshots and the running app identical offline.
