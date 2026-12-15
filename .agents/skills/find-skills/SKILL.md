---
name: find-skills
description: >-
  Meta-skill for discovering, vetting, and installing specialized agent skills
  from the open skills.sh ecosystem on demand when the user asks how to do X,
  says "find a skill for X", or requests a specialized capability.
---

# Find Skills (Skill Discovery & Vetting Protocol)

Use this skill whenever the user asks "how do I do X", says "find a skill for X", asks for a specialized capability (e.g., Capacitor Android packaging, Supabase Realtime, Google Calendar OAuth, keyboard shortcuts, PWA offline caching), or needs to extend the agent's capabilities without bloating context.

## What is the Skills CLI?
The Skills CLI (`npx skills`) is the package manager for the open Agent Skills ecosystem (`https://skills.sh/`).

### Key Commands
- `npx skills find [query]` — Search for skills by keyword (e.g., `npx skills find supabase`, `npx skills find capacitor`).
- `npx skills add <owner/repo> --skill <skill-name>` — Install a verified skill into `.agents/skills/` for this workspace.
- `npx skills list` — List currently installed skills in this project.
- `npx skills update` — Update all installed skills.

---

## Step-by-Step Discovery & Vetting Workflow

### Step 1: Identify the Exact Domain & Need
Translate the user's plain-English request into 1–2 targeted search terms:
- Example: "Package my web app as an Android APK" → `npx skills find capacitor` or `npx skills find android pwa`
- Example: "Sync tasks with Google Calendar" → `npx skills find google calendar`
- Example: "Make Next.js fast and offline-ready" → `npx skills find nextjs performance` or `npx skills find indexeddb`

### Step 2: Check Trusted Official Sources First
Before searching broadly, check if an official, battle-tested skill already exists from trusted publishers:
- `vercel-labs/agent-skills` — React, Next.js best practices, web design guidelines.
- `anthropics/skills` — Frontend design, MCP builders, document & workflow skills.
- `supabase/agent-skills` — PostgreSQL, Row-Level Security (RLS), Realtime sync.

### Step 3: Search the Ecosystem
Run a targeted CLI search in the terminal:
```bash
npx skills find [query]
```
*(Tip: If a broad term returns noise, try specific library names like `dexie`, `tailwind`, `tauri`, or `oauth`.)*

### Step 4: Verify Quality & Safety Before Recommending
Never recommend or install a skill blindly. Always check:
1. **Install Count:** Prefer skills with **1,000+ installs**. Treat anything under 100 installs with caution.
2. **Source Reputation:** Prioritize official organizations (`vercel-labs`, `anthropics`, `supabase`, etc.) or well-known open-source maintainers over anonymous repos.
3. **Anti-Slop & Single-User Fit:** Inspect the `SKILL.md` after downloading to ensure it does not conflict with our `anti-slop-ui` or single-user local-first rules.

### Step 5: Present Options & Install on Approval
Present the top 1–2 vetted matches to the user in plain language:
- **Skill Name & Purpose:** One sentence on what problem it solves for this project.
- **Trust Signal:** Publisher name and install count.
- **Install Command:** Exact command to install it into this project.

Once the user approves, run:
```bash
npx skills add <owner/repo> --skill <skill-name> -y
```

### Fallback (If No Good Skill Exists)
If no reputable skill matches:
1. State clearly that no vetted community skill was found.
2. Handle the task directly using existing project skills (`anti-slop-ui`, `local-first-sync`, `gcal-bridge`, `zero-code-builder`) or offer to scaffold a clean custom skill with `npx skills init`.
