# Knowted

A single-user, local-first workspace for **Capture** (instant notes & inline task parsing), **Today & Upcoming** (deadlines + Google Calendar), **Notes** (nested folders, Markdown, code runner, safe Ask AI diff editor), and **Tools** (**Git Sandbox** & **Git Inspector**) — built across the Web, macOS, and Android.

> **Live Web App:** [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app)
>
> **Status:** Active Beta Testing — Every tester starts on [`/login`](https://personal-os-ivory-alpha.vercel.app/login) and can either create an account or click **Continue offline (Local only)**.

---

## Downloads & Access

> **No API keys or `.env` setup needed for testers.** All production keys are already bundled into the Web App, `.dmg`, and `.apk`.

| Platform | Package | Download | Best For |
| --- | --- | --- | --- |
| **Web / PWA (Latest UI)** | Hosted on Vercel | [Open Web App](https://personal-os-ivory-alpha.vercel.app) | Instant testing of all newest features |
| **macOS (Apple Silicon)** | `Personal-OS_0.1.0_aarch64.dmg` | [Download `.dmg`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0_aarch64.dmg) | Native desktop app + local folder import |
| **Android** | `Personal-OS_0.1.0.apk` | [Download `.apk`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0.apk) | Testing mobile UI & cross-device sync |

---

## Full Tester Walkthrough (Step-by-Step)

### Step 1: Launch & Sign In (`/login`)
When you first open [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app), you are routed to `/login`:

1. **Option A — Cloud Sync + Ask AI (Recommended):**
   - Pick the **Email & Password** tab, type your email + a password (6+ characters), and click **Create account** (fastest — avoids Magic Link email limits).
   - Or use **Magic Link** (click the link in your email on the same device), or **Continue with Google** *(only works if your Gmail is in the owner's Google Cloud Test Users list)*.
2. **First Sign-In Profile Setup:**
   - Pick a unique lowercase **@handle** (live availability check) + optional display name, or click **Skip for now**.
   - Check the bottom-left status bar changes from **Local only** to **Synced**.
   - Click your profile card in the bottom-left sidebar anytime to toggle **Public visibility**, click **Download my data (JSON)**, or test **Delete my account**.
3. **Option B — Offline / No Account:**
   - Click **Continue offline (Local only)** on `/login`. Everything saves in IndexedDB (`Local only` status), though **Ask AI** requires signing in.

---

### Step 2: Complete Testing Checklist

Run through each test case below and report anything broken or confusing via **⋯ → Send Feedback** inside the app.

#### 1. Capture (Default Landing Screen)
- [ ] Press `N` (or click the **Capture** bar) and type `t: submit lab report tomorrow 5pm`.
- [ ] Verify live chips (**Task** and **Tomorrow 17:00**) appear as you type before pressing `Enter`.
- [ ] Type `s: buy coffee` and verify the **Checklist** chip appears; type `n: quick idea` for **Note**.
- [ ] Type half a sentence **without** saving, refresh the browser tab (`Cmd+R` / `Ctrl+R`), and verify your unsaved draft is automatically restored.
- [ ] Select a capture and click **Turn into Task** or **Move to Notes** to triage it.
- [ ] Delete a capture (`Delete` / `Backspace` or the trash icon) and click **Undo** on the 5-second toast to verify it restores cleanly.

#### 2. Today & Upcoming (Deadlines + Calendar)
- [ ] Press `T` or click **Today** in the left sidebar.
- [ ] Verify **Overdue** items are collapsed by default in terracotta (`Show` / `Hide`), **Due today** shows your scheduled tasks, and **Calendar** lists Google Calendar events *(if connected)*.
- [ ] Switch to the **Upcoming** tab (`Month`, `Week`, `Day`, `List`) and drag/drop or resize a deadline block to reschedule it.

#### 3. Notes, Folder Import, Code Runner & GDB Debugger
- [ ] Click **Notes** in the left sidebar.
- [ ] Paste raw `C++`, `Python`, `HTML`, `CSS`, or `JS` code straight into a note (no ```` ```cpp ```` wrapper needed) — or click **`Add Code`** in the toolbar to open the **Add Code Snippet** window.
- [ ] Click **Import** in the folder tree to upload any local folder containing `.cpp`, `.c`, `.py`, `.js`, `.html`, `.css`, `.md`, or `.txt` files, and verify Line 1 in the editor starts directly at your code without visible markdown fences.
- [ ] Switch between **Edit**, **Split**, and **Preview**.
- [ ] Click **Run** on a `C`, `C++`, `Python`, or `JS` block to execute it in the bottom **Terminal** (`Esc` closes), or **Preview** on an `HTML` / `CSS` block.
- [ ] Click line numbers in the gutter to set breakpoints, click **Debug**, and test **Step Over (`n`)**, **Continue (`c`)**, and `r` (rerun) until `[Inferior 1 exited normally]`.
- [ ] Paste an image (`Cmd+V` / `Ctrl+V`) inside the editor and confirm it attaches under the title.
- [ ] Use `ArrowUp` / `ArrowDown` on the note list to move between notes by keyboard.

#### 4. Ask AI (Docked Diff Editor — Requires Sign-In)
- [ ] Open any note in **Notes** and click **Ask AI** next to **History** in the editor header (or run **Ask AI about this note** from `Cmd+K` / `Ctrl+K`).
- [ ] Verify the **360px right-docked panel** opens inside the editor (drag its divider to resize; press `Escape` to close and return focus to the editor).
- [ ] Highlight a few lines in the editor and verify the scope defaults to **Selection** (or choose **Code block** / **Whole note**) and displays the one-line disclosure (`Sending: selection, N lines · <lang>. Your note text is sent to Google Gemini.`).
- [ ] Click **Fix errors** or **Add comments** (or type a prompt and press `Cmd+Enter` / `Ctrl+Enter`).
- [ ] Verify the model returns a **Diff Preview** (`Added` in green, `Removed` in red) with **Apply** and **Discard** buttons — your note is **never** overwritten without approval.
- [ ] Click **Apply**, confirm the **Applied to note · Undo** toast appears, and click **Undo** (or check **History**) to verify the pre-edit snapshot restores cleanly.

#### 5. Mobile Layout (`<768px` / Android `.apk` or DevTools Responsive Mode)
- [ ] Check the 5-button bottom bar: **Today | Notes | (+) | Capture | More** — verify no labels are cut off around `380px–390px` width.
- [ ] Tap **`(+)`** to open the bottom sheet, create a **Quick note**, **Task**, or **Checklist** item, and confirm it saves immediately.
- [ ] Tap **More** to open **Tools & Settings** and reach **Git Sandbox**, **Git Inspector**, **Settings & Themes**, and **Send Feedback**.

#### 6. Themes, Tools, Keyboard & Cross-Device Sync
- [ ] Click the **Theme** button in the header and test **Evening**, **Paper**, and **System**, plus **Advanced: All themes** (`52` total themes with radial transition).
- [ ] Expand **Tools** in the sidebar footer to open **Git Sandbox**, **Git Inspector**, and **Export backup**.
- [ ] Press `Cmd+K` (`Ctrl+K` on Windows/Linux) to verify the Command Palette and **Keyboard shortcuts**.
- [ ] Sign in with the **same account** on a second browser/device (e.g., Desktop Web + Android `.apk`) and confirm captures, notes, folders, and tasks sync automatically.

---

### Step 3: Send Feedback In-App
Click **⋯ → Send Feedback** in the top-right header (or **More → Send Feedback** on mobile), select your platform (`Web`, `macOS .dmg`, `Android .apk`), rate `1–5`, describe what you tested or any issues found, and click **Submit Feedback** (or **Copy Report**).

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
| `Cmd+Enter` / `Ctrl+Enter` | Send prompt inside Ask AI panel |
| `Escape` | Close modal, sheet, palette, or Ask AI panel (returns focus) |

---

## Privacy, Architecture & Changelogs

- [`PRIVACY.md`](./PRIVACY.md) — Exact data storage map (IndexedDB + Supabase RLS), zero-tracking guarantee, JSON export, and account deletion.
- [`AI-CHANGELOG.md`](./AI-CHANGELOG.md) — Gemini security hardening (`auth.getUser()`, 50/day limit, `413`/`400` validation), diff preview, snapshots, and Vercel env vars (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FALLBACK`).
- [`CHANGELOG-UI.md`](./CHANGELOG-UI.md) — Design tokens, WCAG 2.2 AA contrast verification, UI library (`src/components/ui/`), and shell redesign summary.
- [`FRONTEND_ARCHITECTURE.md`](./FRONTEND_ARCHITECTURE.md) — Full frontend file map and component reference.

---

## Local Setup & Verification (For Contributors)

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
   GEMINI_MODEL=gemini-3.8-flash
   GEMINI_MODEL_FALLBACK=gemini-3.5-flash-lite
   ```

3. **Initialize Supabase database:**
   Run the entire [`SCHEMA.sql`](./SCHEMA.sql) in your Supabase SQL Editor (`items`, `folders`, `profiles`, `feedback`, `ai_usage`, RLS policies, and Realtime).

4. **Run & Verify:**
   ```bash
   npm run dev            # Local dev server (http://localhost:3000)
   npm run typecheck      # TypeScript strict check
   npm run lint           # ESLint
   npm run build          # Production Next.js build
   npm run test:e2e       # Playwright + axe-core + viewport screenshots
   node scripts/check-contrast.mjs
   node --experimental-strip-types --test tests/unit/ai-helpers.test.ts
   ```
