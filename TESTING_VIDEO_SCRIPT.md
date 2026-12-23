# Knowted — 90-Second Testing Video Script & Shot List

A tight, one-take walkthrough script for recording a demo/testing video to share with batchmates alongside the live app and GitHub repo.

- **Live App:** https://personal-os-ivory-alpha.vercel.app
- **GitHub Repo & Checklist:** https://github.com/piyushkumar5498818-create/Personal-OS
- **Target Duration:** ~90–100 seconds

---

## Pre-Recording Setup (30 Seconds)

- [ ] Open a clean **Incognito** Chrome window at `https://personal-os-ivory-alpha.vercel.app` so it starts fresh on `/login`.
- [ ] Prepare a small Desktop folder containing 1–2 `.cpp` / `.py` / `.html` files for the folder import & code runner shot.
- [ ] Have DevTools responsive mode (`390px`) or a phone ready for the mobile bar shot.
- [ ] On macOS, press **`Cmd + Shift + 5`** → select **Record Selected Portion** + enable your microphone.

---

## Shot-by-Shot Script

### Scene 1: Zero-Friction Entry (`0:00 – 0:15`)
**On Screen:**
1. Start on `/login`.
2. Point out the **Email & Password** tab (**Create account**), **Magic Link**, **Google**, and **Continue offline (Local only)**.
3. Sign in with **Email & Password** (needed for **Ask AI** in Scene 4).

**Voiceover:**
> *"Hey everyone — this is Knowted, a local-first workspace I built to replace WhatsApp self-chats, scattered online compilers, and missed deadlines. You can create an account with Email & Password in two seconds, or click 'Continue offline' to keep everything only on your device."*

---

### Scene 2: Capture & Live Inline Parsing (`0:15 – 0:32`)
**On Screen:**
1. Land on **Capture** (`N`).
2. Type `t: submit OS lab tomorrow 5pm` and pause 1 second so viewers see the live **`Task`** and **`Tomorrow 17:00`** chips.
3. Press `Enter` to save.
4. Type half a sentence (`finish graph notes`) without saving, hit refresh (`Cmd+R`), and show the unsaved draft is automatically restored.

**Voiceover:**
> *"It opens straight into Capture. Type `t:` with a time like `tomorrow 5pm` and it parses into a task chip live. Even if you close or refresh the tab mid-sentence, your draft never gets lost."*

---

### Scene 3: Today & Upcoming (`0:32 – 0:45`)
**On Screen:**
1. Click **Today** in the left sidebar (`T`).
2. Show **Due today** (`submit OS lab`) and **Calendar** in one calm column.
3. Switch to the **Upcoming** tab (`Week` view) and drag or resize a block.

**Voiceover:**
> *"Switch to Today and everything due today sits alongside your Google Calendar in one view—and Upcoming gives you a draggable week timeline."*

---

### Scene 4: Wrapper-Free Code Editor, GDB Debugger & Safe Ask AI (`0:45 – 1:22`)
**On Screen:**
1. Click **Notes** → click **New Note** (or **Import** a local study folder) and paste raw C++/Python code directly — show that there is **no visible ` ```cpp ` wrapper**, Line 1 starts straight at your code, and **Run / Debug** appears automatically in **Split**.
2. Click **`Add Code`** in the toolbar to show the **Add Code Snippet** window (pick language, paste code cleanly, click **Add to Note** or **Cancel**).
3. Click 2–3 line numbers in the gutter to set red breakpoints → click **Debug**.
4. In the GDB console below, click **Step Over (`n`)** and **Continue (`c`)** to jump cleanly from breakpoint to breakpoint until **`[Inferior 1 exited normally]`** (type `r` to rerun if desired).
5. Highlight a few buggy lines in the editor → click **Ask AI** (next to **History**) → point to the one-line disclosure (`Sending: selection...`) → click **Fix errors**.
6. When the **Diff Preview** appears (`Added` green / `Removed` red), click **Apply** → click **Undo** on the bottom toast to restore the original code.

**Voiceover:**
> *"In Notes, you can import a whole coding folder or just paste raw C++ or Python — no ` ```cpp ` wrapper in the way — or use `Add Code` to insert a snippet cleanly. Click line numbers for breakpoints, hit Debug, and step or continue cleanly through GDB with zero loops. And Ask AI only sends your selection, shows a line-by-line diff before changing anything, and lets you undo in one click."*

---

### Scene 5: Mobile Bar, Themes & Send Feedback (`1:22 – 1:40`)
**On Screen:**
1. Switch Theme in the top bar from **Evening** to **Paper** (radial transition), then back to **Evening**.
2. Narrow the window (or switch to `390px` mobile view) to show **`Today | Notes | (+) | Capture | More`**. Tap **`(+)`** to pop the quick-capture sheet.
3. Open **⋯ → Send Feedback** (desktop) or **More → Send Feedback** (mobile).

**Voiceover:**
> *"On phone you get a clean thumb-zone bar with a `+` quick-capture sheet, plus a `More` menu for Git Sandbox and Settings. Try breaking it for 3 minutes and drop whatever bugs or thoughts you find right inside `Send Feedback`. Thanks!"*

---

## Copy-Paste Message to Share With the Video

```text
Hey everyone! Built Knowted — a local-first workspace for quick captures, study notes + C++/Python code running, safe Ask AI diffs, and deadlines.

1. Open: https://personal-os-ivory-alpha.vercel.app
2. Sign up fast with "Email & Password → Create account" (or hit "Continue offline")
3. Drop bugs or suggestions anytime via "⋯ → Send Feedback" inside the app!

GitHub (macOS .dmg, Android .apk & full testing checklist):
https://github.com/piyushkumar5498818-create/Personal-OS
```
