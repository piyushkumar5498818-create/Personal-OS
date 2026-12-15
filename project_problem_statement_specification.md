# Project Specification: Personal OS (Synchronized Task, Note & Calendar Hub)

## 1. Problem Statement & Core Friction
Currently, my personal capture and task management workflow is fragmented across incompatible tools:
* **During classes or meetings:** I have to open the native Notes app on my MacBook or message myself on WhatsApp on my Android phone just to jot down quick thoughts or lecture points.
* **Shopping & quick reminders:** Whenever I need to buy something or remember an ad-hoc item, I dump it into Apple Notes on my Mac or a random note on my Android phone.
* **The Result:** Information is scattered, untracked, poorly synchronized between Android and macOS, and requires too much friction to capture or retrieve in the moment.

## 2. Project Vision & Success Criteria
Build a **single-user, open, low-latency personal productivity system** that centralizes everything in one place and keeps my Android phone and MacBook synchronized in real time.
* **Definition of Success:** I completely replace Apple Notes and WhatsApp self-messaging with this app for daily lecture notes, meeting notes, shopping lists, to-dos, and schedule tracking across both devices—while learning modern full-stack app architecture along the way.

## 3. Target Platforms & Ergonomics
* **Primary Devices:** Android smartphone (prominent daily mobile usage) and macOS (MacBook).
* **Single-User Calibration:** Built exclusively for me (`1 user`). No team workspaces, collaboration bloat, social features, or multi-tenant overhead.
* **Low-Friction Access:**
  * **Android:** Fast mobile capture (thumb-reachable bottom action bar, quick shortcuts/PWA/Capacitor installable app).
  * **macOS:** Keyboard-driven navigation, command palette (`Cmd+K`), and instant quick-capture shortcuts without reaching for the mouse.

## 4. Core Feature Requirements
1. **Quick Notes (Zero-Friction Capture):**
   * Instant scratchpad/capture bar for thoughts, shopping items, or urgent reminders during classes/meetings.
   * One-tap/one-keystroke creation with effortless triage into structured Notes, Tasks, or Shopping items later.
2. **Structured Notes:**
   * Clean, distraction-free markdown/rich-text notes for classes and meetings, organized by tags or simple folders.
3. **To-Do & Shopping List Manager:**
   * Fast task creation, due dates/times, priority flags, and dedicated quick-check modes (e.g., Shopping List mode on Android).
4. **Google Calendar Integration:**
   * Two-way sync with Google Calendar so classes, meetings, and time-blocked tasks appear together in a unified daily agenda.
5. **Cloud Sync & Offline Resilience:**
   * Sub-second real-time synchronization between Android and macOS.
   * Local-first caching so opening the app or typing a note works instantaneously—even with weak or offline internet during classes.
6. **Shortcut Utilities & Accessibility:**
   * Global/in-app keyboard shortcuts on macOS, quick-launch actions on Android, high-contrast readable typography, and accessible focus states.

## 5. Technical & Design Constraints (Anti-Slop Guardrails)
* **Architecture:** Single unified TypeScript codebase (**Next.js App Router + Tailwind CSS + Supabase PostgreSQL/Realtime + IndexedDB local cache**), packaged for Android via **Capacitor** and desktop via **PWA / Tauri**.
* **Anti-Slop UI:** Strictly utilitarian, high-craft interface inspired by Linear/Things/Raycast. No generic purple gradients, no Inter font, no cluttered card-inside-card layouts, and no decorative UI emojis.
* **Open & Portable:** Clean SQL schema and standard Markdown exportability so my notes and tasks are never locked into a proprietary format.
* **Builder Persona:** I am starting from zero in programming. Explain architectural decisions briefly in plain language, keep dependencies minimal, and build in small, verifiable vertical slices.