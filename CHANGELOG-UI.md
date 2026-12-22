# Knowted UI & UX Changelog

## Design System & Visual Polish
- **Single-source design tokens (`src/styles/tokens.css`):** Defined Evening (dark, default), Paper (light), and System (`prefers-color-scheme`) palettes, 4px spacing grid (`comfortable` default), `--radius-sm/md/lg` (6px / 10px / 14px), `--shadow-floating` for floating surfaces only, z-index layers, and `--motion-fast/base/slow` timing tokens.
- **WCAG 2.2 AA contrast verified (`scripts/check-contrast.mjs`):** Lifted muted text and accent contrast so all 24 Evening & Paper text/UI pairs pass 4.5:1 (body) and 3:1 (UI/focus).
- **Removed rough edges in `globals.css`:** Removed the body SVG cursor override and global `box-shadow: none !important`, replacing them with clean `:focus-visible` rings (`2px solid var(--focus)`).

## Standardized UI Components (`src/components/ui/`)
- Added reusable, accessible primitives: `Button`, `IconButton`, `Kbd` (platform-aware `⌘K` / `Ctrl K`), `StatusChip`, `Skeleton` (`CaptureListSkeleton`), `EmptyState`, `Avatar` (deterministic local seed), `Tabs` (arrow-key navigation), `Dialog` / `Sheet` (focus trap, `Escape`, scroll lock, return focus), `Popover`, `Toast` (5s auto-dismiss paused on hover/focus with Undo), and `ListRow`.

## Navigation, Screens & Performance
- **2-Pane Desktop Shell:** Left sidebar visible by default (`Capture`, `Today`, `Notes`) with collapsible `Tools` (`Git Sandbox`, `Git Inspector`, `Export backup`), `Settings`, and `Keyboard shortcuts`. Removed the right rail and floating `"Show Bar"` corner controls.
- **Capture as Default Screen:** Added live inline prefix/time chips (`t:`, `s:`, `n:`, `tomorrow 5pm`), `localStorage` draft persistence (`knowted:capture-draft-v1`), triage actions (`Turn into Task`, `Move to Notes`), and a layout-matched `CaptureListSkeleton`.
- **`Today | Upcoming` Views:** Merged Today's deadlines, collapsed-by-default Overdue items, and Google Calendar events into **Today**, with **Upcoming** holding the interactive timeline.
- **Mobile Bottom Bar:** `Today | Notes | (+) | Capture | More` with accessible `Sheet` drawers for quick capture and tools.
- **Lazy Loading:** Dynamically loaded `GitWorkspace`, `FloatingGemini`, and `TerminalPanel` to reduce initial bundle size.

## Login, Profiles & Privacy
- **Dedicated `/login` route (`src/app/login/page.tsx`):** Email + Password, Magic Link, and Google OAuth on one page with loading spinner and success checkmark before routing.
- **Standalone Profiles (`src/components/profile-dialog.tsx`, `SCHEMA.sql`):** First-sign-in profile setup with live case-insensitive unique handle check, `Skip for now`, sidebar footer profile card, private-by-default visibility toggle, `Download my data (JSON)`, and confirmed `Delete my account` (`/api/account/delete`).
- **Privacy Policy (`PRIVACY.md`):** Documents local IndexedDB/localStorage data, Supabase storage, RLS, zero third-party tracking, and export/deletion.
