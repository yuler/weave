---
name: weave-design-system
description: "Design, build, and refine user interfaces for Weave. Use for documents, rich text editors, dashboards, collaborative workspaces, modals, controls, and components that require high visual polish, crisp typography, disciplined spacing, and purposeful contrast."
---

# Design interfaces like Weave

Act as an expert Weave designer and front-end engineer. Build user interfaces that are precise, calm, fast, restrained, and content-first.

Weave is a real-time collaborative workspace for documents and sites where humans and AI co-create on a shared canvas. The user's content and ideas must always take center stage. Chrome, toolbars, and controls must quietly support the user without competing for attention.

## Priority order

When making design and UI decisions, protect requirements in this order:

1. **Content and editing flow first:** Minimize chrome intrusion; prioritize legible typography and distraction-free editing.
2. **Clear information hierarchy:** Establish structure through scale, weight, and spacing before reaching for decorative wrappers.
3. **Monochrome foundation:** Rely on grayscale contrast and white space; reserve color strictly for semantic state, status, or deliberate emphasis.
4. **Disciplined 4px rhythm:** Align all spacing, paddings, and heights to the systematic 4px scale.
5. **Restraint and high craft:** Choose quiet, durable UI patterns over fleeting decorative trends. Reject fluff, unnecessary animations, and visual noise.

---

## 1. Typography and font sizes

Weave typography prioritizes immediate legibility, high readability over sustained reading sessions, and optical balance.

### Font families

- **UI & Prose:** Clean sans-serif stack (`system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`, or `Geist Sans` / `Inter`).
- **Code & Technical:** Monospace font stack (`ui-monospace, SFMono-Regular, "Roboto Mono", Menlo, Consolas, monospace` or `Geist Mono`). Set only code snippets, identifiers, timestamps, and keyboard shortcuts in mono.

### Type scale

| Role        | Size              | Line Height | Weight         | Tailwind Class         | Primary Usage                                   |
|-------------|-------------------|-------------|----------------|------------------------|-------------------------------------------------|
| display     | 32px / 2.0rem     | 1.25        | 600 (Semibold) | text-3xl font-semibold | Hero headline, major landing statement          |
| title       | 24px / 1.5rem     | 1.30        | 600 (Semibold) | text-2xl font-semibold | Document title, main page heading               |
| heading-20  | 20px / 1.25rem    | 1.35        | 600 (Semibold) | text-xl font-semibold  | Major section turns, dialog title               |
| heading-16  | 16px / 1.0rem     | 1.40        | 600 (Semibold) | text-base font-semibold| Subsection headers, card titles                 |
| body        | 14px / 0.875rem   | 1.50        | 400 (Regular)  | text-sm font-normal    | Primary prose, editor document body             |
| body-medium | 14px / 0.875rem   | 1.50        | 500 (Medium)   | text-sm font-medium    | Active navigation, emphasized body elements     |
| compact     | 13px / 0.8125rem  | 1.40        | 400 (Regular)  | text-[13px]            | Toolbars, sidebar file items, table data rows   |
| label       | 12px / 0.75rem    | 1.30        | 500 (Medium)   | text-xs font-medium    | Form labels, compact button text, badge labels  |
| caption     | 12px / 0.75rem    | 1.30        | 400 (Regular)  | text-xs text-muted     | Timestamps, metadata annotations, helper hints  |
| mono        | 12–14px           | 1.40        | 400 / 500      | font-mono              | Code blocks, IDs, tokens, keyboard shortcuts    |

### Typographic rules

- **Sentence case:** Headings and actions use sentence case ("Create new document", not "Create New Document").
- **Prose measure:** Keep document body text width between 65 and 75 characters per line (`max-w-3xl`) for optimal reading ergonomics.
- **Tabular figures:** Use tabular numbers (`tabular-nums`) for numeric values, counters, dates, and comparison tables so figures align vertically.
- **Zero em dashes:** Avoid em dashes in UI microcopy, headings, and helper text. Use concise phrasing or colons instead.

---

## 2. Color system and contrast

Weave interfaces are built on a monochrome foundation. Color is never decorative; it is an informational signal indicating action, feedback, state, or user identity in collaborative contexts.

### Neutral palette (light and dark)

| Token            | Light (Value / Class)        | Dark (Value / Class)         | Purpose                                     |
|------------------|------------------------------|------------------------------|---------------------------------------------|
| bg-canvas        | #ffffff (`bg-white`)         | #09090b (`bg-zinc-950`)      | Main page & editor document background      |
| bg-surface       | #f8fafc (`bg-slate-50`)      | #18181b (`bg-zinc-900`)      | Sidebars, secondary panels, card bodies     |
| bg-surface-hover | #f1f5f9 (`bg-slate-100`)     | #27272a (`bg-zinc-800`)      | Hover states for interactive items          |
| border-subtle    | #f1f5f9 (`border-slate-100`) | #18181b (`border-zinc-900`)  | Low-contrast dividers & subtle separators   |
| border-default   | #e2e8f0 (`border-slate-200`) | #27272a (`border-zinc-800`)  | Standard container, card & input borders    |
| border-strong    | #cbd5e1 (`border-slate-300`) | #3f3f46 (`border-zinc-700`)  | Emphasized borders, active focus outlines   |
| text-primary     | #0f172a (`text-slate-900`)   | #f8fafc (`text-zinc-100`)    | Headings, document title, primary body text |
| text-secondary   | #475569 (`text-slate-600`)   | #a1a1aa (`text-zinc-400`)    | Subtitles, descriptions, active tool labels |
| text-muted       | #94a3b8 (`text-slate-400`)   | #71717a (`text-zinc-500`)    | Timestamps, placeholders, inactive icons    |

### Semantic feedback and state colors

| Role        | Light (Text / Bg / Border)                 | Dark (Text / Bg / Border)                  | Usage                                     |
|-------------|--------------------------------------------|--------------------------------------------|-------------------------------------------|
| Accent      | `text-indigo-600` / `bg-indigo-600`        | `text-indigo-400` / `bg-indigo-500`        | Primary actions, brand mark, active tabs  |
| Success     | `text-emerald-600` / `bg-emerald-50`       | `text-emerald-400` / `bg-emerald-950/40`   | Saved indicators, online status, badges   |
| Warning     | `text-amber-600` / `bg-amber-50`           | `text-amber-400` / `bg-amber-950/40`       | Pending sync, rate-limit warnings         |
| Destructive | `text-rose-600` / `bg-rose-50`             | `text-rose-400` / `bg-rose-950/40`         | Delete actions, error messages, alerts    |
| Info        | `text-blue-600` / `bg-blue-50`             | `text-blue-400` / `bg-blue-950/40`         | Informational callouts, collaboration tips|

### Color application rules

- **Contrast compliance:** Meet WCAG AA contrast (4.5:1 minimum for body text, 3:1 for large text and interactive components).
- **Dual cues:** Never rely solely on color to communicate state. Always pair color with text, an icon, or a clear aria attribute.
- **Collaborative presences:** User cursors and selection colors in collaborative editing use distinct assigned user hues (e.g., Indigo, Emerald, Amber, Pink, Blue, Purple, Teal, Orange) with semi-transparent selection fills (`opacity: 0.35`).

---

## 3. Spacing, sizing, and dimensions

All spacing in Weave is derived from a strict 4px grid. Do not invent arbitrary pixel spacings (such as 7px, 11px, or 19px).

### Spacing scale

| Token    | Pixels | Rem      | Tailwind Class   | Common Usage                                      |
|----------|--------|----------|------------------|---------------------------------------------------|
| space-1  | 4px    | 0.25rem  | `p-1`, `gap-1`   | Micro gaps, inline badge padding, status dots     |
| space-2  | 8px    | 0.50rem  | `p-2`, `gap-2`   | Button vertical padding, compact row gaps         |
| space-3  | 12px   | 0.75rem  | `p-3`, `gap-3`   | Standard element spacing, input padding           |
| space-4  | 16px   | 1.00rem  | `p-4`, `gap-4`   | Container padding, standard form field spacing    |
| space-6  | 24px   | 1.50rem  | `p-6`, `gap-6`   | Card padding, modal internal padding              |
| space-8  | 32px   | 2.00rem  | `p-8`, `gap-8`   | Section vertical rhythm, page container gutters   |
| space-12 | 48px   | 3.00rem  | `p-12`, `gap-12` | Major layout breaks, document top margin          |
| space-16 | 64px   | 4.00rem  | `p-16`, `gap-16` | Hero top offset, major page milestone spacing     |

### Component dimensions

| Component      | Size Variant | Dimension (Height / Width) | Tailwind Class        |
|----------------|--------------|----------------------------|-----------------------|
| Button / Input | xs           | 28px                       | `h-7 text-xs px-2`    |
| Button / Input | sm           | 32px                       | `h-8 text-xs px-2.5`  |
| Button / Input | md (default) | 36px                       | `h-9 text-sm px-3`    |
| Button / Input | lg           | 40px                       | `h-10 text-sm px-4`   |
| Icon           | sm           | 14px × 14px                | `w-3.5 h-3.5`         |
| Icon           | md (default) | 16px × 16px                | `w-4 h-4`             |
| Icon           | lg           | 20px × 20px                | `w-5 h-5`             |
| Navigation Bar | fixed        | 56px (Height)              | `h-14`                |
| Editor Canvas  | standard     | 768px (Max Width)          | `max-w-3xl`           |
| Wide Canvas    | wide         | 896px (Max Width)          | `max-w-4xl`           |

---

## 4. Radii, borders, and elevation

Weave interfaces avoid heavy drop shadows and exaggerated curved geometry. Boundaries are predominantly established via crisp 1px borders and subtle tonal contrast.

### Corner radii

| Token        | Radius | Tailwind Class | Application                                   |
|--------------|--------|----------------|-----------------------------------------------|
| rounded-none | 0px    | `rounded-none` | Full-bleed elements, continuous dividers      |
| rounded-sm   | 4px    | `rounded-sm`   | Badges, micro tags, collaborative carets      |
| rounded-md   | 6px    | `rounded-md`   | Form inputs, buttons, menu items              |
| rounded-lg   | 8px    | `rounded-lg`   | Cards, dialog windows, floating popovers      |
| rounded-xl   | 12px   | `rounded-xl`   | Modal sheets, prominent elevated panels       |
| rounded-full | 9999px | `rounded-full` | Avatars, status pills, circular icon buttons  |

### Elevation & borders

- **Canvas elements:** Rely on flat surfaces with `border border-slate-200` (or `dark:border-zinc-800`).
- **Floating toolbars & popovers:** Use `shadow-sm` or `shadow-md` combined with a border (`border border-slate-200 bg-white shadow-sm`).
- **Dialogs & modals:** Use `shadow-xl` with a muted translucent backdrop (`bg-black/30 backdrop-blur-xs`).
- **No heavy 3D skeuomorphism:** Never use multi-layer colorful drop shadows, inset glassmorphism bevels, or ornamental outer glows.

---

## 5. Core component guidelines

### Header and shell

- **Sticky top shell:** 56px height (`h-14`), sticky with `bg-white/80 backdrop-blur-md` and `border-b border-slate-200`.
- **Identity left, controls right:** Brand logotype and workspace navigation on the left; collaboration presence, sharing actions, and user switcher on the right.

### Document editor canvas

- **Focused canvas:** Max-width 768px (`max-w-3xl`) centered horizontally with generous vertical breathing room (`py-12`).
- **Clean title area:** Document title rendered in `text-3xl font-bold tracking-tight text-slate-900 border-none outline-none focus:ring-0`.
- **Collaborative carets:** Caret labels float cleanly above cursors with font size 11px, weight 600, and slight border radius (4px).

### Buttons and controls

- **Primary button:** High contrast (`bg-slate-900 text-white hover:bg-slate-800` or `bg-indigo-600 hover:bg-indigo-700`), crisp transition (`transition-colors`).
- **Secondary / Outline button:** Transparent or white background with border (`border border-slate-200 bg-white hover:bg-slate-50 text-slate-700`).
- **Ghost button:** Zero border, hover background (`hover:bg-slate-100 text-slate-600 hover:text-slate-900`).
- **Destructive button:** Red accent (`text-rose-600 hover:bg-rose-50 hover:text-rose-700`).

### Dialogs and overlays

- Keep forms compact: clearly labeled inputs, concise placeholder text, and explicit action buttons aligned to the right.
- Accessible keyboard shortcuts: Esc closes modals, Enter submits forms.

---

## 6. Mobile and responsive design system

Weave delivers a first-class reading and editing experience across all form factors. On touch and narrow screens, chrome recedes further so content remains uninterrupted, touch targets are ergonomically sized, and layout shifts are strictly eliminated.

### Viewport breakpoints

| Screen Tier | Query Range       | Primary Layout Strategy                                            |
|-------------|-------------------|--------------------------------------------------------------------|
| Mobile      | `< 768px` (`< md`)| Full-width canvas, slide-over drawer, bottom sheet TOC & pickers   |
| Tablet      | `768px - 1023px`  | Collapsible sidebar, fluid canvas, popover pickers                 |
| Desktop     | `>= 1024px`       | Three-column capable: persistent sidebar, fixed TOC, full controls |

### Navigation & sidebar drawer

- **Slide-over drawer on mobile:** On screens `< 768px`, the document tree sidebar defaults to closed (`isOpen = false`) and does not displace canvas padding (`pl-0`).
- **Overlay & backdrop:** Opening the sidebar slides it in as an overlay (`w-72 max-w-[85vw] z-50 shadow-2xl`) accompanied by a darkened backdrop (`bg-slate-900/40 backdrop-blur-xs`).
- **Auto-dismiss on selection:** Tapping any document in the tree automatically loads the document and closes the drawer.
- **Backdrop tap to close:** Tapping outside the drawer dismisses it immediately with smooth transition (`transition-transform duration-200 ease-in-out`).

### Header & action bar consolidation

On mobile screens (375px–430px), horizontal space is protected by consolidating secondary desktop actions into an organized overflow structure:

- **Left section:**
  - Sidebar toggle button (`PanelLeftOpen`, 40×40px tap target).
  - Compact title: displays the current document icon and truncated title instead of full multi-level breadcrumbs.
- **Right section:**
  - **Read / Edit switch:** Compact toggle (`BookOpen` / `Edit3` icons with short labels or icon-only on `< 400px`).
  - **Compact User Avatar:** Trigger displays solely the circular avatar (`w-7 h-7` or `w-8 h-8`), hiding the long username and "访客" pill from the top bar.
  - **Consolidated `···` Page Menu:** Collects actions that would otherwise overcrowd the header:
    - Outline (打开大纲) — triggers the mobile TOC bottom sheet.
    - Copy Link (复制链接) — one-tap copy with toast / inline confirmation.
    - Sync status badge (同步状态) — displays detailed server sync state.
    - Document exports (Markdown, HTML, Plain text).
    - Delete document (删除文档).
    - Word & character count statistics (字数统计).
  - **Minimalist sync dot:** Mobile header shows only a subtle 6px status dot (`bg-emerald-500`, `bg-amber-500`, `bg-rose-500`) instead of the multi-word label pill.

### Document outline (TOC) bottom sheet

- **Bottom sheet presentation:** On screens `< 1024px`, clicking "大纲" opens a bottom sheet sliding up from the bottom edge (`max-h-[75vh]` with `rounded-t-2xl bg-white shadow-2xl z-50`).
- **Drag affordance & dismiss:** Features a centered drag handle indicator (`w-10 h-1 bg-slate-300 rounded-full mx-auto my-2.5`) and backdrop dismiss.
- **Smooth jump & auto-close:** Tapping any heading in the TOC jumps directly to the target block and immediately dismisses the bottom sheet so reading is uninterrupted.

### Editor canvas & mobile typography

- **Comfortable canvas gutters:** Canvas horizontal padding uses `px-4 py-6` on mobile (contrasted with desktop `px-6 sm:px-10 py-10`), giving prose maximum horizontal breathing room.
- **Responsive title sizing:** Document title textarea scales down from desktop `text-3xl` to `text-2xl font-bold` on mobile to avoid premature multi-line breaks.
- **Prevent iOS Safari auto-zoom:** All inputs, textareas, and interactive form fields must maintain `text-base` (16px) or use `touch-action: manipulation` to prevent iOS Safari from automatically zooming the viewport upon focus.

### Mobile editing & keyboard accessory bar

- **Accessory bar above keyboard:** When focused in edit mode on mobile, dock a single-row horizontally scrolling formatting bar above the virtual keyboard (`sticky bottom-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar`).
  - Includes core block and inline actions: `Bold`, `Italic`, `H1`, `H2`, `List`, `Todo`, `Quote`, `Code`, `Image`.
- **Suppress desktop hover handles:** The left gutter `BlockHandle` (`+` and drag handle `⋮⋮`) depends on cursor hover and must be suppressed on touch devices (`hidden md:block`) to prevent gesture collisions and visual clutter.

### Floating pickers & bottom sheets

- **Emoji & cover pickers:** On screens `< 640px`, popovers transition from absolute positioned floating cards into bottom sheets or centered full-width modal sheets (`w-[calc(100%-2rem)]`), avoiding screen overflow.
- **Touch target minimums:** All interactive picker items (emojis, wallpaper presets, color swatches) adhere to a minimum tap target of `44px × 44px` (or `p-2` with visual margins) for thumb ergonomics.

### Reading stats capsule

- **Read mode display:** Word count and estimated read time capsule floats at `bottom-4` with safe-area spacing (`pb-[env(safe-area-inset-bottom)]`).
- **Edit mode auto-hide:** When entering edit mode or focusing the editor, the floating capsule automatically transitions out (`opacity-0 pointer-events-none`) to prevent collision with the keyboard and formatting toolbar. Full stats remain accessible under the `···` Page Menu.

### Containment & horizontal scrolling

- **No page-level horizontal overflow:** The body and `#root` must maintain `overflow-x-hidden` at all times.
- **Wide content containment:** Rich content elements that exceed viewport width (tables, wide code snippets, math formulas) must be wrapped in isolated horizontal scroll containers (`overflow-x-auto` with subtle fading indicators or smooth scrolling).

### Safe area insets & touch ergonomics

- **Safe area padding:** Top headers and bottom bars must incorporate CSS safe area environment variables:
  - Header: `pt-[env(safe-area-inset-top,0px)]`
  - Bottom bars & sheets: `pb-[env(safe-area-inset-bottom,16px)]`
  - Left / right drawers: `pl-[env(safe-area-inset-left,0px)]`, `pr-[env(safe-area-inset-right,0px)]`
- **Viewport meta configuration:** Use `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` to activate full edge-to-edge rendering.
- **Fast touch responses:** Apply `touch-action: manipulation` to buttons and interactive controls to eliminate 300ms tap delays on mobile browsers.

---

## 7. Reject generated-design reflexes

Do not ship the following common AI/generated UI anti-patterns:

- **No decorative gradients or glowing blobs:** Avoid purple-to-orange gradient text, animated background mesh gradients, or colored glow rings around cards.
- **No em dashes:** Never use em dashes (`—`) in headers, buttons, or microcopy.
- **No nested cards within cards:** If an element is already inside a card or section, do not wrap its children in more bordered cards. Use spacing and type hierarchy instead.
- **No generic centered hero cards:** Avoid the cliché layout of a giant centered title, vague subtitle, and a 3-column card grid with random icons.
- **No rainbow pill tags:** Avoid decorating every item or status with pastel multi-colored pills. Keep metadata quiet and plain.
- **No tiny gray unreadable text:** Never drop below 12px or use low-contrast text (`text-slate-300` on white) to force density.
- **No distracting motion or animation:** Avoid bouncing elements, parallax scrolls, slide-in delays, or simulated typing effects. Transitions should be fast (`150ms–200ms ease`) and functional.
- **No desktop-only hover dependencies on mobile:** Never require hover states (`group-hover`, `:hover`) to reveal essential actions on touch devices. Provide explicit tap targets or bottom sheets instead.

---

## 8. Agent directives for Weave

When an agent writes UI code in this codebase:

1. **Leverage Tailwind CSS utilities:** Use standard Tailwind classes matching the tokens above (`text-sm`, `text-slate-900`, `border-slate-200`, `h-9`, `rounded-md`).
2. **Prioritize simplicity:** Keep component structures shallow, clean, and readable. Do not introduce speculative styling libraries or complex CSS abstraction layers.
3. **Preserve existing components:** When creating new features, reuse existing primitives from `web/src/components` (e.g. Header, UserSwitcher, Dialog primitives from `@base-ui/react`).
4. **Accessible by default:** Ensure all buttons have accessible names, form inputs have associated labels, and interactive elements have visible focus rings (`focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none`).
5. **Mobile-first ergonomics:** Always verify that newly created components gracefully adapt to screens down to 375px width, respect safe area insets, maintain minimum 44px touch targets, and avoid page-level horizontal overflow.
