# Knowted Privacy Policy

Knowted is a local-first personal workspace. We do not run third-party analytics, tracking pixels, session timelines, or behavior profiling.

## 1. What Is Stored and Where

### On Your Device (IndexedDB & `localStorage`)
- **Workspace content:** Your captures, notes, tasks, checklists, and folder tree are stored locally in your browser/app IndexedDB (`personal-os-db`).
- **Preferences & drafts:** Theme, density, keyboard shortcuts, and unsaved capture drafts (`knowted:capture-draft-v1`) are stored in `localStorage`.
- **On-device counts:** Any progress or item count badge is computed locally on your device (`Only on this device`) and is never sent to a server for profiling.

### In Supabase (Only When You Sign In)
- **Account:** Your email address (and Google OAuth ID if you sign in with Google) in `auth.users`.
- **Synced content:** Your `items` and `folders` rows, protected by strict Row-Level Security (`auth.uid() = user_id`).
- **Profile (`public.profiles`):** Your `handle`, optional `display_name`, optional `title`, deterministic `avatar_seed`, and `is_public` flag.
- **Google Calendar (optional):** If you connect Google Calendar, OAuth tokens are stored in HTTP-only cookies / server session solely to fetch and sync your `-7d` to `+30d` events.

## 2. Who Can See Your Data

- **Notes, captures, tasks, folders, and attachments:** Only you (`auth.uid() = user_id`).
- **Profile:** Private by default (`is_public = false`). If you explicitly enable **Public visibility**, only your `handle`, `display_name`, `avatar_seed`, and `title` are readable.

## 3. Exporting and Deleting Your Data

- **Export:** Open **Settings → Download my data (JSON)** (or **Tools → Export backup**) at any time to download a complete JSON archive of your folders and items.
- **Delete:** Open your **Profile** card in the sidebar footer and choose **Delete my account**. After confirmation, Knowted permanently deletes your `items`, `folders`, `profiles` row, and `auth.users` account (when service-role deletion is configured on the server) and clears local IndexedDB data.
