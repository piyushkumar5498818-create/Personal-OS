# Personal OS

A single-user, local-first command center for **Tasks & Checklists**, **Academic Notes**, **Quick Captures**, and **Google Calendar Agenda** — built to replace scattered notes apps and self-messaging across macOS, Android, and the Web.

> **Live Web App:** [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app)

---

## Downloads

| Platform | Package | Download | Notes |
| --- | --- | --- | --- |
| **macOS (Apple Silicon)** | `Personal-OS_0.1.0_aarch64.dmg` (3.6 MB) | [Download `.dmg`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0_aarch64.dmg) | Native Tauri v2 desktop app |
| **Android** | `Personal-OS_0.1.0.apk` (5.3 MB) | [Download `.apk`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0.apk) | Capacitor debug APK (enable *Install unknown apps* when prompted) |
| **Web / PWA** | Hosted on Vercel | [Open Web App](https://personal-os-ivory-alpha.vercel.app) | Works offline via IndexedDB |

### Tester Notes
- **Sign-In:** Use **Email Magic Link** to test right away with any email address. **Continue with Google / Google Calendar** is currently restricted to approved **Test Users** in Google Cloud Console while the OAuth app is in testing mode.
- **macOS `.dmg`:** Because the build is not Apple-notarized yet, if macOS blocks opening it, right-click **Personal OS → Open** (or run `xattr -cr "/Applications/Personal OS.app"` in Terminal).
- **Android `.apk`:** Enable **Install unknown apps** for your browser or file manager if Android prompts during installation.

---

## Core Features

- **Local-First `<16ms` Engine:** All reads and writes go straight to **IndexedDB** (Dexie) first, then sync in the background to **Supabase** (`postgres_changes` Realtime, UTC `updated_at` last-write-wins, `deleted_at` soft deletes, single-user RLS).
- **Academic Notes & Folder Mirroring:**
  - Nested folder/subfolder **Navigator** mirroring macOS Finder / OS file trees, including **1-click local folder import** that recreates your entire directory hierarchy.
  - Multi-tab VS Code–style workspace with resizable panes, verbatim fenced code blocks (preserving exact tabs/spaces + 1-click copy), and `Cmd+V` clipboard image paste synced via Supabase Storage (`note-attachments`).
- **Built-in Compiler, Interpreter & Live Preview:**
  - Run **C**, **C++**, **Python**, and **JavaScript** directly in a dockable/tabbed terminal (local GCC/G++/Python3 or cloud fallback on Vercel) with custom `stdin`.
  - Preview **HTML** and **CSS** in a split-pane sandboxed tab.
- **Tasks & Folder-Organized Checklists:** Separate workspace for tasks and ad-hoc checklists with folder organization, completion toggles, due dates, and clearing completed items.
- **Quick Notes:** Fast scratchpad stream isolated from your Academic Notes tree, with prefix shortcuts (`t:`, `n:`, `s:`).
- **Two-Way Google Calendar Bridge:**
  - Two sign-in choices: **Continue with Google** (app sync only) or **Continue with Google + Calendar** (`calendar.events` scope, `-7d` to `+30d` rolling window).
  - Push scheduled tasks (`due_at` + `Sync to Calendar`) directly to Google Calendar without duplicates (`gcal_event_id`).
- **Editorial Theme & Layout Accessibility:**
  - Responsive 1-column mobile thumb-zone bar (`<768px`), 2-column tablet split (`768px–1199px`), and 3-pane desktop layout (`>=1200px`).
  - **10+ Themes** (Evening, Paper, Aura, Jellyfish, Nord, Dracula, Monokai, Solarized, Gruvbox, Tokyo Night) with syntax-highlighted code blocks, auto-hiding hover rails, and customizable spacing.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd + K` | Open Command Palette |
| `N` | Jump to Quick Capture |
| `T` | Create Task |
| `C` | Jump to Agenda |
| `/` | Focus Search |
| `Cmd + B` | Toggle Left Navigation Rail |
| `Cmd + J` | Toggle Right Agenda Rail |
| `Cmd + ,` | Open Layout & Accessibility Settings |

---

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript (strict), Tailwind CSS, `Fraunces` / `Manrope` / `IBM Plex Mono`, Lucide icons
- **Local Store:** Dexie.js (IndexedDB)
- **Backend & Sync:** Supabase (PostgreSQL, Auth, Realtime, Storage, single-user RLS via `SCHEMA.sql`)
- **Calendar:** Google Calendar REST API (`calendar.events`)
- **Native Shells:** Tauri v2 (`src-tauri/`) for macOS `.dmg` & Capacitor (`android/`) for Android `.apk`

---

## Local Setup & Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (`.env.local`):**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   NEXT_PUBLIC_API_BASE_URL=https://personal-os-ivory-alpha.vercel.app
   ```

3. **Initialize Supabase database:**
   Run the SQL in [`SCHEMA.sql`](./SCHEMA.sql) inside your Supabase SQL Editor (creates `items`, `folders`, RLS policies, Realtime publication, and `note-attachments` storage bucket policies).

4. **Run the web dev server:**
   ```bash
   npm run dev
   ```

5. **Verification & Native Builds:**
   ```bash
   npm run typecheck      # TypeScript check
   npm run lint           # ESLint
   npm run build          # Production Next.js server build
   npm run build:static   # Static export (out/) for Tauri & Capacitor
   npm run tauri:build    # Build macOS .app / .dmg
   npm run cap:sync       # Sync out/ into android/ for APK build
   ```
