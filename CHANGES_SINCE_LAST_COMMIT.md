# Uncommitted Changes Since Last GitHub Commit (`01cce80`)

- **Base Commit (`HEAD` / `origin/main`):** `01cce80` — `feat: add Email+Password auth and in-app tester Feedback modal`
- **Diff Summary:** `20 files changed, 1188 insertions(+), 821 deletions(-)` (19 modified, 1 deleted)
- **Scope:** Local-only UI review fixes and full 2-pane shell redesign (not yet committed or deployed).

---

## High-Level Summary of Changes

1. **2-Pane Desktop Layout & Collapsible Sidebar**
   - Left sidebar is visible by default (`showLeftRail: true`, `autoHideRails: false`, `leftRailWidth: 220`, default density `comfortable`).
   - Removed the desktop right rail (`<aside aria-label="Google Calendar agenda">`, right `ResizeHandle`, and right hover hot-zone).
   - Added a quiet bottom status bar on desktop showing `Local only` / `Synced` status, pending local write count, and active theme name.
2. **Navigation & Naming Consistency**
   - Split navigation into **Primary** (`Capture`, `Today`, `Notes`) and a collapsible **Tools** group at the bottom of the sidebar (`Git Sandbox`, `Git Inspector`, `Export backup`), plus `Settings` and `Keyboard shortcuts · ⌘K`.
   - Added a `Search ⌘K` trigger at the top of the left sidebar.
   - Aligned `ErrorBoundary` `paneName` labels with section names (`Capture`, `Today`, `Notes`, `Git Sandbox`, `Git Inspector`).
   - Replaced `"Offline"` with `"Local only"` when signed out.
   - Computed **Git Sandbox** commit count from `localStorage` (`personal-os:practice-git-v1`) and hid `0` count badges on Git sections.
3. **Capture as Default Screen with Live Parsing & Triage**
   - Changed default active section on launch to **Capture** (`quick`).
   - Added an inline capture input bar (`parseInlineCapture`) with live prefix and date/time chips (`t:` → Task, `s:` → Checklist, `n:` → Note, plus `today` / `tomorrow` / time parsing) and quick triage buttons (**Turn into Task**, **Move to Notes**).
4. **`Today | Upcoming` Segmented View**
   - Added a `Today | Upcoming` tab switcher in `AgendaView`:
     - **Today:** Single-column view with **Overdue** (terracotta, collapsed by default), **Due today** (7-row cap with `Show all`), and **Calendar** (today's Google Calendar events).
     - **Upcoming:** Full Month / Week / Day / List draggable timeline.
5. **Streamlined Top Bar & 3-Preset Theme Picker (+ Hidden 52 Themes)**
   - Reduced top-right header controls to **Search**, **Theme**, **⋯ More** (`Send Feedback`, `Layout & Settings`, `Command Palette`, `Show Gemini AI`), and **Sign in / Sign out**.
   - Added `system` theme mode (`prefers-color-scheme` dark/light listener) alongside `evening` and `paper` upfront in the theme popover, with an expandable **All themes (52)** filterable grid.
6. **Mobile (`<768px`) Bottom Bar & `(+)` Capture Sheet**
   - Replaced the 5-section mobile strip with **`Today | Notes | (+) | Capture | More`**.
   - **`(+)`** opens a bottom sheet for creating a Quick note, Task (with optional due time), or Checklist item.
   - **`More`** opens a bottom sheet for Git Sandbox, Git Inspector, Settings & Themes, and Send Feedback.
7. **Unified Corner-Radius Scale & Dead Code Cleanup**
   - Standardized pill controls (`rounded-full` → `rounded-md` / `rounded-lg`) across `src/app/page.tsx` and 14 component files while preserving tiny status dots and the floating Gemini orb.
   - Deleted unused `src/components/tasks-workspace.tsx` (446 lines).
   - Updated `README.md` so the `T` shortcut matches opening **Today / Deadlines**.

---

## File-by-File Breakdown

### Core Shell, Constants & Settings

| File | Diff | Details |
| :--- | :--- | :--- |
| [src/app/page.tsx](file:///Users/piyushkumar/Task_manager/src/app/page.tsx) | `+505 / -205` (710 lines) | Default `activeSection` set to `'quick'`; removed desktop right rail; added desktop bottom status footer; added `Today \| Notes \| (+) \| Capture \| More` mobile bar with `mobileAddOpen` and `mobileMoreOpen` bottom sheets; slimmed header to Search, Theme popover (`Evening`, `Paper`, `System` + expandable `All themes`), `⋯ More` menu, and Auth; replaced `Offline` with `Local only` when signed out; computed `gitSandboxCount`; aligned `ErrorBoundary` `paneName`; added `handleCaptureToTask` & `handleConvertNoteToTask`; standardized `rounded-md` / `rounded-lg`. |
| [src/lib/items/constants.ts](file:///Users/piyushkumar/Task_manager/src/lib/items/constants.ts) | `+17 / -4` (21 lines) | Split `NAV_SECTIONS` into `PRIMARY_NAV_SECTIONS` (`Capture`, `Today`, `Notes`) and `SECONDARY_NAV_SECTIONS` (`Git Sandbox`, `Git Inspector`). |
| [src/lib/settings/use-workspace-settings.ts](file:///Users/piyushkumar/Task_manager/src/lib/settings/use-workspace-settings.ts) | `+34 / -8` (42 lines) | Updated `DEFAULT_SETTINGS` (`showLeftRail: true`, `autoHideRails: false`, `leftRailWidth: 220`, `density: 'comfortable'`); added `'system'` `ThemeMode` with `resolveEffectiveTheme` and `matchMedia` listener. |
| [README.md](file:///Users/piyushkumar/Task_manager/README.md) | `+3 / -3` (6 lines) | Updated `T` shortcut and section reference from `Create Task` / `Tasks` to `Open Deadlines` / `Deadlines`. |

### Feature Components

| File | Diff | Details |
| :--- | :--- | :--- |
| [src/components/left-nav-rail.tsx](file:///Users/piyushkumar/Task_manager/src/components/left-nav-rail.tsx) | `+132 / -51` (183 lines) | Added top `Search ⌘K` button; switched primary nav to `PRIMARY_NAV_SECTIONS`; added collapsible `Tools` group (`Git Sandbox`, `Git Inspector`, `Export backup`) and `Settings` row; hid `0` counts on Git sections; updated footer copy to `Keyboard shortcuts · ⌘K`; standardized `rounded-md`. |
| [src/components/apple-notes-quick.tsx](file:///Users/piyushkumar/Task_manager/src/components/apple-notes-quick.tsx) | `+199 / -20` (219 lines) | Renamed header to **Capture**; added inline capture bar with `parseInlineCapture` live chips (`Task`, `Checklist`, `Note`, due date/time); added **Turn into Task** and **Move to Notes** triage buttons; standardized `rounded-lg` / `rounded-md`. |
| [src/components/agenda-view.tsx](file:///Users/piyushkumar/Task_manager/src/components/agenda-view.tsx) | `+220 / -16` (236 lines) | Added `Today \| Upcoming` segmented tabs; built calm **Today** view (`Overdue` collapsed by default, `Due today` capped at 7 rows with `Show all`, and `Calendar` events); wrapped Month/Week/Day/List timeline under `Upcoming`; standardized `rounded-lg` / `rounded-md`. |
| `src/components/tasks-workspace.tsx` | `-446` (Deleted) | Removed unused 446-line component (0 imports in codebase). |

### Corner-Radius Standardization (`rounded-full` → `rounded-md`)

| File | Diff |
| :--- | :--- |
| [src/components/accessibility-modal.tsx](file:///Users/piyushkumar/Task_manager/src/components/accessibility-modal.tsx) | `+3 / -3` |
| [src/components/auth-modal.tsx](file:///Users/piyushkumar/Task_manager/src/components/auth-modal.tsx) | `+3 / -3` |
| [src/components/code-block-renderer.tsx](file:///Users/piyushkumar/Task_manager/src/components/code-block-renderer.tsx) | `+2 / -2` |
| [src/components/command-palette.tsx](file:///Users/piyushkumar/Task_manager/src/components/command-palette.tsx) | `+6 / -6` |
| [src/components/copilot-panel.tsx](file:///Users/piyushkumar/Task_manager/src/components/copilot-panel.tsx) | `+6 / -6` |
| [src/components/custom-select.tsx](file:///Users/piyushkumar/Task_manager/src/components/custom-select.tsx) | `+1 / -1` |
| [src/components/feedback-modal.tsx](file:///Users/piyushkumar/Task_manager/src/components/feedback-modal.tsx) | `+3 / -3` |
| [src/components/folder-tree.tsx](file:///Users/piyushkumar/Task_manager/src/components/folder-tree.tsx) | `+7 / -7` |
| [src/components/git-workspace.tsx](file:///Users/piyushkumar/Task_manager/src/components/git-workspace.tsx) | `+21 / -21` |
| [src/components/note-editor.tsx](file:///Users/piyushkumar/Task_manager/src/components/note-editor.tsx) | `+10 / -10` |
| [src/components/quick-capture-bar.tsx](file:///Users/piyushkumar/Task_manager/src/components/quick-capture-bar.tsx) | `+2 / -2` |
| [src/components/terminal-panel.tsx](file:///Users/piyushkumar/Task_manager/src/components/terminal-panel.tsx) | `+9 / -9` |

---

## Verification Status (Localhost)

- `npx next typegen && npm run typecheck && npm run lint`: **0 errors** (18 pre-existing warnings).
- `npm run build`: **passed** (all 13 routes compiled cleanly).
