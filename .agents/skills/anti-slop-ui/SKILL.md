---
name: anti-slop-ui
description: >-
  Enforce the Two-Do (twodo.design) editorial Personal OS design system: Evening
  (#1B1815) and Paper (#F6F2E9) themes, strict semantic accents (Sage, Peach,
  Agent Gold, Terracotta), Fraunces + Manrope + IBM Plex Mono typography, flat
  1px hairline borders, zero drop shadows, zero UI emojis, mobile thumb-zone
  bottom bar (<768px), 2-col tablet (768-1199px), and 3-pane desktop (>=1200px).
  Use on any UI component, layout, styling, or interaction task.
---

# Anti-Slop UI Design System (`twodo.design`)

Use this skill whenever building or modifying pages, components, Tailwind styles, layouts, navigation, or keyboard/touch interactions.

## Color Palette (Zero generic black/white, zero gradients, zero emojis)
- **Evening (Default Dark Mode):**
  - Canvas: `#1B1815` (`--bg-canvas`)
  - Elevated Surface: `#24201C` (`--bg-surface`)
  - 1px Hairline Border: `#332E29` (`--border-hairline`)
  - Primary Ink: `#F2EFE9` (`--ink-primary`)
  - Muted Metadata: `#9E978E` (`--ink-muted`)
- **Paper (One-Tap Light Mode):**
  - Canvas: `#F6F2E9` (`--bg-canvas`)
  - Elevated Surface: `#EFEAE0` (`--bg-surface`)
  - 1px Hairline Border: `#DCD5C7` (`--border-hairline`)
  - Primary Ink: `#1B1815` (`--ink-primary`)
  - Muted Metadata: `#6E685F` (`--ink-muted`)
- **Strict Semantic Accents (Each color has one job):**
  - `#5C6E4E` (**Sage**): Active navigation state, focus rings, and primary interactive controls.
  - `#E8A87C` (**Peach**): Active folder highlights and secondary context badges.
  - `#B8842A` (**Agent Gold**): Syncing indicators and pinned/due-soon states.
  - `#C1633C` (**Terracotta**): Reserved strictly for task/checklist completion checkmarks and strikethroughs.

## Typography (`next/font/google`)
- **Fraunces** (`font-serif`): View headings, greetings, and note titles.
- **Manrope** (`font-sans`): Task rows, folder tree labels, checklists, and body text.
- **IBM Plex Mono** (`font-mono`): Status labels (`Synced`, `Syncing`, `Offline`), timestamps, keyboard shortcuts, and verbatim code blocks.
- **Never** load or use `Inter`.

## Surfaces, Motion & Accessibility
- **Flat 1px Hairline Borders:** Separate panes and rows with 1px hairline borders only (`shadow-none`, zero drop shadows, zero gradients, zero card-inside-card nesting).
- **Zero Decorative Emojis:** Use 1.5px stroke Lucide icons or plain text labels only.
- **Calm Motion:** Subtle motion only while syncing (`Syncing`); idle states remain completely still.
- **Explicit Status Pairing:** Always pair status colors with explicit text (`Synced`, `Syncing`, `Offline`, `Overdue`).
- **No Unapproved Media/Speech:** Do not add microphone buttons, Web Speech API code, or Google Photos Picker integrations.

## Responsive Layout & Platform Ergonomics
- **Mobile (`<768px`):** 1-column stream with fixed/sticky thumb-zone bottom bar (`min-h-[44px]` touch targets, `pb-[env(safe-area-inset-bottom)]`) and instant capture.
- **Tablet (`768px–1199px`):** 2-column split (`240px` left rail + `flex-1` center workspace).
- **Desktop (`>=1200px`):** Full-viewport 3-pane layout (`240px` left rail, `flex-1` center workspace, `360px` right Google Calendar agenda rail) separated by 1px borders.
- **Keyboard Shortcuts (`>=768px`):** `Cmd+K` / `Ctrl+K` command palette; when not typing inside an input/textarea, `N` (quick note), `T` (task), `C` (agenda), `/` (search), `Esc` (close/blur).
