# Navigator Changelog

## User-Visible Changes

- **Replaced Split Folder Tree with Drill-Down Explorer (`src/components/notes-navigator.tsx`):**
  - Removed the persistent split folder tree (`src/components/folder-tree.tsx`) and the mobile Folders/Notes tab switcher so desktop and phone share one unified, single-scroll column.
- **Breadcrumb & Searchable Folder Picker:**
  - Added a clickable breadcrumb (`All ▾` or `All › C++ › Pointers ▾`) in the Navigator header; the current segment uses `--accent-peach`.
  - Clicking the root segment or chevron opens a searchable folder picker (popover on desktop, bottom sheet on mobile) with arrow-key navigation, Enter to select, Escape to close, and a **Show empty folders** toggle (zero-note folders are hidden by default).
- **Consolidated `+ New` Menu:**
  - Replaced the separate Import, Folder, and Note header buttons with a single neutral `+ New` menu containing `New note`, `New folder`, and `Import`, with full keyboard navigation (`Enter`, `ArrowUp`/`ArrowDown`, `Escape`).
- **Drill-Down Folder Rows & Compact Note Rows:**
  - Direct subfolders render above notes with muted icons, right-aligned `IBM Plex Mono` counts, and chevrons.
  - Note rows are compact (`min-h-[72px]`) with serif titles (`Untitled` when empty), clean 1-line previews, relative dates (`Today`, `Yesterday`, `3 days ago`, `22 Dec`), and folder names shown only in the `All` view or while searching.
  - Notes starting with fenced code blocks (such as ```` ```html ````) display a language badge (`HTML`, `C++`, etc.) and the first non-empty code line without raw ```` ``` ```` fence markers.
- **Recent Strip, Live Search & Sort:**
  - Added a **Recent** strip (last 3–5 opened notes, stored per device under `knowted:navigator-v2:recent`), automatically hidden when empty or while searching.
  - Added a live Navigator search field (`Search notes…`) covering all folders, plus a persisted sort selector (`Last edited`, `Title A–Z`, `Created` under `knowted:navigator-v2:sort`).
- **Keyboard & Motion:**
  - Arrow keys move continuously across folder and note rows; `Enter` opens; `Backspace` on a note deletes it with the 5-second undo toast, and `Backspace` on a breadcrumb or folder row steps up one level.
  - Added 150ms fade/slide row transitions and 150ms folder-entry fades honoring `prefers-reduced-motion`.

## Known Issues Not Fixed

- Inline folder rename and folder delete actions were not re-added as per-row buttons in the drill-down list (folder creation is in `+ New -> New folder`).
- The pre-existing unused-prop lint warnings in `src/components/notes-workspace.tsx` (`navigatorSplitHeight`, `onNavigatorSplitHeightChange`) were left in place to preserve the `NotesWorkspaceProps` interface expected by `src/app/page.tsx`.
