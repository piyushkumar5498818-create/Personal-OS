# Personal OS

A single-user, local-first command center for **Tasks & Checklists**, **Academic Notes**, **Quick Captures**, and **Google Calendar Agenda** — built to replace scattered notes apps and self-messaging across macOS, Android, and the Web.

> **Live Web App:** [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app)
>
> **Status:** Under Testing & Review — **3 users tested so far** · **Still under active development**

---

## Downloads

> **No API keys or `.env` setup needed for testers.** All production keys are already bundled into the Web App, `.dmg`, and `.apk`.

| Platform | Package | Download | Best For |
| --- | --- | --- | --- |
| **Web / PWA** | Hosted on Vercel | [Open Web App](https://personal-os-ivory-alpha.vercel.app) | Instant testing in any browser |
| **macOS (Apple Silicon)** | `Personal-OS_0.1.0_aarch64.dmg` (3.6 MB) | [Download `.dmg`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0_aarch64.dmg) | Native desktop app + local folder import |
| **Android** | `Personal-OS_0.1.0.apk` (5.3 MB) | [Download `.apk`](https://github.com/piyushkumar5498818-create/Personal-OS/raw/main/releases/Personal-OS_0.1.0.apk) | Testing mobile UI & cross-device sync |

---

## Step-by-Step Tester Guide

Follow these steps in order to test the complete workflow from Mac/Web to Android.

### Step 1: Install or Open the App
- **Web:** Open [personal-os-ivory-alpha.vercel.app](https://personal-os-ivory-alpha.vercel.app) in Chrome, Safari, or Edge.
- **macOS (`.dmg`):**
  1. Download and open `Personal-OS_0.1.0_aarch64.dmg`, then drag **Personal OS** into **Applications**.
  2. Since the build is not Apple-notarized yet, if macOS blocks opening it, **right-click Personal OS → Open** (or run `xattr -cr "/Applications/Personal OS.app"` in Terminal).
- **Android (`.apk`):**
  1. Download `Personal-OS_0.1.0.apk` on your phone and tap it to install.
  2. Allow **Install unknown apps** for your browser or file manager if Android prompts.

### Step 2: Sign In to Enable Cloud Sync
The app works offline right away, and shows **Offline** in the top-left until you sign in.

1. Click **Sign in** in the top-right bar.
2. **Recommended for all testers (works immediately):**
   - Enter your email under **Email Magic Link** and click **Send Magic Link**.
   - Open the email on the **same device** and click the sign-in link.
3. **Optional — Google / Google Calendar Sign-In:**
   - **Continue with Google** (app sync only) and **Continue with Google + Calendar** (app sync + Google Calendar) only work if your Gmail has been added to **Test Users** by the project owner.
   - If Google shows *"App isn't verified"*, click **Advanced → Go to … (unsafe)** and allow the requested permissions.
4. Confirm the top-left status changes from **Offline** to **Synced**.

### Step 3: Test the Core Workflows

#### A. Import a Folder Tree (Mac / Web) & Verify Sync on Phone
1. Open the **Notes** section.
2. In the **Navigator** sidebar, click **Import** and select any local folder (for example, a coding/study folder containing subfolders and `.cpp`, `.py`, `.md`, or `.txt` files).
3. Verify that the nested folders and notes appear in the Navigator matching your Finder/Explorer structure.
4. Open **Personal OS** on your **Android phone**, sign in with the **same email/account**, and verify that the exact same folders and notes appear.

#### B. Code Blocks, Built-in Runner & Image Paste
1. Open any code note or create a new note and click **Code** to insert a fenced code block (supports `cpp`, `c`, `python`, `js`, `html`, `css`).
2. Switch between **Edit**, **Split**, and **Preview** in the note toolbar.
3. Click **Run** on a `C`, `C++`, `Python`, or `JS` block to execute it in the **Terminal** (you can pass custom `stdin`, dock the terminal below, or **Open as Tab**).
4. Click **Preview** on an `HTML` or `CSS` block to render it in a split preview tab.
5. Copy any image to your clipboard and press `Cmd + V` (`Ctrl + V`) inside a note editor to test image upload & cross-device sync.

#### C. Tasks, Checklists & Quick Notes
1. Open **Tasks** (press `T` on desktop or tap **Tasks** in the bottom bar on mobile).
2. Create folders/subfolders, add tasks or checklist items, toggle completion, and assign a due date.
3. Open **Quick** (press `N`), type a fast note (or use prefixes `t:`, `s:`, `n:`), and confirm Quick Notes stay separate from Academic Notes.

#### D. Google Calendar & Agenda *(if signed in with Google + Calendar)*
1. Open **Agenda** (press `C` on mobile/tablet, or check the right rail on desktop).
2. Verify your Google Calendar events (`-7d` to `+30d` window) appear alongside due tasks.
3. Enable **Sync to Calendar** on a task with a due date and confirm the event is created in your Google Calendar.

#### E. Themes, Rails & Shortcuts
1. Click the theme button in the top bar (**Evening**, **Paper**, **Aura**, **Jellyfish**, **Nord**, **Dracula**, etc.) to test editor and syntax themes.
2. Click **Layout** (`Cmd + ,`) to test auto-hiding hover rails, drag-resizable widths, and spacing options.

### Step 4: Share Your Feedback
When reporting issues or suggestions, please note:
- Which platform you tested on (**Web**, **macOS `.dmg`**, or **Android `.apk`**)
- Which sign-in method you used (**Magic Link** or **Google**)
- Any error messages or screenshots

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

## Local Setup & Development (For Contributors)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (`.env.local`):**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   NEXT_PUBLIC_API_BASE_URL=https://personal-os-ivory-alpha.vercel.app
   GEMINI_API_KEY=your_gemini_api_key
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
