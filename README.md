# Knowted

A single-user, local-first workspace for **Capture** (instant notes & inline task parsing), **Today & Upcoming** (deadlines + Google Calendar), **Notes** (nested folders, Markdown, code runner), and **Tools** (**Git Sandbox** & **Git Inspector**) — built across the Web, macOS, and Android.

> **Live Web App:** [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app)
>
> **Status:** Active Beta Testing — Feedback welcome via the **⋯ → Send Feedback** menu inside the app!

---

## Downloads & Access

> **No API keys or `.env` setup needed for testers.** All production keys are already bundled into the Web App, `.dmg`, and `.apk`.

| Platform | Package | Download | Best For |
| --- | --- | --- | --- |
| **Web / PWA** | Hosted on Vercel | [Open Web App](https://personal-os-ivory-alpha.vercel.app) | Instant testing in any browser |
| **macOS (Apple Silicon)** | `Personal-OS_0.1.0_aarch64.dmg` | [Download `.dmg`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0_aarch64.dmg) | Native desktop app + local folder import |
| **Android** | `Personal-OS_0.1.0.apk` | [Download `.apk`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0.apk) | Testing mobile UI & cross-device sync |

---

## Step-by-Step Tester Guide

### Step 1: Open or Install Knowted
- **Web (Recommended first):** Open [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app) in Chrome, Safari, or Edge.
- **macOS (`.dmg`):**
  1. Download `Personal-OS_0.1.0_aarch64.dmg`, open it, and drag **Knowted** into **Applications**.
  2. Since the build is not Apple-notarized yet, if macOS blocks opening it, **right-click Knowted → Open** (or run `xattr -cr "/Applications/Knowted.app"` in Terminal).
- **Android (`.apk`):**
  1. Download `Personal-OS_0.1.0.apk` on your phone and tap it to install.
  2. Allow **Install unknown apps** for your browser or file manager if Android prompts.

### Step 2: Try Local-Only or Sign In for Cloud Sync
Knowted works immediately without an account — you'll see **Local only** in the status bar until you sign in.

1. Click **Sign in** in the top-right bar (opens `/login`).
2. **Fastest for testers — Email & Password:**
   - Enter any email + password (at least 6 characters) and click **Create account** (or **Sign in**).
   - No waiting for Magic Link email rate limits!
3. **Other sign-in options:**
   - **Magic Link:** Sends a one-click email sign-in link.
   - **Continue with Google:** Available if your Gmail is in the project's Google Cloud Test Users list.
4. On your first sign-in, set up a unique **@handle** (or click **Skip for now**). Your profile is private by default and editable anytime from the sidebar footer.
5. Confirm the status changes from **Local only** to **Synced**.

### Step 3: Core Workflows to Test

#### A. Capture (Default Screen)
1. Type into the **Capture** bar at the top (shortcut `N`).
2. Try inline prefixes and natural times — live chips appear as you type:
   - `t: submit lab report tomorrow 5pm` → creates a scheduled **Task** in **Today**.
   - `s: milk and eggs` → creates a **Checklist** item.
   - `n: quick thought` → saves a **Quick Note**.
3. Unsaved capture drafts are preserved locally even if you refresh or close the tab.
4. Use **Turn into Task** or **Move to Notes** to triage any capture, or delete and test the **5-second Undo toast**.

#### B. Today & Upcoming (Deadlines + Calendar)
1. Open **Today** (`T` or click **Today** in the sidebar / mobile bottom bar).
2. Review **Overdue** (collapsed by default in terracotta), **Due today**, and **Calendar** events in one calm column.
3. Switch to the **Upcoming** tab (`Month`, `Week`, `Day`, or `List`) to drag, resize, or schedule deadlines.

#### C. Notes, Code Runner & Folder Import
1. Open **Notes** to browse nested folders and Markdown/code notes.
2. Click **Import** in the folder tree to import a local folder (`.cpp`, `.py`, `.js`, `.html`, `.css`, `.md`, `.txt`) and verify it syncs across devices.
3. Switch between **Edit**, **Split**, and **Preview**, click **Run** on `C` / `C++` / `Python` / `JS` blocks, or **Preview** on `HTML` / `CSS` blocks.
4. Paste any image (`Cmd+V` / `Ctrl+V`) inside a note to test attachment upload and sync.

#### D. Mobile Experience (`<768px` / Android)
- Use the 5-slot thumb-zone bottom bar: **Today | Notes | (+) | Capture | More**.
- Tap **`(+)`** to open the quick-capture bottom sheet for a Quick note, Task, or Checklist item.
- Tap **More** to reach **Git Sandbox**, **Git Inspector**, **Settings & Themes**, and **Send Feedback**.

#### E. Themes, Tools & Shortcuts
- Click the **Theme** button in the top bar to switch between **Evening** (dark), **Paper** (light), and **System** (with an **Advanced** toggle for 50+ additional themes).
- Expand **Tools** at the bottom of the left sidebar for **Git Sandbox**, **Git Inspector**, and **Export backup**.
- Press `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux) for the Command Palette & **Keyboard shortcuts**.

### Step 4: Send Feedback Directly In-App
Click **⋯ → Send Feedback** in the top-right header (or **More → Send Feedback** on mobile) to submit your platform (`Web`, `macOS .dmg`, `Android .apk`), rating (1–5), and notes — or copy a formatted report.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd+K` / `Ctrl+K` | Open Command Palette & Keyboard Shortcuts |
| `N` | Focus Capture |
| `T` | Open Today |
| `C` | Toggle Today / Notes |
| `/` | Focus Search |
| `Cmd+B` / `Ctrl+B` | Collapse / Expand Left Sidebar |
| `Cmd+,` / `Ctrl+,` | Open Settings & Layout |

---

## Privacy & Data Ownership

See [`PRIVACY.md`](./PRIVACY.md) for full details. Knowted has **zero third-party analytics or tracking**. You can export all data anytime via **Tools → Export backup** (or **Profile → Download my data (JSON)**) and permanently delete your account and cloud data via **Profile → Delete my account**.

---

## Local Setup & Development (For Contributors)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure `.env.local`:**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   NEXT_PUBLIC_API_BASE_URL=https://personal-os-ivory-alpha.vercel.app
   GEMINI_API_KEY=your_gemini_api_key
   ```

3. **Initialize Supabase database:**
   Run [`SCHEMA.sql`](./SCHEMA.sql) in your Supabase SQL Editor (`items`, `folders`, `profiles`, `feedback`, RLS policies, and Realtime).

4. **Run & Verify:**
   ```bash
   npm run dev            # Local dev server
   npm run typecheck      # TypeScript check
   npm run lint           # ESLint
   npm run build          # Production build
   npm run test:e2e       # Playwright + axe-core accessibility suite
   ```
