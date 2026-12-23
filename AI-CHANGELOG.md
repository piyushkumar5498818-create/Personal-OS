# Knowted AI (Gemini) Changelog

## Security & Reliability Fixes
- **Authenticated route (`src/app/api/ai/copilot/route.ts`):** Requires a valid Supabase session (`auth.getUser()`) and returns `401` (`Sign in to use AI.`) when unauthenticated.
- **Per-user daily rate limit (`SCHEMA.sql` `public.ai_usage`):** Enforces a 50-requests/day limit per user (`429` when exceeded) with RLS (`auth.uid() = user_id`).
- **Input size & schema validation (`src/lib/ai/copilot-validation.ts`):** Rejects request bodies >60,000 chars (`413`), validates `prompt` (≤2,000 chars), `history` (≤6 turns), and `activeNote` fields (`400`), and truncates note bodies to 12,000 chars server-side with a reply notice.
- **Model & SDK config (`@google/genai@3.12.0`):** Uses `GEMINI_MODEL` (default `gemini-3.8-flash`) with `GEMINI_MODEL_FALLBACK` (default `gemini-3.5-flash-lite`), and `responseSchema` with `Type.OBJECT` / `Type.STRING`.
- **Safe JSON parsing & error mapping:** Non-JSON model replies fall back to `{ reply: rawText.slice(0, 2000), proposedBody: undefined }` (`200`). Missing `GEMINI_API_KEY` returns `503` (`AI is not configured on this server.`); quota errors return `429`; provider errors return `502` without leaking raw error text or note content.

## Safe Editing, Performance & UX
- **Removed floating orb (`floating-gemini.tsx` deleted):** Replaced the floating orb with a 360px right-docked **Ask AI** panel inside `NoteEditor` (next to **History**, resizable, `Escape` returns focus to the editor) plus `"Ask AI about this note"` in `CommandPalette`.
- **Scoped targets & line-diff preview (`src/lib/ai/line-diff.ts`):** Supports `Selection`, `Code block`, and `Whole note` targets, displays a one-line context + Gemini disclosure bar, and shows an LCS line diff (`Added` / `Removed`) with **Apply** / **Discard**.
- **Snapshot + Undo:** Every AI apply calls `saveNoteSnapshot` (in both auto-save and manual modes) and shows a 5-second **Undo** toast that restores the previous note body.
- **Performance:** `CopilotPanel` no longer receives the full `items` array or recomputes `computeWorkspaceStats` on every keystroke.

## Environment Variables (Vercel Project Settings)
- `GEMINI_API_KEY` *(required, server-only)*
- `GEMINI_MODEL` *(optional, defaults to `gemini-3.8-flash`)*
- `GEMINI_MODEL_FALLBACK` *(optional, defaults to `gemini-3.5-flash-lite`)*

## Known Issues Not Changed (Per Scope)
- `src/app/api/code/run/route.ts` and `src/app/api/terminal/exec/route.ts` (localhost-only zsh) do not check `auth.getUser()` and were left untouched per S3.
