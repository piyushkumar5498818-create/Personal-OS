---
name: gcal-bridge
description: >-
  Enforce two-way Google Calendar synchronization rules: OAuth calendar.events
  scope, rolling -7d to +30d sync window, and duplicate-safe task pushing via
  due_at, sync_to_gcal, and gcal_event_id. Use when building Calendar OAuth or
  agenda sync.
---

# Google Calendar Bridge

Use this skill whenever implementing Google OAuth for Calendar, fetching calendar events into the daily agenda, or pushing scheduled tasks to Google Calendar.

## OAuth & Security Rules
- **Minimal Scope:** Request only `https://www.googleapis.com/auth/calendar.events` (never broad `calendar` full-account management unless explicitly approved).
- **Server-Side Token Handling:** Perform OAuth token exchange, token refresh, and Google Calendar API calls in Next.js Route Handlers / Server Actions—never expose `CLIENT_SECRET` or refresh tokens to browser client code.

## Sync Window & Agenda Rules
- **Rolling Window (`-7d` to `+30d`):** Query Google Calendar events strictly within `[now - 7 days, now + 30 days]` in UTC (`timeMin` / `timeMax`, `singleEvents=true`, `orderBy=startTime`).
- **Unified Daily Agenda:** Display pulled Google Calendar events alongside local tasks that have `due_at` set, sorted chronologically with `Geist Mono` timestamps.

## Pushing Scheduled Tasks (Idempotency)
- **Push Trigger:** Only push an `item` to Google Calendar when `due_at IS NOT NULL` and `sync_to_gcal = true` (and `deleted_at IS NULL`).
- **Duplicate Prevention (`gcal_event_id`):**
  - On first push (`gcal_event_id IS NULL`), create the Google Calendar event via `POST /calendars/primary/events`, then persist the returned `id` in `items.gcal_event_id`.
  - On subsequent edits (`gcal_event_id IS NOT NULL`), update the existing event via `PATCH /calendars/primary/events/{gcal_event_id}` instead of creating a new one.
  - If a pushed task is soft-deleted (`deleted_at IS NOT NULL`) or `sync_to_gcal` becomes `false`, delete/cancel the linked event (`DELETE /calendars/primary/events/{gcal_event_id}`) and clear `gcal_event_id`.
- **Conflict Handling:** If Google returns `404` or `410` for an existing `gcal_event_id`, clear `gcal_event_id` locally or treat it as removed per sync state rather than crashing the sync loop.
