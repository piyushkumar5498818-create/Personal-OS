---
name: local-first-sync
description: >-
  Enforce local-first, offline-resilient data flows with optimistic <16ms UI
  writes backed by IndexedDB and Supabase Realtime, last-write-wins UTC
  timestamps, soft deletes, and single-user RLS. Use when implementing storage,
  caching, mutations, or cloud sync.
---

# Local-First Sync Architecture

Use this skill whenever reading, writing, caching, or synchronizing `items` across IndexedDB and Supabase PostgreSQL/Realtime.

## Core Invariants
1. **Optimistic `<16ms` UI Writes:**
   - Every create, edit, toggle, or delete writes immediately to React state + IndexedDB on the main thread before any network request starts.
   - Never block user typing, capture submission, or checkbox toggling on a Supabase round-trip.
2. **Offline Queue & Sync State:**
   - Track local sync metadata per item (e.g., `sync_status: 'synced' | 'pending' | 'error'`) in IndexedDB so offline edits made during classes or weak signal replay cleanly when connectivity returns.
3. **Last-Write-Wins (LWW) with UTC Timestamps:**
   - Store and compare `updated_at` in ISO-8601 UTC (`timestamptz` in Postgres).
   - When merging remote Realtime payloads into IndexedDB, only overwrite a local record if `remote.updated_at >= local.updated_at` (or if the local record is not `pending`).
4. **Soft Deletes Only (`deleted_at`):**
   - Never issue hard `DELETE` queries from the client during normal operation.
   - Deleting an item sets `deleted_at = now() (UTC)` and `updated_at = now() (UTC)` so deletions propagate reliably to the other device via Realtime and delta sync.
   - Filter out rows where `deleted_at IS NOT NULL` in active UI views.
5. **Single-User Row-Level Security (RLS):**
   - Every table queried by the client must have RLS enabled with `auth.uid() = user_id` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
   - Always include `user_id` on local records once authenticated so IndexedDB records map 1:1 to Supabase rows.

## Sync Lifecycle Flow
1. **App Boot:** Hydrate UI immediately from IndexedDB (`<16ms`), then subscribe to Supabase Realtime `postgres_changes` on `items` and pull deltas (`updated_at > last_synced_at`).
2. **Local Mutation:** Generate `crypto.randomUUID()`, set `created_at` / `updated_at` in UTC, write to IndexedDB (`pending`), update UI immediately, then upsert to Supabase in the background and mark `synced`.
3. **Reconnect:** Flush all `pending` IndexedDB records in `updated_at` order, then pull missed remote changes.
