---
name: liquid-motion
description: Enforce symmetric opening and closing animations (260ms–360ms cubic-bezier) on every drawer, modal, dropdown, popover, and collapsible panel with zero instant 0ms unmounts.
---

# Liquid Motion & Symmetric Transitions

1. **Both Open AND Close:** Every modal, drawer, popover, dropdown, and collapsible panel MUST animate smoothly on **both** entry and exit (use `useAnimatedPresence` from `src/lib/ui/use-animated-presence.ts` or CSS `transition` on mounted elements—never conditionally unmount without an exit transition).
2. **No 0ms Snaps:** Use calm, relaxed durations (`260ms–360ms`) with `cubic-bezier(0.22, 1, 0.36, 1)` for opening/expanding and `cubic-bezier(0.4, 0, 1, 1)` for closing/collapsing.
3. **Respect Accessibility:** Only skip motion when `data-reduced-motion="true"` is active in `globals.css`.
4. **Width/Height Collapse:** When collapsing a side drawer or panel, animate `width`/`height` via explicit inline `style` alongside `opacity` and `transform` so Tailwind utility classes never override the collapsed `0px` state.
