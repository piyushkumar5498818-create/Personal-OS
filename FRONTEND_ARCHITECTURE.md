# Knowted — Complete Frontend Architecture & UI/UX Reference

**Total Frontend Codebase (core UI + settings/items):** ~17,365 lines across `src/styles/`, `src/app/`, `src/components/`, `src/components/ui/`, and `src/lib/`.

---

## 1. Stack & Core Conventions
- **Framework:** Next.js 16.5 (App Router, Turbopack), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4 + CSS custom properties in [`src/styles/tokens.css`](file:///Users/piyushkumar/Task_manager/src/styles/tokens.css) and [`src/app/globals.css`](file:///Users/piyushkumar/Task_manager/src/app/globals.css)
- **Typography:** `Fraunces` (screen & note titles), `Manrope` (UI & body), `IBM Plex Mono` (timestamps, counts, shortcuts, code) loaded in [`src/app/layout.tsx`](file:///Users/piyushkumar/Task_manager/src/app/layout.tsx)
- **Icons:** `lucide-react`
- **Local-First State:** IndexedDB (`Dexie` / `src/lib/db/indexeddb.ts`) + `localStorage` for workspace settings and capture drafts (`knowted:capture-draft-v1`), synced via Supabase (`src/lib/db/use-local-first-sync.ts`)
- **Testing & A11y:** Playwright + `@axe-core/playwright` (`tests/e2e/knowted.spec.ts`), WCAG 2.2 AA contrast verifier (`scripts/check-contrast.mjs`)

---

## 2. Design System & Tokens

| File | Lines | Purpose |
| :--- | ---: | :--- |
| [`src/styles/tokens.css`](file:///Users/piyushkumar/Task_manager/src/styles/tokens.css) | 228 | Single source of truth for **Evening** (dark default) and **Paper** (light) palettes, type scale (`12, 14, 16, 20, 28, 40px`), 4px spacing grid (`compact`, `comfortable`, `spacious`), radius (`--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`), `--shadow-floating`, z-index layers (`--z-base` → `--z-tooltip`), motion tokens (`150ms`, `220ms`, `320ms`), and `prefers-reduced-motion` / `[data-reduced-motion="true"]` overrides. |
| [`src/app/globals.css`](file:///Users/piyushkumar/Task_manager/src/app/globals.css) | 333 | Tailwind v4 import, imports `tokens.css`, defines `:focus-visible` ring (`2px solid var(--focus)`), view-transition radial theme animation, and legacy theme overrides. |
| [`src/lib/settings/themes.ts`](file:///Users/piyushkumar/Task_manager/src/lib/settings/themes.ts) | 152 | 52 theme definitions (`Evening` & `Paper` synced to `tokens.css`, plus 50 VS Code/editorial themes for the Advanced disclosure). |
| [`src/lib/settings/use-workspace-settings.ts`](file:///Users/piyushkumar/Task_manager/src/lib/settings/use-workspace-settings.ts) | 471 | `useSyncExternalStore` hook persisting `WorkspaceSettings` (`theme` incl. `'system'`, `density`, `showLeftRail`, `leftRailWidth`, `shortcuts`, editor flags) and running radial theme transitions. |

---

## 3. App Routes & Shell Architecture

| File | Lines | Role |
| :--- | ---: | :--- |
| [`src/app/layout.tsx`](file:///Users/piyushkumar/Task_manager/src/app/layout.tsx) | 49 | Root HTML shell, Google Fonts (`Fraunces`, `Manrope`, `IBM Plex Mono`), viewport `cover` safe-area setup. |
| [`src/app/page.tsx`](file:///Users/piyushkumar/Task_manager/src/app/page.tsx) | 2,135 | Main 2-pane desktop shell (Left Sidebar + Main Workspace + bottom status footer), top header (`Search`, `Theme`, `⋯ More`, `Sign in`), mobile 5-slot thumb bar (`Today \| Notes \| (+) \| Capture \| More`), mobile `Sheet` drawers, keyboard shortcuts (`Cmd+K`, `N`, `T`, `C`, `/`, `Cmd+B`, `Cmd+,`), IndexedDB/Supabase sync orchestration, and dynamic lazy-loading of `GitWorkspace` and `FloatingGemini`. |
| [`src/app/login/page.tsx`](file:///Users/piyushkumar/Task_manager/src/app/login/page.tsx) | 226 | Standalone `/login` route with Email + Password (Sign in / Create account), Magic Link, Google OAuth, loading spinner, and success checkmark before routing to `/`. |

### Navigation Sections (`src/lib/items/constants.ts`, 200 lines)
- **Primary (`PRIMARY_NAV_SECTIONS`):**
  - `quick` → **Capture** (default landing screen)
  - `agenda` → **Today** (`Today | Upcoming` tabs)
  - `notes` → **Notes** (folder tree + Markdown/code editor)
- **Secondary (`SECONDARY_NAV_SECTIONS`, under collapsible `Tools`):**
  - `git` → **Git Sandbox**
  - `git-inspector` → **Git Inspector**

---

## 4. Standardized UI Library (`src/components/ui/`)

| Component | File | Lines | Purpose |
| :--- | :--- | ---: | :--- |
| `Button`, `IconButton` | [`button.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/button.tsx) | 77 | `primary`, `secondary`, `ghost`, `danger` variants; `sm`, `md`, `lg` sizes; `IconButton` enforces `aria-label` + `title`. |
| `Kbd`, `useIsMac` | [`kbd.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/kbd.tsx) | 45 | Platform-aware shortcut chip (`⌘K` on macOS, `Ctrl K` elsewhere). |
| `StatusChip` | [`status-chip.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/status-chip.tsx) | 57 | Polite live-region sync indicator (`Local only`, `Synced`, `Syncing`, `Sync error`) + pending count. |
| `Skeleton`, `CaptureListSkeleton` | [`skeleton.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/skeleton.tsx) | 48 | Shimmer loading placeholders matching Capture layout (`role="status"`). |
| `EmptyState` | [`empty-state.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/empty-state.tsx) | 33 | Title, one sentence, and one primary CTA button. |
| `Avatar` | [`avatar.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/avatar.tsx) | 52 | Deterministic initials + color from a seed (zero network requests). |
| `Tabs` | [`tabs.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/tabs.tsx) | 78 | Accessible segmented control with `ArrowLeft` / `ArrowRight` / `Home` / `End` navigation. |
| `Dialog`, `Sheet` | [`dialog.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/dialog.tsx) | 173 | Focus trap, `Escape` to close, body scroll lock, returns focus to trigger on close. |
| `Popover` | [`menu.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/menu.tsx) | 74 | Trigger-anchored floating container with `Escape` + outside-click dismissal. |
| `Toast` | [`toast.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/toast.tsx) | 68 | Polite/assertive live-region toast with 5s auto-dismiss (paused on hover/focus) and Undo button. |
| `ListRow` | [`list-row.tsx`](file:///Users/piyushkumar/Task_manager/src/components/ui/list-row.tsx) | 56 | Keyboard-navigable row (`Enter`/`Space` activate, `Delete`/`Backspace` delete) with focus-within + hover actions. |

---

## 5. Feature Components (`src/components/`)

| Domain | File | Lines | Role |
| :--- | :--- | ---: | :--- |
| **Sidebar** | [`left-nav-rail.tsx`](file:///Users/piyushkumar/Task_manager/src/components/left-nav-rail.tsx) | 310 | Desktop sidebar: `Search ⌘K`, Primary nav, collapsible `Tools` (`Git Sandbox`, `Git Inspector`, `Export backup`), `Settings`, `Keyboard shortcuts`, and `Profile` card. |
| **Capture** | [`apple-notes-quick.tsx`](file:///Users/piyushkumar/Task_manager/src/components/apple-notes-quick.tsx) | 1,191 | Default **Capture** screen: persistent draft input (`knowted:capture-draft-v1`), inline prefix/time chips (`t:`, `s:`, `n:`, `tomorrow 5pm`), folder filter, List/Gallery views, **Turn into Task**, and **Move to Notes**. |
| **Capture (Legacy)** | [`quick-capture-bar.tsx`](file:///Users/piyushkumar/Task_manager/src/components/quick-capture-bar.tsx) | 210 | Legacy standalone quick-capture bar (unused by `page.tsx`; candidate for cleanup). |
| **Today & Upcoming** | [`agenda-view.tsx`](file:///Users/piyushkumar/Task_manager/src/components/agenda-view.tsx) | 1,918 | `Today \| Upcoming` tabs: Today's Overdue (collapsed) + Due today (7-row cap) + Google Calendar events; Upcoming's Month/Week/Day/List draggable timeline. |
| **Task/Event Row** | [`item-row.tsx`](file:///Users/piyushkumar/Task_manager/src/components/item-row.tsx) | 413 | Task/checklist row with completion toggle, inline edit, due date, and delete. |
| **Notes Workspace** | [`notes-workspace.tsx`](file:///Users/piyushkumar/Task_manager/src/components/notes-workspace.tsx) | 1,044 | 3-column Notes workspace (Folder tree, Note list, Editor) + lazy-loaded `TerminalPanel` drawer. |
| **Folder Tree** | [`folder-tree.tsx`](file:///Users/piyushkumar/Task_manager/src/components/folder-tree.tsx) | 527 | Nested folder tree + local directory importer (`src/lib/items/import-folder.ts`). |
| **Note Editor** | [`note-editor.tsx`](file:///Users/piyushkumar/Task_manager/src/components/note-editor.tsx) | 838 | Markdown & code editor with Edit/Split/Preview modes, line numbers, autocomplete, and image paste. |
| **Code Blocks** | [`code-block-renderer.tsx`](file:///Users/piyushkumar/Task_manager/src/components/code-block-renderer.tsx) | 388 | Syntax-highlighted code block header with Run/Debug/Copy and HTML/CSS live preview. |
| **Attachments** | [`note-attachments.tsx`](file:///Users/piyushkumar/Task_manager/src/components/note-attachments.tsx) | 179 | Image/file attachment strip + Supabase Storage upload. |
| **Terminal & GDB** | [`terminal-panel.tsx`](file:///Users/piyushkumar/Task_manager/src/components/terminal-panel.tsx) | 950 | Bottom terminal drawer with Output, GDB-style Debug call stack/locals, zsh, and Git Status tabs. |
| **Git Tools** | [`git-workspace.tsx`](file:///Users/piyushkumar/Task_manager/src/components/git-workspace.tsx) | 1,298 | Lazy-loaded Git Sandbox (interactive practice repo + visual commit graph) and Git Inspector. |
| **AI Assistant** | [`floating-gemini.tsx`](file:///Users/piyushkumar/Task_manager/src/components/floating-gemini.tsx) | 497 | Lazy-loaded draggable floating Gemini AI orb + chat popover. |
| **AI Panel** | [`copilot-panel.tsx`](file:///Users/piyushkumar/Task_manager/src/components/copilot-panel.tsx) | 419 | Note summarization, error fixing, and code editing panel. |
| **Command Bar** | [`command-palette.tsx`](file:///Users/piyushkumar/Task_manager/src/components/command-palette.tsx) | 423 | `Cmd+K` / `Ctrl+K` fuzzy command palette + custom shortcut editor. |
| **Settings Modal** | [`accessibility-modal.tsx`](file:///Users/piyushkumar/Task_manager/src/components/accessibility-modal.tsx) | 602 | Curated themes + Advanced 52-theme disclosure, density, rail widths, editor toggles, and JSON backup/restore. |
| **Profile & Privacy** | [`profile-dialog.tsx`](file:///Users/piyushkumar/Task_manager/src/components/profile-dialog.tsx) | 333 | First-sign-in handle setup, profile editing, public/private toggle, JSON export, and account deletion. |
| **Auth Modal (Legacy)** | [`auth-modal.tsx`](file:///Users/piyushkumar/Task_manager/src/components/auth-modal.tsx) | 337 | Modal auth flow (still mounted in `page.tsx` for GCal OAuth prompts alongside `/login`). |
| **Feedback** | [`feedback-modal.tsx`](file:///Users/piyushkumar/Task_manager/src/components/feedback-modal.tsx) | 223 | In-app beta tester feedback form (`POST /api/feedback` + `localStorage` backup). |
| **Chrome & Resilience** | [`resize-handle.tsx`](file:///Users/piyushkumar/Task_manager/src/components/resize-handle.tsx), [`custom-select.tsx`](file:///Users/piyushkumar/Task_manager/src/components/custom-select.tsx), [`error-boundary.tsx`](file:///Users/piyushkumar/Task_manager/src/components/error-boundary.tsx), [`error-toast.tsx`](file:///Users/piyushkumar/Task_manager/src/components/error-toast.tsx) | 459 | Drag-resize dividers, themed select dropdown, per-pane error boundary, and global error toast. |

---

## 6. Key UI/UX Mending Opportunities (Next Refactor Targets)

1. **Decompose Large Monolith Files:**
   - `src/app/page.tsx` (2,135 lines) mixes shell layout, IndexedDB/Supabase CRUD, GCal sync, theme popover, and mobile sheets. Extracting `TopBar`, `ThemePopover`, and `useWorkspaceController` will make UI iteration much faster.
   - `src/components/agenda-view.tsx` (1,918 lines) and `src/components/apple-notes-quick.tsx` (1,191 lines) can each be split into separate list, composer, and timeline subcomponents.
2. **Finish Token Migration:**
   - Older components still reference legacy variable names (`--ink-primary`, `--ink-muted`, `--accent-sage`, `--border-hairline`) and hardcoded Tailwind radii (`rounded-lg`, `rounded-xl`, `rounded-2xl`) instead of the unified `--text`, `--text-muted`, `--accent`, `--border`, and `--radius-sm/md/lg` tokens.
3. **Remove Legacy Unused Components:**
   - `src/components/quick-capture-bar.tsx` (210 lines) is no longer needed now that `AppleNotesQuick` has its own inline capture bar and mobile uses the `(+)` `Sheet`.
4. **List Virtualization for 2,000+ Items:**
   - `AppleNotesQuick` and `NotesWorkspace` currently render all filtered rows in the DOM; adding windowing/pagination will keep scrolling at 60fps with large note archives.
5. **Modal Consolidation:**
   - Migrate `AccessibilityModal`, `FeedbackModal`, `CommandPalette`, and `AuthModal` onto the standardized `<Dialog>` primitive in `src/components/ui/dialog.tsx` so every modal shares identical focus trapping, `Escape` handling, and animations.

---

## 7. Verbatim Frontend & Gemini Source Code

### `src/app/page.tsx (Header, Sidebar, Workspace, Footer, Mobile Sheets & Modals: L1140-end)`

```tsx
        return Array.from(map.values());
      });
      triggerPush();
    },
    [triggerPush, user?.id]
  );

  return (
    <div className="flex h-dvh w-full flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {mobileReturnUrl ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center">
          <h2 className="font-serif text-lg font-medium text-[var(--ink-primary)]">
            Sign-in complete
          </h2>
          <p className="mt-1.5 font-mono text-xs text-[var(--ink-muted)]">
            Returning to Knowted on your phone…
          </p>
          <a
            href={mobileReturnUrl}
            className="mt-5 inline-flex h-10 items-center justify-center border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-5 text-sm font-medium text-[var(--on-accent)]"
          >
            Open Knowted App
          </a>
        </div>
      ) : null}
      {/* Smoothly collapsible top utility bar */}
      <header
        aria-hidden={!settings.showTopBar}
        className={`relative z-30 flex shrink-0 items-center justify-between gap-2 bg-[var(--bg-canvas)] px-3 pt-[env(safe-area-inset-top)] transition-[min-height,height,opacity] duration-200 ease-out sm:gap-3 sm:px-4 md:px-5 ${
          settings.showTopBar
            ? 'min-h-13 overflow-visible border-b border-[var(--border-hairline)] opacity-100'
            : 'pointer-events-none h-0 overflow-hidden border-b-0 pt-0 opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() =>
              updateSettings({ showLeftRail: !settings.showLeftRail })
            }
            aria-label={
              settings.showLeftRail
                ? 'Hide left navigation rail'
                : 'Show left navigation rail'
            }
            title="Toggle left sidebar (Cmd+B)"
            className={`hidden h-8 w-8 items-center justify-center border transition-colors md:inline-flex ${
              settings.showLeftRail
                ? 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-sage)]'
            }`}
          >
            <PanelLeft className="h-4 w-4 stroke-[1.5]" />
          </button>

          <span className="inline-flex items-center gap-1.5 font-serif text-base font-medium tracking-tight text-[var(--ink-primary)] md:hidden">
            <img
              src="/icon-192.png"
              alt="Knowted logo"
              className="h-5 w-5 rounded border border-[var(--border-hairline)] object-cover"
            />
            <span>Knowted</span>
          </span>

          <div className="relative">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                if (user) {
                  setSyncPanelOpen((prev) => !prev);
                } else {
                  setAuthModalOpen(true);
                }
              }}
              title={
                user
                  ? `Signed in as ${user.email ?? 'user'}. Click for sync details.`
                  : 'Sign in to enable Supabase cloud sync'
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-3 font-mono text-[11px] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              {syncState === 'synced' ? (
                <Cloud className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
              ) : syncState === 'syncing' ? (
                <RefreshCw className="h-4 w-4 animate-spin stroke-[1.5] text-[var(--accent-gold)]" />
              ) : syncState === 'error' ? (
                <AlertTriangle className="h-4 w-4 stroke-[1.5] text-[var(--accent-terracotta)]" />
              ) : (
                <CloudOff className="h-4 w-4 stroke-[1.5] text-[var(--ink-muted)]" />
              )}
              <span
                className={
                  syncState === 'synced'
                    ? 'text-[var(--accent-sage)]'
                    : syncState === 'syncing'
                      ? 'text-[var(--accent-gold)]'
                      : syncState === 'error'
                        ? 'text-[var(--accent-terracotta)]'
                        : 'text-[var(--ink-muted)]'
                }
              >
                {syncLabel}
              </span>
            </button>

            {syncPanelPresence.mounted && user ? (
              <div
                className={`fixed top-14 left-3 right-3 z-50 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] sm:right-auto sm:w-80 md:absolute md:top-10 md:left-0 ${
                  syncPanelPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                  <span className="truncate font-semibold text-[var(--ink-primary)]">
                    {user.email ?? user.id.slice(0, 8)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSyncPanelOpen(false)}
                    aria-label="Close sync details"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="mt-2 space-y-1.5 text-[var(--ink-muted)]">
                  <p>Account ID: {user.id.slice(0, 8)}...</p>
                  <p>Pending local writes: {pendingLocalCount}</p>
                  {syncError ? (
                    <div className="border border-[var(--accent-terracotta)]/60 bg-[var(--bg-surface)] p-2 text-[10px] leading-relaxed text-[var(--accent-terracotta)]">
                      {syncError}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(false);
                    }}
                    className="flex-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 py-1.5 text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncNow(true);
                    }}
                    className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                  >
                    Full Resync
                  </button>
                </div>

                <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Linked Profiles
                  </p>
                  <div className="mt-1.5 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Email</span>
                      <span
                        className={
                          linkedProviders.email
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.email ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-primary)]">Google</span>
                      <span
                        className={
                          linkedProviders.google
                            ? 'text-[var(--accent-sage)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        {linkedProviders.google ? 'Linked' : 'Not linked'}
                      </span>
                    </div>
                  </div>

                  {!linkedProviders.google ? (
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(false)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        {linkingProfile ? 'Linking...' : 'Link Google'}
                      </button>
                      <button
                        type="button"
                        disabled={linkingProfile}
                        onClick={() => void handleLinkGoogle(true)}
                        className="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                      >
                        Link + Calendar
                      </button>
                    </div>
                  ) : !gcalConnected ? (
                    <button
                      type="button"
                      disabled={linkingProfile}
                      onClick={() => void handleLinkGoogle(true)}
                      className="mt-2 w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
                    >
                      {linkingProfile ? 'Connecting...' : 'Connect Google Calendar'}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          <button
            type="button"
            tabIndex={settings.showTopBar ? 0 : -1}
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or run command"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] sm:hidden"
          >
            <Search className="h-4 w-4 stroke-[1.5]" />
          </button>

          <div className="relative hidden min-w-0 flex-1 items-center sm:flex">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 stroke-[1.5] text-[var(--ink-muted)]" />
            <input
              ref={searchInputRef}
              tabIndex={settings.showTopBar ? 0 : -1}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search (/)"
              aria-label="Search items"
              className="h-8 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-7 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            ) : null}
          </div>

          <div className="relative">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setMoreMenuOpen(false);
                setThemeMenuOpen((prev) => !prev);
              }}
              aria-label="Choose color theme"
              aria-expanded={themeMenuOpen}
              title="Choose color theme"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Palette className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span className="hidden sm:inline">{currentThemeLabel}</span>
            </button>

            {themeMenuPresence.mounted ? (
              <div
                className={`fixed top-14 right-3 left-3 z-50 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] sm:left-auto sm:w-80 md:absolute md:top-10 md:right-0 ${
                  themeMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-1.5">
                  {(
                    [
                      { id: 'evening', label: 'Evening', dot: '#1B1815' },
                      { id: 'paper', label: 'Paper', dot: '#F6F2E9' },
                      { id: 'system', label: 'System', dot: '#5C6E4E' },
                    ] as const
                  ).map((preset) => {
                    const active = settings.theme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={(e) => {
                          updateSettings(
                            { theme: preset.id },
                            { clientX: e.clientX, clientY: e.clientY }
                          );
                          setThemeMenuOpen(false);
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: preset.dot }}
                          className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setAllThemesOpen((prev) => !prev)}
                  className="mb-2 flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <span>Advanced: All themes ({THEME_OPTIONS.length})</span>
                  <span>{allThemesOpen ? 'Hide' : 'Show'}</span>
                </button>

                {allThemesOpen ? (
                <>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <input
                    type="search"
                    value={themeFilter}
                    onChange={(e) => setThemeFilter(e.target.value)}
                    placeholder={`Filter ${THEME_OPTIONS.length} themes...`}
                    aria-label="Filter themes"
                    className="h-7 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen(false)}
                    aria-label="Close theme picker"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>

                <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                  {(['Dark', 'Light'] as const).map((group) => {
                    const q = themeFilter.trim().toLowerCase();
                    const entries = THEME_OPTIONS.filter((t) => {
                      const matchesGroup = group === 'Light' ? Boolean(t.isLight) : !t.isLight;
                      if (!matchesGroup) return false;
                      if (!q) return true;
                      return (
                        t.label.toLowerCase().includes(q) ||
                        t.subtitle.toLowerCase().includes(q)
                      );
                    });
                    if (entries.length === 0) return null;
                    return (
                      <div key={group}>
                        <p className="mb-1.5 px-1 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          {group} ({entries.length})
                        </p>
                        <div className="grid grid-cols-2 gap-1">
                          {entries.map((opt) => {
                            const active = settings.theme === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  updateSettings(
                                    { theme: opt.id },
                                    { clientX: e.clientX, clientY: e.clientY }
                                  );
                                  setThemeMenuOpen(false);
                                }}
                                className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                                  active
                                    ? 'border-[var(--accent-sage)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                                    : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                                }`}
                              >
                                <span className="flex shrink-0 items-center gap-0.5">
                                  {opt.swatches.map((hex, i) => (
                                    <span
                                      key={i}
                                      style={{ backgroundColor: hex }}
                                      className="h-2.5 w-2.5 rounded-sm border border-[var(--border-hairline)]"
                                    />
                                  ))}
                                </span>
                                <span className="truncate text-[11px]">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              type="button"
              tabIndex={settings.showTopBar ? 0 : -1}
              onClick={() => {
                setThemeMenuOpen(false);
                setMoreMenuOpen((prev) => !prev);
              }}
              aria-label="More workspace options"
              aria-expanded={moreMenuOpen}
              title="Feedback, Layout & Shortcuts"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
            </button>

            {moreMenuPresence.mounted ? (
              <div
                className={`absolute top-10 right-0 z-50 w-56 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 font-mono text-[11px] ${
                  moreMenuPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--accent-peach)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Send Feedback</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setAccessibilityOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Layout &amp; Settings</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+,</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setPaletteOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Command Palette</span>
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">Cmd+K</span>
                </button>
                {geminiOrbHidden ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setGeminiOrbHidden(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--accent-gold)] transition-colors hover:bg-[var(--bg-surface)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Show Gemini AI</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {authReady ? (
            user ? (
              <button
                type="button"
                tabIndex={settings.showTopBar ? 0 : -1}
                onClick={() => void signOut()}
                title={`Signed in as ${user.email ?? 'account'} — click to sign out`}
                aria-label="Sign out"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : (
              <Link
                href="/login"
                tabIndex={settings.showTopBar ? 0 : -1}
                className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--accent-strong)] bg-[var(--accent-strong)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90"
              >
                <LogIn className="h-4 w-4 stroke-[1.5]" />
                <span>Sign in</span>
              </Link>
            )
          ) : null}
        </div>
      </header>

      {/* Edge-to-edge 2-pane body */}
      <div className="relative flex min-h-0 flex-1">
        {/* Half-disc left hover trigger (>0.3s hover reveals left rail) */}
        {settings.autoHideRails && !settings.showLeftRail && !hoverLeftOpen ? (
          <div
            aria-label="Hover to open Knowted sidebar"
            title="Hover for 0.3s to open Knowted sidebar"
            onMouseEnter={() => scheduleHoverLeft(true)}
            onMouseLeave={() => scheduleHoverLeft(false)}
            className="fixed top-1/2 left-0 z-30 hidden h-16 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-full border border-l-0 border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 text-[var(--accent-sage)] transition-all duration-300 hover:w-6 hover:border-[var(--accent-sage)] md:flex"
          >
            <ChevronRight className="h-3.5 w-3.5 stroke-[1.75]" />
          </div>
        ) : null}

        {/* Pane 1 (Tablet & Desktop >=768px): Resizable, Hover-Bubble & Pinnable Left Nav Rail */}
        <div
          style={{ order: settings.paneOrder.indexOf('left') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'left') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('left')}
          className="flex shrink-0"
        >
          <LeftNavRail
            activeSection={activeSection}
            counts={sectionCounts}
            pinned={settings.showLeftRail}
            hovered={hoverLeftOpen}
            width={settings.leftRailWidth}
            dragging={draggingLeft}
            onSelectSection={handleLeftSelectSection}
            onTogglePin={handleLeftTogglePin}
            onMouseEnter={handleLeftMouseEnter}
            onMouseLeave={handleLeftMouseLeave}
            onDragStartPane={() => setDraggedPane('left')}
            paletteKey={settings.shortcuts.openPalette}
            onOpenPalette={() => setPaletteOpen(true)}
            onOpenSettings={() => setAccessibilityOpen(true)}
            onExportBackup={handleExportBackup}
            profile={user ? profile : null}
            onOpenProfile={() => {
              setProfileIsSetup(false);
              setProfileDialogOpen(true);
            }}
          />
        </div>

        {settings.showLeftRail ? (
          <div
            style={{ order: settings.paneOrder.indexOf('left') * 2 + 1 }}
            className="hidden md:flex"
          >
            <ResizeHandle
              label="Resize left navigation rail"
              value={settings.leftRailWidth}
              min={180}
              max={380}
              direction="grow-right"
              onChange={(next) => updateSettings({ leftRailWidth: next })}
              onDraggingChange={setDraggingLeft}
            />
          </div>
        ) : null}

        {/* Pane 2: Center Workspace (flex-1) */}
        <main
          style={{ order: settings.paneOrder.indexOf('center') * 2 }}
          onDragOver={(e) => {
            if (draggedPane && draggedPane !== 'center') e.preventDefault();
          }}
          onDrop={() => handleSwapMainPane('center')}
          className="flex min-w-0 flex-1 flex-col [contain:layout_style]"
        >
          {/* Mobile (<768px) Bottom Thumb-Zone Navigation: Today | Notes | (+) | Capture | More */}
          <section className="order-2 shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
            <nav
              aria-label="Mobile sections"
              className="grid grid-cols-5 items-center gap-1"
            >
              {(
                [
                  { id: 'agenda', label: 'Today', section: 'agenda' as NavSection },
                  { id: 'notes', label: 'Notes', section: 'notes' as NavSection },
                ] as const
              ).map((nav) => {
                const isActive = activeSection === nav.section;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => handleSelectSection(nav.section)}
                    className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <MobileNavIcon section={nav.section} />
                    <span className="truncate">{nav.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileAddOpen(true)}
                aria-label="Quick capture"
                className="mx-auto inline-flex h-10 w-12 items-center justify-center rounded-md border border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)] shadow-none hover:opacity-90"
              >
                <Plus className="h-5 w-5 stroke-[2]" />
              </button>

              <button
                type="button"
                onClick={() => handleSelectSection('quick')}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'quick'
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MobileNavIcon section="quick" />
                <span className="truncate">Capture</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className={`inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-medium transition-colors ${
                  activeSection === 'git' || activeSection === 'git-inspector'
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <MoreHorizontal className="h-4 w-4 stroke-[1.5]" />
                <span className="truncate">More</span>
              </button>
            </nav>
          </section>

          {/* Center workspace content */}
          <section
            aria-label="Workspace content"
            className="order-1 min-h-0 flex-1 overflow-hidden md:order-2"
          >
            <Toast
              open={Boolean(undoState)}
              message={
                undoState
                  ? `Deleted "${undoState.item.title || 'item'}"`
                  : ''
              }
              actionLabel="Undo"
              onAction={handleUndoDelete}
              onDismiss={() => {
                if (undoState) window.clearTimeout(undoState.timerId);
                setUndoState(null);
              }}
            />

            <ErrorBoundary
              key={activeSection}
              paneName={
                activeSection === 'notes'
                  ? 'Notes'
                  : activeSection === 'quick'
                    ? 'Capture'
                    : activeSection === 'git'
                      ? 'Git Sandbox'
                      : activeSection === 'git-inspector'
                        ? 'Git Inspector'
                        : 'Today'
              }
            >
            <div key={activeSection} className="pos-flow-in h-full min-h-0">
            {activeSection === 'notes' ? (
              <NotesWorkspace
                notes={notesList}
                userId={user?.id ?? null}
                folders={folders}
                searchQuery={searchQuery}
                showNavigator={settings.showNavigator}
                onToggleNavigator={() =>
                  updateSettings({ showNavigator: !settings.showNavigator })
                }
                navigatorSide={settings.navigatorSide}
                onNavigatorSideChange={(side) =>
                  updateSettings({ navigatorSide: side })
                }
                explorerWidth={settings.explorerWidth}
                onExplorerWidthChange={(width) =>
                  updateSettings({ explorerWidth: width })
                }
                navigatorSplitHeight={settings.navigatorSplitHeight}
                onNavigatorSplitHeightChange={(height) =>
                  updateSettings({ navigatorSplitHeight: height })
                }
                htmlSplitWidth={settings.htmlSplitWidth}
                onHtmlSplitWidthChange={(width) =>
                  updateSettings({ htmlSplitWidth: width })
                }
                terminalHeight={settings.terminalHeight}
                onTerminalHeightChange={(height) =>
                  updateSettings({ terminalHeight: height })
                }
                onCreateNote={handleCreateNote}
                onUpdateNote={handleUpdateItem}
                onDeleteNote={handleSoftDelete}
                onCreateFolder={(name, parentId) =>
                  handleCreateFolder('notes', name, parentId)
                }
                onRenameFolder={handleRenameFolder}
                onDeleteFolder={handleDeleteFolder}
                onImportDirectory={handleImportNotesDirectory}
                onActiveNoteChange={setActiveNoteId}
                autoSave={settings.autoSave}
                showLineNumbers={settings.showLineNumbers}
                wordWrap={settings.wordWrap}
                tabSize={settings.tabSize}
                enableAutocomplete={settings.enableAutocomplete}
              />
            ) : activeSection === 'quick' ? (
              !hydrated ? (
                <CaptureListSkeleton />
              ) : (
                <AppleNotesQuick
                  items={quickList}
                  notesFolders={folders.filter((f) => f.section === 'checklists')}
                  codebaseFolders={folders.filter((f) => f.section === 'notes')}
                  searchQuery={searchQuery}
                  onCreateQuickNote={handleCreateQuickNoteDirect}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleSoftDelete}
                  onCreateNotesFolder={(name, parentId) =>
                    handleCreateFolder('checklists', name, parentId)
                  }
                  onDeleteNotesFolder={handleDeleteFolder}
                  onInsertToCodebases={handleInsertNotesToCodebases}
                  onCaptureToTask={handleCaptureToTask}
                  onConvertNoteToTask={handleConvertNoteToTask}
                  captureInputRef={captureInputRef}
                />
              )
            ) : activeSection === 'git' ? (
              <GitWorkspace mode="sandbox" />
            ) : activeSection === 'git-inspector' ? (
              <GitWorkspace mode="inspector" />
            ) : (
              <div
                style={{ padding: 'var(--space-panel)' }}
                className="h-full overflow-y-auto"
              >
                <AgendaView
                  items={items}
                  nowMs={nowMs}
                  calendarEvents={calendarEvents}
                  gcalConnected={gcalConnected}
                  gcalLoading={gcalLoading}
                  isSignedIn={Boolean(user)}
                  searchQuery={searchQuery}
                  onRefreshCalendar={() => void refreshCalendar()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onCreateDeadline={handleCreateTask}
                  onToggleComplete={handleToggleComplete}
                  onUpdate={handleUpdateItem}
                  onDelete={handleSoftDelete}
                />
              </div>
            )}
            </div>
            </ErrorBoundary>
          </section>

          {/* Desktop quiet bottom status line */}
          <footer className="order-3 hidden h-7 shrink-0 items-center justify-between border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 font-mono text-[11px] text-[var(--text-muted)] md:flex">
            <StatusChip
              state={
                !user
                  ? 'local-only'
                  : syncState === 'synced'
                    ? 'synced'
                    : syncState === 'syncing'
                      ? 'syncing'
                      : syncState === 'error'
                        ? 'error'
                        : 'local-only'
              }
              pendingCount={pendingLocalCount}
            />
            <div className="flex items-center gap-3">
              <span>{currentThemeLabel}</span>
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile (+) Quick Capture Bottom Sheet */}
      <Sheet
        open={mobileAddOpen}
        onClose={() => setMobileAddOpen(false)}
        title="New Capture"
      >
        <form onSubmit={handleMobileAddSubmit}>
          <div className="mb-3 flex gap-1.5 font-mono text-xs">
            {(
              [
                { id: 'quick', label: 'Quick note' },
                { id: 'task', label: 'Task' },
                { id: 'shopping', label: 'Checklist' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileAddType(t.id)}
                className={`min-h-[36px] flex-1 rounded-[var(--radius-sm)] border py-1.5 ${
                  mobileAddType === t.id
                    ? 'border-[var(--accent-strong)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                    : 'border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            autoFocus
            value={mobileAddTitle}
            onChange={(e) => setMobileAddTitle(e.target.value)}
            placeholder={
              mobileAddType === 'quick'
                ? 'Jot a thought...'
                : mobileAddType === 'task'
                  ? 'Task title...'
                  : 'Checklist item...'
            }
            className="mb-2.5 h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
          {mobileAddType === 'task' ? (
            <input
              type="datetime-local"
              value={mobileAddDue}
              onChange={(e) => setMobileAddDue(e.target.value)}
              className="mb-3 h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text)]"
            />
          ) : null}
          <button
            type="submit"
            className="h-11 w-full rounded-[var(--radius-sm)] bg-[var(--accent-strong)] font-mono text-xs font-medium text-[var(--on-accent)]"
          >
            Save
          </button>
        </form>
      </Sheet>

      {/* Mobile More Bottom Sheet */}
      <Sheet
        open={mobileMoreOpen}
        onClose={() => setMobileMoreOpen(false)}
        title="Tools & Settings"
      >
        <div className="space-y-1 font-mono text-xs">
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              handleSelectSection('git');
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
          >
            <GitBranch className="h-4 w-4 stroke-[1.5]" />
            <span>Git Sandbox</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              handleSelectSection('git-inspector');
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
          >
            <FolderGit2 className="h-4 w-4 stroke-[1.5]" />
            <span>Git Inspector</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setAccessibilityOpen(true);
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--text)] hover:bg-[var(--bg-surface)]"
          >
            <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" />
            <span>Settings &amp; Themes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false);
              setFeedbackOpen(true);
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-left text-[var(--accent-peach)] hover:bg-[var(--bg-surface)]"
          >
            <MessageSquarePlus className="h-4 w-4 stroke-[1.5]" />
            <span>Send Feedback</span>
          </button>
        </div>
      </Sheet>

      <CommandPalette
        open={paletteOpen}
        items={items}
        onClose={() => setPaletteOpen(false)}
        onStartCapture={focusCapture}
        onSelectSection={handleSelectSection}
        onToggleComplete={handleToggleComplete}
        onSetSearch={setSearchQuery}
        onToggleTheme={cycleTheme}
        onToggleLeftRail={() =>
          updateSettings({ showLeftRail: !settings.showLeftRail })
        }
        onToggleRightRail={() =>
          updateSettings({ showRightRail: !settings.showRightRail })
        }
        onOpenAccessibility={() => setAccessibilityOpen(true)}
        shortcuts={settings.shortcuts}
        onUpdateShortcuts={(next) => updateSettings({ shortcuts: next })}
      />

      <AccessibilityModal
        open={accessibilityOpen}
        settings={settings}
        onUpdate={updateSettings}
        onResetLayout={resetLayout}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onClose={() => setAccessibilityOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <FeedbackModal
        open={feedbackOpen}
        userEmail={user?.email ?? null}
        onClose={() => setFeedbackOpen(false)}
      />

      {user ? (
        <ProfileDialog
          open={profileDialogOpen}
          isSetup={profileIsSetup}
          userId={user.id}
          profile={profile}
          onSaved={(next) => setProfile(next)}
          onExportData={handleExportBackup}
          onDeletedAccount={() => {
            setProfile(null);
            router.push('/login');
          }}
          onClose={() => setProfileDialogOpen(false)}
        />
      ) : null}

      <FloatingGemini
        items={items}
        folders={folders}
        activeNote={activeNote}
        onApplyNoteBody={handleApplyCopilotBody}
        hidden={geminiOrbHidden}
        onHideChange={setGeminiOrbHidden}
      />

      <ErrorToast />
    </div>
  );
}
```

### `src/components/left-nav-rail.tsx`

```tsx
'use client';

import { memo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FolderGit2,
  GitBranch,
  GripVertical,
  PanelLeftClose,
  Pin,
  Search,
  SlidersHorizontal,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PRIMARY_NAV_SECTIONS,
  SECONDARY_NAV_SECTIONS,
  type NavSection,
} from '@/lib/items/constants';
import { Kbd, Avatar } from '@/components/ui';
import type { UserProfile } from '@/components/profile-dialog';

interface LeftNavRailProps {
  activeSection: NavSection;
  counts: Record<NavSection, number>;
  pinned: boolean;
  hovered: boolean;
  width: number;
  dragging: boolean;
  onSelectSection: (section: NavSection) => void;
  onTogglePin: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onDragStartPane?: () => void;
  paletteKey?: string;
  onOpenPalette?: () => void;
  onOpenSettings?: () => void;
  onExportBackup?: () => void;
  profile?: UserProfile | null;
  onOpenProfile?: () => void;
}

function SectionIcon({ section }: { section: NavSection }) {
  const cls = 'h-4 w-4 shrink-0 stroke-[1.5]';
  switch (section) {
    case 'quick':
      return <Zap className={cls} />;
    case 'notes':
      return <FileText className={cls} />;
    case 'git':
      return <GitBranch className={cls} />;
    case 'git-inspector':
      return <FolderGit2 className={cls} />;
    case 'agenda':
      return <Calendar className={cls} />;
  }
}

export const LeftNavRail = memo(function LeftNavRail({
  activeSection,
  counts,
  pinned,
  hovered,
  width,
  dragging,
  onSelectSection,
  onTogglePin,
  onMouseEnter,
  onMouseLeave,
  onDragStartPane,
  paletteKey = 'k',
  onOpenPalette,
  onOpenSettings,
  onExportBackup,
  profile,
  onOpenProfile,
}: LeftNavRailProps) {
  const isFloating = !pinned;
  const isVisible = pinned || hovered;
  const [toolsOpen, setToolsOpen] = useState(
    activeSection === 'git' || activeSection === 'git-inspector'
  );

  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={!isVisible}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ width: isVisible ? `${width}px` : '0px' }}
      className={`${
        isFloating
          ? 'fixed top-0 bottom-0 left-0 z-40 will-change-[transform,opacity]'
          : 'relative shrink-0'
      } hidden overflow-hidden bg-[var(--bg-surface)] md:flex md:flex-col ${
        isVisible
          ? 'border-r border-[var(--border-hairline)] opacity-100 translate-x-0'
          : 'pointer-events-none border-r-0 opacity-0 -translate-x-4'
      } ${
        dragging
          ? 'transition-none'
          : 'transition-[width,transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
    >
      <div
        style={{ width: `${width}px` }}
        className="flex min-h-0 flex-1 flex-col justify-between"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div
            draggable={Boolean(onDragStartPane)}
            onDragStart={() => onDragStartPane?.()}
            title="Drag to rearrange sidebar position"
            className="mb-3 flex cursor-grab items-center justify-between gap-2 px-1 active:cursor-grabbing"
          >
            <div className="flex items-center gap-2">
              <GripVertical className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--ink-muted)] opacity-50" />
              <img
                src="/icon-192.png"
                alt="Knowted logo"
                className="h-5 w-5 shrink-0 rounded-md border border-[var(--border-hairline)] object-cover"
              />
              <span className="font-serif text-base font-medium tracking-tight text-[var(--ink-primary)]">
                Knowted
              </span>
            </div>
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? 'Collapse sidebar (Cmd+B)' : 'Pin sidebar open'}
              aria-label={pinned ? 'Collapse sidebar' : 'Pin sidebar open'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              {pinned ? (
                <PanelLeftClose className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <Pin className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
              )}
            </button>
          </div>

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mb-3 flex h-8 w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Search</span>
            </span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          <nav aria-label="Primary sections" className="space-y-1">
            {PRIMARY_NAV_SECTIONS.map((entry) => {
              const isActive = activeSection === entry.section;
              const count = counts[entry.section];

              return (
                <button
                  key={entry.section}
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={() => onSelectSection(entry.section)}
                  className={`flex min-h-[34px] w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                    isActive
                      ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'border-transparent text-[var(--ink-primary)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <SectionIcon section={entry.section} />
                    <span>{entry.label}</span>
                  </span>
                  {count > 0 ? (
                    <span
                      className={`font-mono text-[11px] ${
                        isActive
                          ? 'text-[var(--on-accent)] opacity-90'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Tools</span>
            </span>
            {toolsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 stroke-[1.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
          </button>

          {toolsOpen ? (
            <div className="mt-1 space-y-0.5 pl-1">
              {SECONDARY_NAV_SECTIONS.map((entry) => {
                const isActive = activeSection === entry.section;
                return (
                  <button
                    key={entry.section}
                    type="button"
                    tabIndex={isVisible ? 0 : -1}
                    onClick={() => onSelectSection(entry.section)}
                    className={`flex min-h-[32px] w-full items-center justify-between rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <SectionIcon section={entry.section} />
                      <span>{entry.label}</span>
                    </span>
                    {counts[entry.section] > 0 ? (
                      <span className="font-mono text-[10px]">
                        {counts[entry.section]}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {onExportBackup ? (
                <button
                  type="button"
                  tabIndex={isVisible ? 0 : -1}
                  onClick={onExportBackup}
                  className="flex min-h-[32px] w-full items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
                >
                  <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Export backup</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {onOpenSettings ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenSettings}
              className="mt-0.5 flex min-h-[32px] w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Settings</span>
              </span>
              <kbd className="font-mono text-[10px]">⌘,</kbd>
            </button>
          ) : null}

          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => onOpenPalette?.()}
            className="mt-1 flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-left font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text)]"
          >
            <span>Keyboard shortcuts</span>
            <Kbd shortcut={paletteKey} mod />
          </button>

          {profile && onOpenProfile ? (
            <button
              type="button"
              tabIndex={isVisible ? 0 : -1}
              onClick={onOpenProfile}
              className="mt-2 flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] p-2 text-left transition-colors hover:border-[var(--accent)]"
            >
              <Avatar
                seed={profile.avatar_seed}
                label={profile.display_name || profile.handle}
                size={28}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[var(--text)]">
                  {profile.display_name || profile.handle}
                </p>
                <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  @{profile.handle}
                </p>
              </div>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
});
```

### `src/components/notes-workspace.tsx`

```tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Columns2,
  FilePlus,
  FileText,
  Folder as FolderIcon,
  Globe,
  PanelLeft,
  Plus,
  Terminal,
  X,
} from 'lucide-react';
import type { HtmlPreviewPayload } from '@/components/code-block-renderer';
import { FolderTree } from '@/components/folder-tree';
import { NoteEditor } from '@/components/note-editor';
import { ResizeHandle } from '@/components/resize-handle';
import dynamic from 'next/dynamic';
import type { TerminalOutputPayload } from '@/components/terminal-panel';

const TerminalPanel = dynamic(
  () => import('@/components/terminal-panel').then((m) => m.TerminalPanel),
  { ssr: false }
);
import { formatTimestamp } from '@/lib/items/constants';
import { buildFolderPath, type FolderSelection } from '@/lib/items/folders';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

export interface NotesImportSummary {
  folderCount: number;
  noteCount: number;
  skippedCount: number;
  rootFolderId: string | null;
}

const HTML_TAB_ID = '__html_preview__';
const TERMINAL_TAB_ID = '__terminal__';

interface NotesWorkspaceProps {
  notes: Item[];
  userId: string | null;
  folders: Folder[];
  searchQuery: string;
  showNavigator: boolean;
  onToggleNavigator: () => void;
  navigatorSide?: 'left' | 'right';
  onNavigatorSideChange?: (side: 'left' | 'right') => void;
  explorerWidth: number;
  onExplorerWidthChange: (width: number) => void;
  navigatorSplitHeight?: number;
  onNavigatorSplitHeightChange?: (height: number) => void;
  htmlSplitWidth: number;
  onHtmlSplitWidthChange: (width: number) => void;
  terminalHeight: number;
  onTerminalHeightChange: (height: number) => void;
  onCreateNote: (folderId: string | null) => Item;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'folder_id' | 'attachments'>>
  ) => void;
  onDeleteNote: (note: Item) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onImportDirectory: (
    files: FileList,
    targetParentId: string | null
  ) => Promise<NotesImportSummary>;
  onActiveNoteChange?: (noteId: string | null) => void;
  autoSave?: boolean;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
  tabSize?: 2 | 4;
  enableAutocomplete?: boolean;
}

export function NotesWorkspace({
  notes,
  userId,
  folders,
  searchQuery,
  showNavigator,
  onToggleNavigator,
  navigatorSide = 'left',
  onNavigatorSideChange,
  explorerWidth,
  onExplorerWidthChange,
  navigatorSplitHeight = 240,
  onNavigatorSplitHeightChange,
  htmlSplitWidth,
  onHtmlSplitWidthChange,
  terminalHeight,
  onTerminalHeightChange,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onImportDirectory,
  onActiveNoteChange,
  autoSave = true,
  showLineNumbers = true,
  wordWrap = true,
  tabSize = 2,
  enableAutocomplete = true,
}: NotesWorkspaceProps) {
  const [selectedFolder, setSelectedFolder] = useState<FolderSelection>('all');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'folders' | 'list'>('folders');
  const [mobileEditorTab, setMobileEditorTab] = useState<
    'note' | 'terminal' | 'preview'
  >('note');
  const [draggingNavPane, setDraggingNavPane] = useState(false);
  const navigatorPresence = useAnimatedPresence(showNavigator, 320);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(60);

  // VS Code HTML/CSS Preview tab & split state
  const [htmlPreview, setHtmlPreview] = useState<HtmlPreviewPayload | null>(
    null
  );
  const [htmlSplitOpen, setHtmlSplitOpen] = useState(false);

  // VS Code Terminal state (docked below or open as tab)
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalAsTab, setTerminalAsTab] = useState(false);
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [terminalOutput, setTerminalOutput] =
    useState<TerminalOutputPayload | null>(null);
  const [stdinText, setStdinText] = useState('');

  const noteFolders = useMemo(
    () => folders.filter((f) => f.section === 'notes'),
    [folders]
  );

  const folderPathMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of noteFolders) {
      map.set(f.id, buildFolderPath(noteFolders, f.id));
    }
    return map;
  }, [noteFolders]);

  const notesById = useMemo(
    () => new Map(notes.map((n) => [n.id, n])),
    [notes]
  );

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const folderIds = new Set(noteFolders.map((f) => f.id));

    return notes
      .filter((note) => {
        if (selectedFolder === 'root') {
          if (note.folder_id && folderIds.has(note.folder_id)) return false;
        } else if (selectedFolder !== 'all') {
          if (note.folder_id !== selectedFolder) return false;
        }

        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.body.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }, [notes, noteFolders, selectedFolder, searchQuery]);

  const validOpenNoteTabs = useMemo(
    () => openNoteIds.filter((id) => notesById.has(id)),
    [openNoteIds, notesById]
  );

  const resolvedActiveTabId = useMemo(() => {
    if (activeTabId === HTML_TAB_ID && htmlPreview && !htmlSplitOpen) {
      return HTML_TAB_ID;
    }
    if (activeTabId === TERMINAL_TAB_ID && terminalAsTab) {
      return TERMINAL_TAB_ID;
    }
    if (activeTabId && notesById.has(activeTabId)) {
      return activeTabId;
    }
    if (validOpenNoteTabs.length > 0) {
      return validOpenNoteTabs[0];
    }
    return visibleNotes[0]?.id ?? null;
  }, [
    activeTabId,
    htmlPreview,
    htmlSplitOpen,
    terminalAsTab,
    notesById,
    validOpenNoteTabs,
    visibleNotes,
  ]);

  const activeNote = useMemo(() => {
    if (
      resolvedActiveTabId &&
      resolvedActiveTabId !== HTML_TAB_ID &&
      resolvedActiveTabId !== TERMINAL_TAB_ID
    ) {
      return notesById.get(resolvedActiveTabId) ?? null;
    }
    const lastNoteId = validOpenNoteTabs[0] ?? visibleNotes[0]?.id ?? null;
    return lastNoteId ? notesById.get(lastNoteId) ?? null : null;
  }, [resolvedActiveTabId, notesById, validOpenNoteTabs, visibleNotes]);

  const targetCreateFolderId =
    selectedFolder === 'all' || selectedFolder === 'root'
      ? null
      : selectedFolder;

  function openNoteTab(noteId: string) {
    setOpenNoteIds((prev) =>
      prev.includes(noteId) ? prev : [...prev, noteId]
    );
    setActiveTabId(noteId);
    setMobileSheetOpen(true);
  }

  function closeNoteTab(noteId: string) {
    setOpenNoteIds((prev) => {
      const next = prev.filter((id) => id !== noteId);
      if (activeTabId === noteId) {
        setActiveTabId(next[next.length - 1] ?? null);
      }
      return next;
    });
  }

  function handleCreateNoteInFolder(folderId: string | null) {
    const created = onCreateNote(folderId);
    setSelectedFolder(folderId ?? 'root');
    openNoteTab(created.id);
  }

  useEffect(() => {
    onActiveNoteChange?.(activeNote?.id ?? null);
  }, [activeNote?.id, onActiveNoteChange]);

  async function handleImport(files: FileList, targetParentId: string | null) {
    setImporting(true);
    setImportStatus(null);
    try {
      const summary = await onImportDirectory(files, targetParentId);
      if (summary.rootFolderId) {
        setSelectedFolder(summary.rootFolderId);
      }
      const skippedPart =
        summary.skippedCount > 0 ? ` (${summary.skippedCount} skipped)` : '';
      setImportStatus(
        `Imported ${summary.noteCount} notes across ${summary.folderCount} folders${skippedPart}.`
      );
    } catch {
      setImportStatus('Import failed. Please try selecting a smaller folder.');
    } finally {
      setImporting(false);
    }
  }

  function handleTerminalDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = terminalHeight;

    function onMove(ev: PointerEvent) {
      const delta = startY - ev.clientY;
      onTerminalHeightChange(Math.min(420, Math.max(120, Math.round(startH + delta))));
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function handleNavigatorSplitDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = navigatorSplitHeight;

    function onMove(ev: PointerEvent) {
      const delta = ev.clientY - startY;
      onNavigatorSplitHeightChange?.(
        Math.min(480, Math.max(120, Math.round(startH + delta)))
      );
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  return (
    <div
      className={`flex h-full min-h-0 flex-col gap-2 p-1.5 md:p-2.5 ${
        navigatorSide === 'right' ? 'md:flex-row-reverse' : 'md:flex-row'
      }`}
    >
      {/* Hideable & Resizable Navigator + Notes List */}
      {navigatorPresence.mounted ? (
        <>
          <div
            onDragOver={(e) => {
              if (draggingNavPane) e.preventDefault();
            }}
            onDrop={() => {
              if (draggingNavPane) {
                setDraggingNavPane(false);
              }
            }}
            style={
              {
                '--explorer-w': navigatorPresence.closing
                  ? '0px'
                  : `${explorerWidth}px`,
              } as React.CSSProperties
            }
            className={`flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border bg-[var(--bg-surface)]/45 transition-[width,transform,opacity,border-color] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:w-[var(--explorer-w)] md:flex-none md:shrink-0 ${
              navigatorPresence.closing
                ? 'pointer-events-none border-transparent opacity-0 ' +
                  (navigatorSide === 'right' ? 'translate-x-5' : '-translate-x-5')
                : 'border-[var(--border-hairline)] opacity-100 translate-x-0'
            }`}
          >
            {/* Mobile-only 2-tab switcher: Folders vs Notes list (no stacked clutter) */}
            <div className="flex shrink-0 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] md:hidden">
              <button
                type="button"
                onClick={() => setMobileView('folders')}
                className={`flex-1 py-2.5 font-mono text-xs font-medium transition-colors ${
                  mobileView === 'folders'
                    ? 'border-b-2 border-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Folders
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`flex-1 py-2.5 font-mono text-xs font-medium transition-colors ${
                  mobileView === 'list'
                    ? 'border-b-2 border-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Notes ({visibleNotes.length})
              </button>
            </div>

            <div
              className={
                mobileView === 'folders'
                  ? 'flex min-h-0 flex-1 flex-col md:block md:flex-none'
                  : 'hidden md:block'
              }
            >
              <FolderTree
                section="notes"
                folders={noteFolders}
                items={notes}
                selectedFolder={selectedFolder}
                onSelectFolder={(sel) => {
                  setSelectedFolder(sel);
                  setVisibleLimit(60);
                  setMobileView('list');
                }}
                onCreateFolder={onCreateFolder}
                onRenameFolder={onRenameFolder}
                onDeleteFolder={(folderId) => {
                  if (selectedFolder === folderId) {
                    setSelectedFolder('all');
                  }
                  onDeleteFolder(folderId);
                }}
                onCreateItemInFolder={handleCreateNoteInFolder}
                onImportDirectory={(files, targetParentId) =>
                  void handleImport(files, targetParentId)
                }
                importing={importing}
                compact={explorerWidth < 255}
                fullHeightMobile
                desktopHeight={navigatorSplitHeight}
                onHideNavigator={onToggleNavigator}
                onDragStartNavigator={() => setDraggingNavPane(true)}
                itemNoun="Note"
              />
            </div>

            {onNavigatorSplitHeightChange ? (
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize Navigator folders and notes list"
                onPointerDown={handleNavigatorSplitDrag}
                className="hidden h-[6px] shrink-0 cursor-row-resize items-center justify-center md:flex"
              >
                <span className="h-[2px] w-10 rounded-full bg-[var(--border-hairline)] transition-colors hover:bg-[var(--accent-sage)]" />
              </div>
            ) : null}

            {importStatus ? (
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] text-[var(--accent-sage)]">
                <span className="truncate">{importStatus}</span>
                <button
                  type="button"
                  onClick={() => setImportStatus(null)}
                  aria-label="Dismiss import message"
                  className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            <div
              className={`${
                mobileView === 'list' ? 'flex' : 'hidden md:flex'
              } items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1.5`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileView('folders')}
                  className="inline-flex h-7 shrink-0 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-[11px] text-[var(--ink-primary)] md:hidden"
                >
                  <ArrowLeft className="h-3 w-3 stroke-[1.5]" />
                  <span>Folders</span>
                </button>
                <span className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                  {selectedFolder === 'all'
                    ? 'All Notes'
                    : selectedFolder === 'root'
                      ? 'Root Directory'
                      : folderPathMap.get(selectedFolder) ?? 'Folder'}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {visibleNotes.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
                  className="inline-flex h-7 items-center gap-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 font-mono text-[11px] text-[var(--on-accent)] md:hidden"
                >
                  <FilePlus className="h-3 w-3 stroke-[1.5]" />
                  <span>New</span>
                </button>
              </div>
            </div>

            <div
              className={`${
                mobileView === 'list' ? 'block' : 'hidden md:block'
              } min-h-0 flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]`}
            >
              {visibleNotes.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="font-serif text-sm text-[var(--ink-primary)]">
                    No notes in this folder.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 font-mono text-xs text-[var(--on-accent)] hover:opacity-90"
                  >
                    <FilePlus className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>New Note Here</span>
                  </button>
                </div>
              ) : (
                <>
                  {visibleNotes.slice(0, visibleLimit).map((note) => {
                    const isSelected = activeNote?.id === note.id;
                    const folderLabel = note.folder_id
                      ? folderPathMap.get(note.folder_id) ?? null
                      : null;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => openNoteTab(note.id)}
                        className={`block w-full px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-sage)] ${
                          isSelected
                            ? 'bg-[var(--bg-surface)] border-l-2 border-l-[var(--accent-sage)]'
                            : 'hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <p className="truncate font-serif text-sm font-medium text-[var(--ink-primary)]">
                          {note.title || 'Untitled note'}
                        </p>
                        <p className="mt-0.5 line-clamp-1 font-sans text-xs text-[var(--ink-muted)]">
                          {note.body || 'Empty note'}
                        </p>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[var(--ink-muted)]">
                          <span>{formatTimestamp(note.updated_at)}</span>
                          {folderLabel ? (
                            <span className="inline-flex items-center gap-1 truncate text-[var(--accent-peach)]">
                              <FolderIcon className="h-2.5 w-2.5 shrink-0 stroke-[1.5]" />
                              <span className="truncate">{folderLabel}</span>
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                  {visibleNotes.length > visibleLimit ? (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 60)}
                      className="block w-full py-2.5 text-center font-mono text-[11px] text-[var(--accent-sage)] hover:bg-[var(--bg-surface)]"
                    >
                      Show 60 more ({visibleNotes.length - visibleLimit}{' '}
                      remaining)
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {showNavigator ? (
            <ResizeHandle
              label="Resize Notes navigator"
              value={explorerWidth}
              min={160}
              max={440}
              direction={navigatorSide === 'right' ? 'grow-left' : 'grow-right'}
              onChange={onExplorerWidthChange}
            />
          ) : null}
        </>
      ) : null}

      {/* Desktop VS Code Tabs + Editor + Split HTML Preview + Terminal */}
      <div
        onDragOver={(e) => {
          if (draggingNavPane) e.preventDefault();
        }}
        onDrop={() => {
          if (draggingNavPane) {
            setDraggingNavPane(false);
            onNavigatorSideChange?.(
              navigatorSide === 'left' ? 'right' : 'left'
            );
          }
        }}
        className="hidden min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/30 md:flex"
      >
        {/* VS Code Tab Bar */}
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
            {!showNavigator ? (
              <button
                type="button"
                onClick={onToggleNavigator}
                title="Show Navigator"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 border-r border-[var(--border-hairline)] px-2.5 font-mono text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <PanelLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Navigator</span>
              </button>
            ) : null}

            {validOpenNoteTabs.map((noteId) => {
              const tabNote = notesById.get(noteId);
              if (!tabNote) return null;
              const isActive = resolvedActiveTabId === noteId;
              return (
                <div
                  key={noteId}
                  className={`group flex h-9 max-w-[180px] shrink-0 items-center border-r border-[var(--border-hairline)] ${
                    isActive
                      ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTabId(noteId)}
                    className="flex h-full min-w-0 flex-1 items-center gap-1.5 px-3 text-left font-mono text-[11px]"
                  >
                    <FileText className="h-3 w-3 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
                    <span className="truncate">
                      {tabNote.title || 'Untitled'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => closeNoteTab(noteId)}
                    aria-label="Close tab"
                    className="mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center text-[var(--ink-muted)] opacity-0 hover:text-[var(--ink-primary)] group-hover:opacity-100"
                  >
                    <X className="h-3 w-3 stroke-[1.5]" />
                  </button>
                </div>
              );
            })}

            {htmlPreview && !htmlSplitOpen ? (
              <div
                className={`group flex h-9 shrink-0 items-center border-r border-[var(--border-hairline)] ${
                  resolvedActiveTabId === HTML_TAB_ID
                    ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(HTML_TAB_ID)}
                  className="flex h-full items-center gap-1.5 px-3 font-mono text-[11px]"
                >
                  <Globe className="h-3 w-3 stroke-[1.5] text-[var(--accent-sage)]" />
                  <span>{htmlPreview.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlSplitOpen(true);
                    if (activeTabId === HTML_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  title="Split Preview Right"
                  aria-label="Split Preview Right"
                  className="inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <Columns2 className="h-3 w-3 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlPreview(null);
                    setHtmlSplitOpen(false);
                    if (activeTabId === HTML_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  aria-label="Close HTML preview tab"
                  className="mr-1 inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            {terminalAsTab ? (
              <div
                className={`group flex h-9 shrink-0 items-center border-r border-[var(--border-hairline)] ${
                  resolvedActiveTabId === TERMINAL_TAB_ID
                    ? 'border-t-2 border-t-[var(--accent-sage)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(TERMINAL_TAB_ID)}
                  className="flex h-full items-center gap-1.5 px-3 font-mono text-[11px]"
                >
                  <Terminal className="h-3 w-3 stroke-[1.5] text-[var(--accent-sage)]" />
                  <span>Terminal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTerminalAsTab(false);
                    setTerminalVisible(false);
                    if (activeTabId === TERMINAL_TAB_ID) {
                      setActiveTabId(validOpenNoteTabs[0] ?? null);
                    }
                  }}
                  aria-label="Close Terminal tab"
                  className="mr-1 inline-flex h-5 w-5 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => handleCreateNoteInFolder(targetCreateFolderId)}
              title="New Note tab"
              aria-label="New Note tab"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Main Editor Area (+ Optional Split HTML Preview) */}
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1">
              {resolvedActiveTabId === TERMINAL_TAB_ID && terminalAsTab ? (
                <TerminalPanel
                  output={terminalOutput}
                  running={terminalRunning}
                  stdinText={stdinText}
                  onStdinChange={setStdinText}
                  onClear={() => setTerminalOutput(null)}
                  mode="tab"
                  onToggleMode={() => {
                    setTerminalAsTab(false);
                    setTerminalVisible(true);
                    setActiveTabId(validOpenNoteTabs[0] ?? null);
                  }}
                />
              ) : resolvedActiveTabId === HTML_TAB_ID &&
                htmlPreview &&
                !htmlSplitOpen ? (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px]">
                    <span className="text-[var(--ink-primary)]">
                      {htmlPreview.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlSplitOpen(true);
                        setActiveTabId(validOpenNoteTabs[0] ?? null);
                      }}
                      className="inline-flex h-7 items-center gap-1 border border-transparent px-2 text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      <Columns2 className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Split Right</span>
                    </button>
                  </div>
                  <iframe
                    sandbox="allow-scripts"
                    srcDoc={htmlPreview.srcDoc}
                    title={htmlPreview.title}
                    className="min-h-0 w-full flex-1 border-0 bg-[#F6F2E9]"
                  />
                </div>
              ) : activeNote ? (
                <NoteEditor
                  key={activeNote.id}
                  note={activeNote}
                  userId={userId}
                  folders={noteFolders}
                  stdinText={stdinText}
                  autoSave={autoSave}
                  showLineNumbers={showLineNumbers}
                  wordWrap={wordWrap}
                  tabSize={tabSize}
                  enableAutocomplete={enableAutocomplete}
                  onUpdate={onUpdateNote}
                  onDelete={(target) => {
                    onDeleteNote(target);
                    closeNoteTab(target.id);
                  }}
                  onTerminalStart={() => {
                    setTerminalRunning(true);
                    if (!terminalAsTab) setTerminalVisible(true);
                  }}
                  onTerminalResult={(res) => {
                    setTerminalRunning(false);
                    setTerminalOutput(res);
                    if (!terminalAsTab) setTerminalVisible(true);
                  }}
                  onToggleTerminal={() => {
                    if (terminalAsTab) {
                      setActiveTabId(TERMINAL_TAB_ID);
                    } else {
                      setTerminalVisible((prev) => !prev);
                    }
                  }}
                  onOpenHtmlPreview={(preview) => {
                    setHtmlPreview(preview);
                    if (!htmlSplitOpen) {
                      setActiveTabId(HTML_TAB_ID);
                    }
                  }}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                  <FileText className="h-8 w-8 stroke-[1.25] text-[var(--ink-muted)]" />
                  <p className="mt-3 font-serif text-lg text-[var(--ink-primary)]">
                    Select a note or create a new one
                  </p>
                  <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                    Open multiple tabs, run C/C++/Python in Terminal, or preview HTML/CSS side-by-side.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCreateNoteInFolder(targetCreateFolderId)
                    }
                    className="mt-4 inline-flex h-9 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3.5 text-xs font-medium text-[var(--on-accent)] hover:opacity-90"
                  >
                    <FilePlus className="h-4 w-4 stroke-[1.5]" />
                    <span>Start Writing a Note</span>
                  </button>
                </div>
              )}
            </div>

            {/* Docked Terminal Below Code */}
            {terminalVisible && !terminalAsTab ? (
              <>
                <div
                  role="separator"
                  aria-label="Resize terminal height"
                  onPointerDown={handleTerminalDrag}
                  className="h-[6px] -my-[3px] shrink-0 cursor-row-resize border-t border-[var(--border-hairline)] hover:bg-[var(--accent-sage)]/40"
                />
                <div
                  style={{ height: `${terminalHeight}px` }}
                  className="shrink-0 border-t border-[var(--border-hairline)]"
                >
                  <TerminalPanel
                    output={terminalOutput}
                    running={terminalRunning}
                    stdinText={stdinText}
                    onStdinChange={setStdinText}
                    onClear={() => setTerminalOutput(null)}
                    mode="docked"
                    onToggleMode={() => {
                      setTerminalAsTab(true);
                      setTerminalVisible(false);
                      setActiveTabId(TERMINAL_TAB_ID);
                    }}
                    onClose={() => setTerminalVisible(false)}
                  />
                </div>
              </>
            ) : null}
          </div>

          {/* Split HTML/CSS Preview Pane (VS Code Open to the Side) */}
          {htmlPreview && htmlSplitOpen ? (
            <>
              <ResizeHandle
                label="Resize HTML preview pane"
                value={htmlSplitWidth}
                min={240}
                max={680}
                direction="grow-left"
                onChange={onHtmlSplitWidthChange}
              />
              <div
                style={{ width: `${htmlSplitWidth}px` }}
                className="flex shrink-0 flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
              >
                <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                    <Globe className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
                    <span>{htmlPreview.title}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlSplitOpen(false);
                        setActiveTabId(HTML_TAB_ID);
                      }}
                      className="border border-transparent px-2 py-0.5 text-[10px] text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                    >
                      As Tab
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlPreview(null);
                        setHtmlSplitOpen(false);
                      }}
                      aria-label="Close split preview"
                      className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </div>
                <iframe
                  sandbox="allow-scripts"
                  srcDoc={htmlPreview.srcDoc}
                  title={htmlPreview.title}
                  className="min-h-0 w-full flex-1 border-0 bg-[#F6F2E9]"
                />
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Mobile Full-Height Windowed Note Editor / Terminal / Preview */}
      {mobileSheetOpen && activeNote ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-[var(--bg-canvas)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:hidden">
          {terminalVisible || htmlPreview ? (
            <div className="flex shrink-0 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2">
              <button
                type="button"
                onClick={() => setMobileEditorTab('note')}
                className={`px-3 py-2 font-mono text-xs transition-colors ${
                  mobileEditorTab === 'note'
                    ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Note
              </button>
              {terminalVisible ? (
                <button
                  type="button"
                  onClick={() => setMobileEditorTab('terminal')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs transition-colors ${
                    mobileEditorTab === 'terminal'
                      ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <Terminal className="h-3 w-3 stroke-[1.5]" />
                  <span>{terminalRunning ? 'Running...' : 'Terminal'}</span>
                </button>
              ) : null}
              {htmlPreview ? (
                <button
                  type="button"
                  onClick={() => setMobileEditorTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs transition-colors ${
                    mobileEditorTab === 'preview'
                      ? 'border-b-2 border-[var(--accent-sage)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <Globe className="h-3 w-3 stroke-[1.5]" />
                  <span>Preview</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {mobileEditorTab === 'terminal' && terminalVisible ? (
            <div className="min-h-0 flex-1">
              <TerminalPanel
                output={terminalOutput}
                running={terminalRunning}
                stdinText={stdinText}
                onStdinChange={setStdinText}
                onClear={() => setTerminalOutput(null)}
                mode="tab"
                onToggleMode={() => setMobileEditorTab('note')}
                onClose={() => {
                  setTerminalVisible(false);
                  setMobileEditorTab('note');
                }}
              />
            </div>
          ) : mobileEditorTab === 'preview' && htmlPreview ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs">
                <span className="truncate text-[var(--ink-primary)]">
                  {htmlPreview.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setHtmlPreview(null);
                    setMobileEditorTab('note');
                  }}
                  className="inline-flex h-7 items-center gap-1 border border-[var(--border-hairline)] px-2 text-[11px] text-[var(--ink-muted)]"
                >
                  <X className="h-3 w-3 stroke-[1.5]" />
                  <span>Close</span>
                </button>
              </div>
              <iframe
                title={htmlPreview.title}
                sandbox="allow-scripts"
                srcDoc={htmlPreview.srcDoc}
                className="min-h-0 flex-1 w-full bg-white"
              />
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              <NoteEditor
                key={activeNote.id}
                note={activeNote}
                userId={userId}
                folders={noteFolders}
                stdinText={stdinText}
                autoSave={autoSave}
                showLineNumbers={showLineNumbers}
                wordWrap={wordWrap}
                tabSize={tabSize}
                enableAutocomplete={enableAutocomplete}
                onUpdate={onUpdateNote}
                onDelete={(target) => {
                  onDeleteNote(target);
                  setMobileSheetOpen(false);
                  closeNoteTab(target.id);
                }}
                onBackMobile={() => {
                  setMobileSheetOpen(false);
                  setMobileEditorTab('note');
                }}
                onOpenHtmlPreview={(payload) => {
                  setHtmlPreview(payload);
                  setMobileEditorTab('preview');
                }}
                onTerminalStart={() => {
                  setTerminalRunning(true);
                  setTerminalVisible(true);
                  setMobileEditorTab('terminal');
                }}
                onTerminalResult={(res) => {
                  setTerminalRunning(false);
                  setTerminalOutput(res);
                  setTerminalVisible(true);
                  setMobileEditorTab('terminal');
                }}
                onToggleTerminal={() => {
                  setTerminalVisible((prev) => {
                    const next = !prev;
                    setMobileEditorTab(next ? 'terminal' : 'note');
                    return next;
                  });
                }}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
```

### `src/components/note-editor.tsx`

```tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Code2,
  Columns2,
  Eye,
  Folder as FolderIcon,
  History,
  Pencil,
  RotateCcw,
  Save,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  NoteBodyPreview,
  type HtmlPreviewPayload,
} from '@/components/code-block-renderer';
import { CustomSelect } from '@/components/custom-select';
import { NoteAttachmentsStrip } from '@/components/note-attachments';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import { apiUrl } from '@/lib/api/base-url';
import {
  deleteNoteAttachment,
  savePastedImageLocally,
} from '@/lib/attachments/image-sync';
import type { CodeDiagnostic } from '@/lib/code/diagnostics';
import {
  listNoteSnapshots,
  saveNoteSnapshot,
  type NoteSnapshot,
} from '@/lib/db/note-history';
import { formatTimestamp } from '@/lib/items/constants';
import { getFolderOptions } from '@/lib/items/folders';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

const AUTOCOMPLETE_WORDS = [
  '#include <iostream>',
  '#include <vector>',
  '#include <algorithm>',
  'using namespace std;',
  'int main()',
  'std::vector',
  'std::cout',
  'std::cin',
  'return 0;',
  'def ',
  'print(',
  'import ',
  'for ',
  'while ',
  'if ',
  'else ',
  'function ',
  'const ',
  'console.log(',
];

type EditorPaneMode = 'edit' | 'split' | 'preview';

interface NoteEditorProps {
  note: Item;
  userId: string | null;
  folders: Folder[];
  stdinText: string;
  onUpdate: (
    id: string,
    patch: Partial<Pick<Item, 'title' | 'body' | 'folder_id' | 'attachments'>>
  ) => void;
  onDelete: (note: Item) => void;
  onBackMobile?: () => void;
  onTerminalStart?: () => void;
  onTerminalResult?: (res: TerminalOutputPayload) => void;
  onToggleTerminal?: () => void;
  onOpenHtmlPreview?: (preview: HtmlPreviewPayload) => void;
  autoSave?: boolean;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
  tabSize?: 2 | 4;
  enableAutocomplete?: boolean;
}

export function NoteEditor({
  note,
  userId,
  folders,
  stdinText,
  onUpdate,
  onDelete,
  onBackMobile,
  onTerminalStart,
  onTerminalResult,
  onToggleTerminal,
  onOpenHtmlPreview,
  autoSave = true,
  showLineNumbers = true,
  wordWrap = true,
  tabSize = 2,
  enableAutocomplete = true,
}: NoteEditorProps) {
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');
  const [codeLang, setCodeLang] = useState('cpp');
  const [pastingImage, setPastingImage] = useState(false);
  const [editWidthPct, setEditWidthPct] = useState(50);
  const [manualDraft, setManualDraft] = useState<{
    baseBody: string;
    value: string;
  } | null>(null);
  const [activeLine, setActiveLine] = useState(1);
  const [breakpoints, setBreakpoints] = useState<Set<number>>(new Set());
  const [diagnostics, setDiagnostics] = useState<CodeDiagnostic[]>([]);
  const [acSuggestions, setAcSuggestions] = useState<string[]>([]);
  const [acPrefixLen, setAcPrefixLen] = useState(0);
  const [acIndex, setAcIndex] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<NoteSnapshot[]>(() =>
    listNoteSnapshots(note.id)
  );
  const historyPresence = useAnimatedPresence(historyOpen, 260);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const squiggleRef = useRef<HTMLDivElement>(null);

  const hasPendingManualEdit =
    !autoSave &&
    manualDraft !== null &&
    manualDraft.baseBody === note.body &&
    manualDraft.value !== note.body;
  const displayedBody = hasPendingManualEdit ? manualDraft.value : note.body;
  const isDirty = hasPendingManualEdit;

  const lineCount = useMemo(
    () => Math.max(1, displayedBody.split('\n').length),
    [displayedBody]
  );

  function commitBody(nextBody: string) {
    if (autoSave) {
      setManualDraft(null);
      onUpdate(note.id, { body: nextBody });
    } else {
      setManualDraft({ baseBody: note.body, value: nextBody });
    }
  }

  function saveManualDraft() {
    if (hasPendingManualEdit && manualDraft) {
      onUpdate(note.id, { body: manualDraft.value });
      setSnapshots(saveNoteSnapshot(note.id, note.title, manualDraft.value));
      setManualDraft(null);
    }
  }

  // Debounced syntax diagnostics for red squiggly underlines
  useEffect(() => {
    const match = displayedBody.match(/^```([^\n]*)\r?\n([\s\S]*?)^```/m);
    if (!match || !match[2]?.trim()) {
      const clearTimer = window.setTimeout(() => setDiagnostics([]), 0);
      return () => window.clearTimeout(clearTimer);
    }
    const lang = (match[1] ?? '').trim();
    const code = match[2];
    const startLineOffset =
      displayedBody.slice(0, match.index ?? 0).split('\n').length + 1;

    const timer = window.setTimeout(() => {
      void fetch(apiUrl('/api/code/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang, code }),
      })
        .then((r) => r.json())
        .then((data: { diagnostics?: CodeDiagnostic[] }) => {
          const mapped = (data.diagnostics ?? []).map((d) => ({
            ...d,
            line: d.line ? d.line + startLineOffset - 1 : undefined,
          }));
          setDiagnostics(mapped);
        })
        .catch(() => {
          // ignore background check errors
        });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [displayedBody]);

  const diagByLine = useMemo(() => {
    const map = new Map<number, CodeDiagnostic>();
    for (const d of diagnostics) {
      if (d.line && !map.has(d.line)) {
        map.set(d.line, d);
      }
    }
    return map;
  }, [diagnostics]);

  function refreshAutocomplete(el: HTMLTextAreaElement, text: string) {
    if (!enableAutocomplete) {
      setAcSuggestions([]);
      return;
    }
    const pos = el.selectionStart ?? 0;
    const before = text.slice(0, pos);
    const wordMatch = before.match(/([#a-zA-Z_][a-zA-Z0-9_:<>.]{1,})$/);
    if (!wordMatch) {
      setAcSuggestions([]);
      return;
    }
    const prefix = wordMatch[1];
    const lower = prefix.toLowerCase();
    const docTokens = Array.from(
      new Set(text.match(/\b[a-zA-Z_][a-zA-Z0-9_]{2,}\b/g) ?? [])
    );
    const pool = Array.from(new Set([...AUTOCOMPLETE_WORDS, ...docTokens]));
    const matches = pool
      .filter(
        (cand) =>
          cand.toLowerCase().startsWith(lower) &&
          cand.toLowerCase() !== lower
      )
      .slice(0, 6);

    setAcPrefixLen(prefix.length);
    setAcIndex(0);
    setAcSuggestions(matches);
  }

  function applyAutocomplete(suggestion: string) {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const start = Math.max(0, pos - acPrefixLen);
    const nextBody =
      displayedBody.slice(0, start) + suggestion + displayedBody.slice(pos);
    commitBody(nextBody);
    setAcSuggestions([]);
    const nextPos = start + suggestion.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
      updateCursorLine(el);
    });
  }

  function updateCursorLine(el: HTMLTextAreaElement) {
    const pos = el.selectionStart ?? 0;
    const lineNum = el.value.slice(0, pos).split('\n').length;
    setActiveLine(lineNum);
  }

  const folderOptions = useMemo(
    () => getFolderOptions(folders, 'notes'),
    [folders]
  );

  async function handlePaste(e: React.ClipboardEvent<HTMLElement>) {
    const clipItems = Array.from(e.clipboardData?.items ?? []);
    const imageItem = clipItems.find((ci) => ci.type.startsWith('image/'));
    if (!imageItem) return;

    const file = imageItem.getAsFile();
    if (!file) return;

    e.preventDefault();
    setPastingImage(true);
    try {
      const attachment = await savePastedImageLocally(note.id, file, userId);
      const nextAttachments = [...(note.attachments ?? []), attachment];
      onUpdate(note.id, { attachments: nextAttachments });
    } finally {
      setPastingImage(false);
    }
  }

  async function handleRemoveAttachment(attachmentId: string) {
    const remaining = await deleteNoteAttachment(note, attachmentId);
    onUpdate(note.id, { attachments: remaining });
  }

  function insertCodeBlock() {
    const el = textareaRef.current;
    const fenceOpen = `\`\`\`${codeLang}`;
    const snippet = `${fenceOpen}\n\n\`\`\``;

    if (!el) {
      const nextBody = note.body ? `${note.body}\n\n${snippet}` : snippet;
      onUpdate(note.id, { body: nextBody });
      return;
    }

    const start = el.selectionStart ?? note.body.length;
    const end = el.selectionEnd ?? note.body.length;
    const selected = note.body.slice(start, end);

    const prefix = start > 0 && note.body[start - 1] !== '\n' ? '\n\n' : '';
    const suffix =
      end < note.body.length && note.body[end] !== '\n' ? '\n\n' : '';

    const block = selected
      ? `${prefix}${fenceOpen}\n${selected}\n\`\`\`${suffix}`
      : `${prefix}${fenceOpen}\n\n\`\`\`${suffix}`;

    const nextBody =
      note.body.slice(0, start) + block + note.body.slice(end);
    onUpdate(note.id, { body: nextBody });

    const cursorPos = selected
      ? start + block.length
      : start + prefix.length + `${fenceOpen}\n`.length;

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function handleSplitDrag(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;

    function onMove(ev: PointerEvent) {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setEditWidthPct(Math.min(78, Math.max(22, Math.round(pct))));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  return (
    <div
      onPaste={(e) => void handlePaste(e)}
      className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Toolbar Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {onBackMobile ? (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to notes list"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-xs text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)] md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Notes</span>
            </button>
          ) : null}

          <div className="flex items-center gap-1.5 rounded-md bg-[var(--bg-canvas)]/75 px-2.5 py-1 transition-colors hover:bg-[var(--bg-canvas)]">
            <FolderIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-peach)]" />
            <CustomSelect
              ariaLabel="Note folder"
              value={note.folder_id ?? ''}
              onChange={(val) =>
                onUpdate(note.id, {
                  folder_id: val ? val : null,
                })
              }
              options={[
                { value: '', label: 'Root Directory' },
                ...folderOptions.map((opt) => ({
                  value: opt.id,
                  label: opt.path,
                })),
              ]}
              className="max-w-[180px]"
              menuMinWidth={200}
            />
          </div>

          <span className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
            {pastingImage
              ? 'Compressing image...'
              : formatTimestamp(note.updated_at)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md bg-[var(--bg-canvas)]/75 px-1 py-0.5 transition-colors hover:bg-[var(--bg-canvas)]">
            <CustomSelect
              ariaLabel="Code block language"
              value={codeLang}
              onChange={setCodeLang}
              options={[
                { value: 'cpp', label: 'C++' },
                { value: 'c', label: 'C' },
                { value: 'python', label: 'Python' },
                { value: 'html', label: 'HTML' },
                { value: 'css', label: 'CSS' },
                { value: 'js', label: 'JS' },
              ]}
              className="h-7 pl-2 pr-1 text-[var(--ink-muted)]"
              menuMinWidth={110}
            />
            <button
              type="button"
              onClick={insertCodeBlock}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-sage)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Code2 className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
              <span>Code</span>
            </button>
          </div>

          {onToggleTerminal ? (
            <button
              type="button"
              onClick={onToggleTerminal}
              title="Toggle Terminal"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--bg-canvas)]/75 px-3 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Terminal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="hidden sm:inline">Terminal</span>
            </button>
          ) : null}

          <div className="flex items-center rounded-md bg-[var(--bg-canvas)]/80 p-0.5 border border-[var(--border-hairline)]/60">
            {(
              [
                { mode: 'edit' as EditorPaneMode, label: 'Edit', icon: Pencil },
                {
                  mode: 'split' as EditorPaneMode,
                  label: 'Split',
                  icon: Columns2,
                },
                {
                  mode: 'preview' as EditorPaneMode,
                  label: 'Preview',
                  icon: Eye,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = paneMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  onClick={() => setPaneMode(tab.mode)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] transition-all duration-200 ${
                    tab.mode === 'split' ? 'hidden lg:inline-flex' : ''
                  } ${
                    active
                      ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3 w-3 stroke-[1.5]" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {!autoSave ? (
            <button
              type="button"
              onClick={saveManualDraft}
              disabled={!isDirty}
              title="Save note (Cmd+S)"
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-3 font-mono text-[11px] transition-colors ${
                isDirty
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                  : 'border-transparent text-[var(--ink-muted)] opacity-60'
              }`}
            >
              <Save className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{isDirty ? 'Save' : 'Saved'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              const updated = saveNoteSnapshot(note.id, note.title, displayedBody);
              setSnapshots(updated);
              setHistoryOpen((prev) => !prev);
            }}
            title="Note Version History"
            aria-label="Note Version History"
            className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 font-mono text-[11px] transition-colors ${
              historyOpen
                ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                : 'bg-[var(--bg-canvas)]/75 text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <History className="h-3.5 w-3.5 stroke-[1.5]" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(note)}
            aria-label="Delete note"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>
      </div>

      {/* Note Title */}
      <div className="border-b border-[var(--border-hairline)] px-4 py-3">
        <input
          type="text"
          value={note.title}
          onChange={(e) => onUpdate(note.id, { title: e.target.value })}
          placeholder="Untitled note..."
          aria-label="Note title"
          className="w-full bg-transparent font-serif text-2xl font-medium tracking-tight text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
      </div>

      {/* Cmd+V Offline-Cached Image Attachments */}
      <NoteAttachmentsStrip
        attachments={note.attachments ?? []}
        onRemove={(id) => void handleRemoveAttachment(id)}
      />

      {/* Editor / Split / Preview Body with Resizable Divider */}
      <div ref={splitContainerRef} className="relative flex min-h-0 flex-1">
        {paneMode === 'edit' || paneMode === 'split' ? (
          <div
            style={
              paneMode === 'split'
                ? { width: `${editWidthPct}%` }
                : undefined
            }
            className={`relative flex min-h-0 flex-row ${
              paneMode === 'split'
                ? 'w-full lg:w-auto lg:shrink-0 lg:border-r lg:border-[var(--border-hairline)]'
                : 'flex-1'
            }`}
          >
            {showLineNumbers ? (
              <div
                ref={gutterRef}
                className="w-12 shrink-0 select-none overflow-hidden border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 py-4 pr-1.5 text-right font-mono text-[13px] leading-relaxed text-[var(--ink-muted)]"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const num = idx + 1;
                  const isCurrent = num === activeLine;
                  const hasBp = breakpoints.has(num);
                  const diag = diagByLine.get(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setBreakpoints((prev) => {
                          const next = new Set(prev);
                          if (next.has(num)) next.delete(num);
                          else next.add(num);
                          return next;
                        });
                      }}
                      title={
                        diag?.message ??
                        (hasBp
                          ? `Remove breakpoint on line ${num}`
                          : `Add breakpoint on line ${num}`)
                      }
                      className={`flex w-full items-center justify-end gap-1 ${
                        diag
                          ? 'font-medium text-[var(--accent-terracotta)] underline decoration-wavy'
                          : isCurrent
                            ? 'font-medium text-[var(--accent-sage)]'
                            : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {hasBp ? (
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent-terracotta)]" />
                      ) : null}
                      <span>{num}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {/* Scroll-synced transparent backdrop for red squiggly error lines */}
              <div
                ref={squiggleRef}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 overflow-hidden p-4 font-mono text-[13px] leading-relaxed text-transparent ${
                  wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre'
                }`}
              >
                {displayedBody.split('\n').map((lineText, idx) => {
                  const diag = diagByLine.get(idx + 1);
                  return (
                    <div
                      key={idx}
                      className={
                        diag
                          ? 'underline decoration-[#C1633C] decoration-wavy decoration-1 underline-offset-2'
                          : ''
                      }
                    >
                      {lineText || ' '}
                    </div>
                  );
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={displayedBody}
                wrap={wordWrap ? 'soft' : 'off'}
                onScroll={(e) => {
                  if (gutterRef.current) {
                    gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                  }
                  if (squiggleRef.current) {
                    squiggleRef.current.scrollTop = e.currentTarget.scrollTop;
                    squiggleRef.current.scrollLeft = e.currentTarget.scrollLeft;
                  }
                }}
                onClick={(e) => {
                  updateCursorLine(e.currentTarget);
                  setAcSuggestions([]);
                }}
                onKeyUp={(e) => updateCursorLine(e.currentTarget)}
                onSelect={(e) => updateCursorLine(e.currentTarget)}
                onChange={(e) => {
                  commitBody(e.target.value);
                  updateCursorLine(e.currentTarget);
                  refreshAutocomplete(e.currentTarget, e.target.value);
                }}
                onKeyDown={(e) => {
                  if (acSuggestions.length > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setAcIndex((prev) => (prev + 1) % acSuggestions.length);
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setAcIndex(
                        (prev) =>
                          (prev - 1 + acSuggestions.length) %
                          acSuggestions.length
                      );
                      return;
                    }
                    if (e.key === 'Enter' || e.key === 'Tab') {
                      e.preventDefault();
                      applyAutocomplete(
                        acSuggestions[acIndex] ?? acSuggestions[0]
                      );
                      return;
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setAcSuggestions([]);
                      return;
                    }
                  }
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === ' ') {
                    e.preventDefault();
                    refreshAutocomplete(e.currentTarget, displayedBody);
                    return;
                  }
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                    e.preventDefault();
                    saveManualDraft();
                    return;
                  }
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const indent = ' '.repeat(tabSize);
                    const nextBody =
                      displayedBody.slice(0, start) +
                      indent +
                      displayedBody.slice(end);
                    commitBody(nextBody);
                    requestAnimationFrame(() => {
                      el.setSelectionRange(start + tabSize, start + tabSize);
                      updateCursorLine(el);
                    });
                  }
                }}
                placeholder="Write notes in plain text or Markdown. Use Code for runnable snippets, or Cmd+V to paste screenshots..."
                aria-label="Note body"
                className={`relative z-10 min-h-0 min-w-0 flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none ${
                  wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
                }`}
              />

              {/* Toggleable Autocomplete Popup */}
              {acSuggestions.length > 0 ? (
                <div className="pos-pop-in absolute bottom-8 left-3 z-30 w-64 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 font-mono text-[11px]">
                  {acSuggestions.map((s, idx) => (
                    <button
                      key={s}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyAutocomplete(s);
                      }}
                      className={`block w-full truncate rounded-lg px-2.5 py-1 text-left transition-colors ${
                        idx === acIndex
                          ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Inline Diagnostic & Status Strip */}
              {diagnostics.length > 0 ? (
                <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-3 py-1 font-mono text-[10px]">
                  <span className="truncate text-[var(--accent-terracotta)]">
                    {(diagByLine.get(activeLine) ?? diagnostics[0]).line
                      ? `L${(diagByLine.get(activeLine) ?? diagnostics[0]).line}: `
                      : ''}
                    {(diagByLine.get(activeLine) ?? diagnostics[0]).message}
                  </span>
                  <span className="shrink-0 text-[var(--ink-muted)]">
                    {diagnostics.length} issue{diagnostics.length === 1 ? '' : 's'}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Animated Note Version History Drawer */}
        {historyPresence.mounted ? (
          <div
            className={`absolute top-2 right-2 z-30 w-72 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
              historyPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px]">
              <span className="text-[var(--ink-primary)]">Version History</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
            <div className="max-h-64 divide-y divide-[var(--border-hairline)] overflow-y-auto p-1.5 font-mono text-[11px]">
              {snapshots.length === 0 ? (
                <p className="p-2 text-[var(--ink-muted)]">No snapshots yet.</p>
              ) : (
                snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-[var(--bg-surface)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[var(--ink-primary)]">
                        {snap.title || 'Untitled'}
                      </p>
                      <p className="text-[10px] text-[var(--ink-muted)]">
                        {formatTimestamp(snap.savedAt)} · {snap.body.split('\n').length}L
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdate(note.id, {
                          title: snap.title,
                          body: snap.body,
                        });
                        setManualDraft(null);
                        setHistoryOpen(false);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--accent-sage)] px-2 py-0.5 text-[10px] text-[var(--accent-sage)] hover:bg-[var(--accent-sage)] hover:text-[var(--on-accent)]"
                    >
                      <RotateCcw className="h-2.5 w-2.5 stroke-[1.5]" />
                      <span>Restore</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {paneMode === 'split' ? (
          <div
            role="separator"
            aria-label="Resize edit and preview split"
            onPointerDown={handleSplitDrag}
            className="hidden w-[6px] -mx-[3px] shrink-0 cursor-col-resize items-stretch justify-center lg:flex"
          >
            <span className="w-[2px] bg-transparent transition-colors hover:bg-[var(--accent-sage)]" />
          </div>
        ) : null}

        {paneMode === 'preview' || paneMode === 'split' ? (
          <div
            className={`min-h-0 flex-1 overflow-y-auto p-4 ${
              paneMode === 'split' ? 'hidden lg:block' : ''
            }`}
          >
            <NoteBodyPreview
              body={displayedBody}
              stdinText={stdinText}
              breakpoints={Array.from(breakpoints)}
              onTerminalStart={onTerminalStart}
              onTerminalResult={onTerminalResult}
              onOpenHtmlPreview={onOpenHtmlPreview}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
```

### `src/components/floating-gemini.tsx`

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CopilotPanel } from '@/components/copilot-panel';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

interface FloatingGeminiProps {
  items: Item[];
  folders: Folder[];
  activeNote: Item | null;
  onApplyNoteBody: (noteId: string, nextBody: string) => void;
  hidden: boolean;
  onHideChange: (hidden: boolean) => void;
}

const ORB_STORAGE_KEY = 'personal-os:gemini-orb-pos-v1';
const BOX_SIZE_STORAGE_KEY = 'personal-os:gemini-box-size-v1';
const ORB_SIZE = 50;
const MIN_BOX_WIDTH = 300;
const MIN_BOX_HEIGHT = 320;
const DEFAULT_BOX_WIDTH = 420;
const DEFAULT_BOX_HEIGHT = 520;

function getDefaultPos(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return {
    x: Math.max(16, window.innerWidth - ORB_SIZE - 22),
    y: Math.max(72, window.innerHeight - ORB_SIZE - 90),
  };
}

function clampPos(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  return {
    x: Math.min(Math.max(12, x), Math.max(12, window.innerWidth - ORB_SIZE - 12)),
    y: Math.min(Math.max(60, y), Math.max(60, window.innerHeight - ORB_SIZE - 16)),
  };
}

function clampBoxSize(w: number, h: number): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: DEFAULT_BOX_WIDTH, height: DEFAULT_BOX_HEIGHT };
  }
  const maxW = Math.max(MIN_BOX_WIDTH, Math.min(780, window.innerWidth - 24));
  const maxH = Math.max(MIN_BOX_HEIGHT, window.innerHeight - 72);
  return {
    width: Math.min(Math.max(MIN_BOX_WIDTH, w), maxW),
    height: Math.min(Math.max(MIN_BOX_HEIGHT, h), maxH),
  };
}

function clampBoxRect(
  left: number,
  top: number,
  width: number,
  height: number
): { left: number; top: number; width: number; height: number } {
  const size = clampBoxSize(width, height);
  if (typeof window === 'undefined') {
    return { left, top, ...size };
  }
  return {
    left: Math.min(
      Math.max(12, left),
      Math.max(12, window.innerWidth - size.width - 12)
    ),
    top: Math.min(
      Math.max(58, top),
      Math.max(58, window.innerHeight - size.height - 12)
    ),
    ...size,
  };
}

export function FloatingGemini({
  items,
  folders,
  activeNote,
  onApplyNoteBody,
  hidden,
  onHideChange,
}: FloatingGeminiProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: DEFAULT_BOX_WIDTH,
    height: DEFAULT_BOX_HEIGHT,
  });
  const [customBoxPos, setCustomBoxPos] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);

  const [dragging, setDragging] = useState(false);
  const [overTrash, setOverTrash] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const chatPresence = useAnimatedPresence(chatOpen && !hidden, 300);

  const trashZoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(ORB_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { x?: number; y?: number };
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            setPos(clampPos(parsed.x, parsed.y));
          } else {
            setPos(getDefaultPos());
          }
        } else {
          setPos(getDefaultPos());
        }

        const savedSize = window.localStorage.getItem(BOX_SIZE_STORAGE_KEY);
        if (savedSize) {
          const parsedSize = JSON.parse(savedSize) as {
            width?: number;
            height?: number;
          };
          if (
            typeof parsedSize.width === 'number' &&
            typeof parsedSize.height === 'number'
          ) {
            setBoxSize(clampBoxSize(parsedSize.width, parsedSize.height));
          }
        } else {
          setBoxSize(clampBoxSize(DEFAULT_BOX_WIDTH, DEFAULT_BOX_HEIGHT));
        }
      } catch {
        setPos(getDefaultPos());
      }
    }, 0);

    function onResize() {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
      setBoxSize((prev) => clampBoxSize(prev.width, prev.height));
    }
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  function persistBoxSize(next: { width: number; height: number }) {
    try {
      window.localStorage.setItem(BOX_SIZE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function resetPosition() {
    const def = getDefaultPos();
    const defSize = clampBoxSize(DEFAULT_BOX_WIDTH, DEFAULT_BOX_HEIGHT);
    setPos(def);
    setBoxSize(defSize);
    setCustomBoxPos(null);
    setExpanded(false);
    persistBoxSize(defSize);
    try {
      window.localStorage.setItem(ORB_STORAGE_KEY, JSON.stringify(def));
    } catch {
      // ignore
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (!pos) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = pos.x;
    const origY = pos.y;
    let moved = false;
    let latestPos = { x: origX, y: origY };
    let isOverTrashNow = false;

    setDragging(true);

    function checkTrashOverlap(cx: number, cy: number): boolean {
      const rect = trashZoneRef.current?.getBoundingClientRect();
      if (!rect) return false;
      return (
        cx >= rect.left - 18 &&
        cx <= rect.right + 18 &&
        cy >= rect.top - 18 &&
        cy <= rect.bottom + 18
      );
    }

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.hypot(dx, dy) > 5) {
        moved = true;
      }
      latestPos = clampPos(origX + dx, origY + dy);
      setPos(latestPos);
      isOverTrashNow = checkTrashOverlap(ev.clientX, ev.clientY);
      setOverTrash(isOverTrashNow);
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragging(false);
      setOverTrash(false);

      if (isOverTrashNow) {
        setChatOpen(false);
        onHideChange(true);
        return;
      }

      if (moved) {
        setCustomBoxPos(null);
        try {
          window.localStorage.setItem(
            ORB_STORAGE_KEY,
            JSON.stringify(latestPos)
          );
        } catch {
          // ignore
        }
      } else {
        setChatOpen((prev) => !prev);
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startBoxDrag(
    e: React.PointerEvent<HTMLDivElement>,
    currentRect: { left: number; top: number; width: number; height: number }
  ) {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;

    function onMove(ev: PointerEvent) {
      const next = clampBoxRect(
        currentRect.left + (ev.clientX - startX),
        currentRect.top + (ev.clientY - startY),
        currentRect.width,
        currentRect.height
      );
      setCustomBoxPos({ left: next.left, top: next.top });
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startBoxResize(
    e: React.PointerEvent<HTMLDivElement>,
    edge: 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'bottom-right',
    currentRect: { left: number; top: number; width: number; height: number }
  ) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    let latestSize = { width: currentRect.width, height: currentRect.height };

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      let nextLeft = currentRect.left;
      let nextTop = currentRect.top;
      let nextWidth = currentRect.width;
      let nextHeight = currentRect.height;

      if (edge === 'left' || edge === 'top-left') {
        const clamped = clampBoxSize(currentRect.width - dx, currentRect.height);
        nextLeft = currentRect.left + (currentRect.width - clamped.width);
        nextWidth = clamped.width;
      }
      if (edge === 'right' || edge === 'bottom-right') {
        nextWidth = currentRect.width + dx;
      }
      if (edge === 'top' || edge === 'top-left') {
        const clamped = clampBoxSize(nextWidth, currentRect.height - dy);
        nextTop = currentRect.top + (currentRect.height - clamped.height);
        nextHeight = clamped.height;
      }
      if (edge === 'bottom' || edge === 'bottom-right') {
        nextHeight = currentRect.height + dy;
      }

      const finalRect = clampBoxRect(nextLeft, nextTop, nextWidth, nextHeight);
      latestSize = { width: finalRect.width, height: finalRect.height };
      setExpanded(false);
      setBoxSize(latestSize);
      setCustomBoxPos({ left: finalRect.left, top: finalRect.top });
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      persistBoxSize(latestSize);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  if (hidden || !pos) return null;

  const activeSize = expanded
    ? clampBoxSize(640, typeof window !== 'undefined' ? window.innerHeight - 90 : 620)
    : clampBoxSize(boxSize.width, boxSize.height);

  const defaultLeft =
    typeof window !== 'undefined'
      ? Math.min(
          Math.max(12, pos.x - activeSize.width + ORB_SIZE),
          Math.max(12, window.innerWidth - activeSize.width - 12)
        )
      : 16;

  const defaultTop =
    typeof window !== 'undefined'
      ? pos.y - activeSize.height - 12 >= 58
        ? pos.y - activeSize.height - 12
        : Math.max(58, window.innerHeight - activeSize.height - 16)
      : 80;

  const boxRect = clampBoxRect(
    customBoxPos?.left ?? defaultLeft,
    customBoxPos?.top ?? defaultTop,
    activeSize.width,
    activeSize.height
  );

  return (
    <>
      {/* Draggable Floating Gemini AI Orb */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        aria-label="Gemini AI (drag to move, tap to open)"
        title="Drag to move anywhere · Tap to open Gemini AI"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: `${ORB_SIZE}px`,
          height: `${ORB_SIZE}px`,
        }}
        className={`fixed z-40 flex touch-none select-none items-center justify-center rounded-full border border-[var(--accent-gold)]/80 bg-[var(--bg-surface)] text-[var(--accent-gold)] transition-transform ${
          dragging
            ? 'scale-110 cursor-grabbing bg-[var(--bg-canvas)]'
            : 'hover:scale-105 cursor-grab'
        }`}
      >
        <Sparkles className="h-5 w-5 stroke-[1.6]" />
      </button>

      {/* Slide-up Drop-to-Hide Trash Zone while dragging */}
      {dragging ? (
        <div className="pos-pop-in fixed inset-x-0 bottom-6 z-50 flex justify-center pointer-events-none">
          <div
            ref={trashZoneRef}
            className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 font-mono text-xs transition-all duration-200 ${
              overTrash
                ? 'scale-105 border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)] text-[var(--on-accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
            }`}
          >
            <Trash2 className="h-4 w-4 stroke-[1.5]" />
            <span>{overTrash ? 'Release to hide' : 'Drop here to hide'}</span>
          </div>
        </div>
      ) : null}

      {/* Resizable & Draggable Floating Chat Window */}
      {chatPresence.mounted ? (
        <div
          style={{
            left: `${boxRect.left}px`,
            top: `${boxRect.top}px`,
            width: `${boxRect.width}px`,
            height: `${boxRect.height}px`,
          }}
          className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
            chatPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
          }`}
        >
          {/* Edge & Corner Resize Handles */}
          <div
            onPointerDown={(e) => startBoxResize(e, 'left', boxRect)}
            title="Drag to resize width"
            className="absolute inset-y-3 left-0 z-20 w-1.5 cursor-ew-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'right', boxRect)}
            title="Drag to resize width"
            className="absolute inset-y-3 right-0 z-20 w-1.5 cursor-ew-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'top', boxRect)}
            title="Drag to resize height"
            className="absolute inset-x-3 top-0 z-20 h-1.5 cursor-ns-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'bottom', boxRect)}
            title="Drag to resize height"
            className="absolute inset-x-3 bottom-0 z-20 h-1.5 cursor-ns-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'top-left', boxRect)}
            title="Drag corner to resize"
            className="absolute left-0 top-0 z-30 h-3 w-3 cursor-nwse-resize"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'bottom-right', boxRect)}
            title="Drag corner to resize"
            className="absolute bottom-0 right-0 z-30 h-3 w-3 cursor-nwse-resize"
          />

          {/* Draggable Header Bar */}
          <div
            onPointerDown={(e) => startBoxDrag(e, boxRect)}
            className="flex shrink-0 cursor-grab items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3.5 py-2 active:cursor-grabbing"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--accent-gold)]">
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Gemini AI</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                title={expanded ? 'Compact size' : 'Expand window'}
                aria-label={expanded ? 'Compact Gemini AI window' : 'Expand Gemini AI window'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5 stroke-[1.5]" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 stroke-[1.5]" />
                )}
              </button>
              <button
                type="button"
                onClick={resetPosition}
                title="Reset Gemini AI size & position"
                aria-label="Reset Gemini AI size and position"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                title="Close Gemini AI"
                aria-label="Close Gemini AI"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <CopilotPanel
              items={items}
              folders={folders}
              activeNote={activeNote}
              onApplyNoteBody={onApplyNoteBody}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
```

### `src/components/copilot-panel.tsx`

```tsx
'use client';

import { Fragment, memo, useMemo, useState } from 'react';
import { Check, CornerDownLeft, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { apiUrl } from '@/lib/api/base-url';
import {
  computeWorkspaceStats,
  detectNoteLanguage,
} from '@/lib/analytics/workspace-stats';
import type { Folder, Item } from '@/lib/types/item';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedBody?: string;
  targetNoteId?: string;
  applied?: boolean;
}

interface CopilotPanelProps {
  items: Item[];
  folders: Folder[];
  activeNote: Item | null;
  onApplyNoteBody: (noteId: string, nextBody: string) => void;
}

function renderInlineMarkdown(text: string) {
  // Clean up simple inline LaTeX wrappers like $O(N)$ or $10^5$ so raw $ signs don't clutter prose
  const cleaned = text.replace(/\$([^$\n]{1,40})\$/g, '`$1`');
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ink-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-peach)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function FormattedCopilotText({ text }: { text: string }) {
  // Split fenced code blocks first
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang =
            firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return (
            <div
              key={segIdx}
              className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              {lang ? (
                <div className="border-b border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {lang}
                </div>
              ) : null}
              <pre className="overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed text-[var(--ink-primary)]">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split(/\r?\n/);
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((rawLine, lineIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={lineIdx} className="h-1" />;

              const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
              if (headingMatch) {
                return (
                  <p
                    key={lineIdx}
                    className="pt-1 font-serif text-[13px] font-semibold text-[var(--accent-gold)]"
                  >
                    {renderInlineMarkdown(headingMatch[2])}
                  </p>
                );
              }

              const bulletMatch = line.match(/^[-*]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-sage)]" />
                    <span className="min-w-0 flex-1">
                      {renderInlineMarkdown(bulletMatch[1])}
                    </span>
                  </div>
                );
              }

              const numMatch = line.match(/^(\d+)\.\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="shrink-0 font-mono text-[11px] text-[var(--accent-peach)]">
                      {numMatch[1]}.
                    </span>
                    <span className="min-w-0 flex-1">
                      {renderInlineMarkdown(numMatch[2])}
                    </span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

const QUICK_PROMPTS = [
  { label: 'Explain Code', prompt: 'Explain what this code/note does step by step.' },
  { label: 'Fix Errors', prompt: 'Find and fix any syntax, compile, or logic errors in this note.' },
  { label: 'Add Comments', prompt: 'Add concise, helpful comments to the code in this note.' },
  { label: 'Summarize', prompt: 'Summarize the key takeaways from this note and my workspace.' },
] as const;

export const CopilotPanel = memo(function CopilotPanel({
  items,
  folders,
  activeNote,
  onApplyNoteBody,
}: CopilotPanelProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(
    () => computeWorkspaceStats(items, folders),
    [items, folders]
  );

  const activeNoteMeta = useMemo(() => {
    if (!activeNote) return null;
    const { key, codeLines } = detectNoteLanguage(activeNote);
    const totalLines = activeNote.body ? activeNote.body.split(/\r?\n/).length : 0;
    return {
      language: key,
      lines: codeLines || totalLines,
    };
  }, [activeNote]);

  const workspaceSummary = useMemo(() => {
    const topLangs = stats.languages
      .slice(0, 4)
      .map((l) => `${l.label}: ${l.count}`)
      .join(', ');
    return `${stats.totalNotes} notes, ${stats.totalFolders} folders, ${stats.totalLinesOfCode} lines of code (${topLangs || 'none'})`;
  }, [stats]);

  async function sendPrompt(rawPrompt: string) {
    const trimmed = rawPrompt.trim();
    if (!trimmed || loading) return;

    const userMsg: CopilotMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/ai/copilot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          activeNote: activeNote
            ? {
                id: activeNote.id,
                title: activeNote.title || 'Untitled note',
                body: activeNote.body,
                language: activeNoteMeta?.language ?? 'markdown',
              }
            : null,
          workspaceSummary,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        proposedBody?: string;
        error?: string;
      };

      if (!res.ok || data.error) {
        setError(data.error ?? `Copilot error (HTTP ${res.status}).`);
        return;
      }

      const assistantMsg: CopilotMessage = {
        id: `a-${crypto.randomUUID()}`,
        role: 'assistant',
        text: data.reply ?? 'Done.',
        proposedBody: data.proposedBody,
        targetNoteId: activeNote?.id,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Gemini Copilot.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApplyEdit(msg: CopilotMessage) {
    if (!msg.proposedBody || !msg.targetNoteId) return;
    onApplyNoteBody(msg.targetNoteId, msg.proposedBody);
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, applied: true } : m))
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]">
      {/* Live dynamic stats & active note context pill */}
      <div className="shrink-0 border-b border-[var(--border-hairline)] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-[var(--accent-gold)]" />
            <span className="font-serif text-sm font-medium text-[var(--ink-primary)]">
              Gemini AI
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">
              {stats.totalNotes} notes · {stats.totalLinesOfCode} LOC
            </span>
          </div>
          {messages.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
              title="Clear chat"
              aria-label="Clear Gemini AI chat"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <Trash2 className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          {activeNote ? (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[var(--ink-primary)]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-sage)]" />
              <span className="truncate">{activeNote.title || 'Untitled'}</span>
              <span className="shrink-0 text-[var(--ink-muted)]">
                {activeNoteMeta?.language} · {activeNoteMeta?.lines}L
              </span>
            </span>
          ) : (
            <span className="text-[var(--ink-muted)]">
              Open a note to explain, summarize, or edit code.
            </span>
          )}
          {stats.languages.slice(0, 2).map((l) => (
            <span
              key={l.key}
              className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--ink-muted)]"
            >
              {l.label} {l.count}
            </span>
          ))}
        </div>
      </div>

      {/* Quick action pills */}
      <div className="flex shrink-0 flex-wrap gap-1.5 px-3 py-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => void sendPrompt(q.prompt)}
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-2.5 py-1 font-mono text-[10px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Conversational stream */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {messages.length === 0 && !error ? (
          <div className="pt-4 text-center">
            <Sparkles className="mx-auto h-5 w-5 stroke-[1.5] text-[var(--accent-gold)] opacity-80" />
            <p className="mt-2 font-sans text-xs leading-relaxed text-[var(--ink-muted)]">
              Ask anything about the open note, fix compiler errors, or request a direct code rewrite.
            </p>
          </div>
        ) : null}

        {messages.map((msg) =>
          msg.role === 'user' ? (
            <div key={msg.id} className="pos-msg-in flex justify-end">
              <div className="max-w-[88%] rounded-sm bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)]">
                {msg.text}
              </div>
            </div>
          ) : (
            <div
              key={msg.id}
              className="pos-msg-in border-l-2 border-[var(--accent-gold)]/70 pl-3 text-xs text-[var(--ink-primary)]"
            >
              <FormattedCopilotText text={msg.text} />

              {msg.proposedBody ? (
                <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-[10px]">
                    <span className="text-[var(--accent-peach)]">
                      Suggested Edit
                    </span>
                    <button
                      type="button"
                      disabled={msg.applied}
                      onClick={() => handleApplyEdit(msg)}
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        msg.applied
                          ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'border-[var(--accent-sage)] text-[var(--accent-sage)] hover:bg-[var(--accent-sage)] hover:text-[var(--on-accent)]'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[1.5]" />
                      <span>{msg.applied ? 'Applied' : 'Apply to Note'}</span>
                    </button>
                  </div>
                  <pre className="max-h-44 overflow-auto p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre text-[var(--ink-primary)]">
                    {msg.proposedBody}
                  </pre>
                </div>
              ) : null}
            </div>
          )
        )}

        {loading ? (
          <div className="pos-msg-in flex items-center gap-2 border-l-2 border-[var(--accent-gold)]/50 pl-3 font-mono text-[11px] text-[var(--accent-gold)]">
            <RefreshCw className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
            <span>Thinking...</span>
          </div>
        ) : null}

        {error ? (
          <div className="border-l-2 border-[var(--accent-terracotta)] pl-3 font-mono text-[11px] text-[var(--accent-terracotta)]">
            {error}
          </div>
        ) : null}
      </div>

      {/* Prompt composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 p-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Gemini AI or request an edit..."
          aria-label="Ask Gemini AI"
          className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send to Gemini AI"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <CornerDownLeft className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
      </form>
    </div>
  );
});
```

### `src/app/api/ai/copilot/route.ts`

```ts
import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface CopilotRequestBody {
  prompt?: string;
  history?: ChatTurn[];
  activeNote?: {
    id: string;
    title: string;
    body: string;
    language: string;
  } | null;
  workspaceSummary?: string;
}

interface CopilotJsonResponse {
  reply: string;
  proposedBody?: string;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'GEMINI_API_KEY is missing. Add GEMINI_API_KEY=... to .env.local and restart the server.',
      },
      { status: 503 }
    );
  }

  let body: CopilotRequestBody;
  try {
    body = (await request.json()) as CopilotRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const userPrompt = (body.prompt ?? '').trim();
  if (!userPrompt) {
    return NextResponse.json(
      { error: 'Prompt cannot be empty.' },
      { status: 400 }
    );
  }

  const activeNote = body.activeNote ?? null;
  const recentHistory = Array.isArray(body.history)
    ? body.history.slice(-6)
    : [];

  const systemContext = [
    'You are the built-in Copilot inside Personal OS (a single-user local-first notes & code workspace).',
    'Be concise, practical, and accurate.',
    'If the user asks you to fix, edit, refactor, comment, or rewrite the active note or code snippet, return the complete updated note body in `proposedBody` (preserving markdown code fences if present) AND explain the change in `reply`.',
    'If the user is only asking a question or summary without wanting edits, omit `proposedBody` (or leave it empty).',
    body.workspaceSummary ? `Workspace stats: ${body.workspaceSummary}` : '',
    activeNote
      ? `Active Note Title: ${activeNote.title}\nDetected Language: ${activeNote.language}\nActive Note Body:\n${activeNote.body.slice(0, 12000)}`
      : 'No note is currently open.',
    recentHistory.length > 0
      ? `Recent conversation:\n${recentHistory
          .map((t) => `${t.role === 'user' ? 'User' : 'Copilot'}: ${t.text}`)
          .join('\n')}`
      : '',
    `User request: ${userPrompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    const candidateModels = [
      'gemini-2.5-flash',
      'gemini-3-flash-preview',
      'gemini-flash-latest',
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let lastError: unknown = null;

    for (const model of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: systemContext,
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Clear, concise explanation, answer, or summary for the user.',
                },
                proposedBody: {
                  type: Type.STRING,
                  description:
                    'Optional full updated note body when the user requested a code/text edit or fix.',
                },
              },
              required: ['reply'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('404') && !msg.includes('NOT_FOUND')) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError ?? new Error('No supported Gemini model available.');
    }

    const parsed = JSON.parse(
      response.text ?? '{}'
    ) as Partial<CopilotJsonResponse>;

    return NextResponse.json({
      reply: (parsed.reply ?? '').trim() || 'Done.',
      proposedBody:
        parsed.proposedBody && parsed.proposedBody.trim().length > 0
          ? parsed.proposedBody
          : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Gemini Copilot request failed.',
      },
      { status: 502 }
    );
  }
}
```
