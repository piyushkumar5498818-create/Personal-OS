# Personal OS — Always-On Workspace Rules

## 1. Product & Scope
- **Single-User Personal OS:** Built exclusively for 1 user to replace Apple Notes and WhatsApp self-messaging across Android and macOS.
- **No Bloat:** Zero team workspaces, sharing, comments, multi-tenant orgs, or social features.
- **Portability:** Keep data clean and exportable as standard Markdown and SQL.

## 2. Tech Stack
- **Web / App Core:** Next.js (App Router), TypeScript (strict), Tailwind CSS.
- **Local-First Cache:** IndexedDB (instant `<16ms` optimistic reads/writes, offline queue).
- **Cloud & Realtime:** Supabase (PostgreSQL, Auth, Realtime `postgres_changes`, single-user RLS).
- **Platforms:** Capacitor (Android APK / mobile wrapper) and PWA / Tauri (macOS desktop).
- **Calendar Bridge:** Google Calendar REST API (`calendar.events` scope, `-7d` to `+30d` window).

## 3. Target Folder Structure
```text
.agents/skills/        # Project-specific Antigravity skills
src/
  app/                 # Next.js App Router pages, layouts, and API route handlers
  components/          # Flat, utilitarian UI components (capture bar, lists, palette)
  lib/
    db/                # IndexedDB schema, local store, and offline sync queue
    supabase/          # Browser & server Supabase clients and Realtime listeners
    gcal/              # Server-only Google Calendar OAuth & sync helpers
    types/             # Shared TypeScript domain types (Item, SyncState, etc.)
public/                # PWA manifest, icons, static assets
SCHEMA.sql             # Canonical PostgreSQL schema & RLS policies
```

## 4. Strict Anti-Slop UI Rules
- **Typography:** `Geist Sans` for UI copy and `Geist Mono` for timestamps, shortcuts, and counts. Never use `Inter`.
- **Visuals:** Monochrome `zinc`/`neutral` palette with **one** functional accent. Flat `1px` borders only. Zero drop shadows (`shadow-none`), zero purple gradients, zero card-inside-card nesting, and zero decorative UI emojis.
- **Ergonomics:** Thumb-zone bottom bar on Android (`<768px`); `Cmd+K` palette and `N` / `T` single-key shortcuts on macOS (`>=768px`).

## 5. Engineering & Diff-Only Rules
- **Ask Before Installing:** Never install npm packages or add dependencies without listing them and getting explicit user approval.
- **Vertical Slices:** Build one small, working slice at a time. Avoid speculative abstractions.
- **Minimal Diffs:** Edit only the files needed for the active slice; keep changes focused and readable.
- **Plain-English Wrap-Up:** After each slice, summarize what changed and how to test it in 2–3 plain-English lines.
- **Local-First Invariants:** Write optimistically to IndexedDB (`<16ms`), sync with UTC `updated_at` (last-write-wins), use `deleted_at` soft deletes, and enforce `auth.uid() = user_id` RLS.

## 6. Verification Commands
Run after every vertical slice before reporting completion:
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- Production Build: `npm run build`
