---
name: zero-code-builder
description: >-
  Workflow guardrails for building cleanly with a beginner programmer: require
  approval before adding dependencies, build one vertical slice at a time, run
  typecheck and build after each slice, and summarize in 2-3 plain-English
  lines. Use on every implementation task.
---

# Zero-Code Builder Workflow

Use this skill on every coding, scaffolding, or refactoring task in this repository.

## Mandatory Rules
1. **Approval Before New Dependencies:**
   - Never run `npm install`, `pnpm add`, or modify `package.json` dependencies without listing the exact package(s), their purpose in plain language, and receiving explicit user approval first.
2. **One Vertical Slice at a Time:**
   - Deliver one end-to-end working slice per iteration (UI + local state/storage + any needed API/DB wiring for that slice) rather than building detached layers or speculative abstractions.
   - Keep files small, readable, and free of premature over-engineering.
3. **Verify After Every Slice:**
   - After completing each vertical slice, run the project's typecheck and production build commands (e.g., `npx tsc --noEmit` and `npm run build`) and confirm zero errors before moving on.
4. **Plain-English Summary (2–3 Lines):**
   - At the end of every slice, explain:
     - **What changed** (in plain English, avoiding dense jargon).
     - **How to test it** (exact steps to click, type, or run to verify it works).
   - Keep the summary concise (2–3 plain-English lines).
