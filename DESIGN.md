# Knowted Voice-First Capture — Design System (`DESIGN.md`)

**Stitch Project:** `Knowted Voice-First Capture` (`projects/13705137621022792785`)  
**Stitch Design System Asset:** `assets/9372896485f1467cb15d337d5f87d19c`  
**Style:** Flat Minimalism with Editorial & Tactile influences — zero decorative shadows, zero gradients, zero emojis, `1px` hairline borders, WCAG AA contrast.

---

## 1. Colour Palette

### Evening (Dark, Default)
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#1B1815` | Base canvas background |
| `--bg-surface` | `#24201C` | Cards, inputs, grouped list containers |
| `--bg-raised` | `#2D2823` | Active states, bottom sheets, floating docks |
| `--border` | `#38322C` | `1px` solid hairline borders & dividers |
| `--text` | `#F2EFE9` | Primary text |
| `--text-muted` | `#ABA399` | Secondary text, timestamps, helper lines (WCAG AA) |
| `--accent` | `#7F986B` | Primary Sage accent (focus rings, active borders) |
| `--accent-strong` | `#566947` | Primary solid button fill (`Save`, `Tap to speak`) |
| `--on-accent` | `#F6F2E9` | Text & icons on Sage fills |
| `--warning` | `#E0B45C` | **Gold** — strictly reserved for active listening state (`Stop` outline, `Listening…`, live transcript border) |
| `--danger` | `#E07A5F` | Error / unavailable / destructive states |
| `--success` | `#8AA376` | Saved / synced confirmation |

### Paper (Light Alternative)
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F6F2E9` | Base canvas background |
| `--bg-surface` | `#EFEAE0` | Cards, inputs, grouped list containers |
| `--bg-raised` | `#FFFFFF` | Active states, floating docks |
| `--border` | `#D6CFC0` | `1px` solid hairline borders & dividers |
| `--text` | `#1B1815` | Primary text |
| `--text-muted` | `#5F584F` | Secondary text, timestamps, helper lines (WCAG AA) |
| `--accent` | `#4E6140` | Primary Sage accent |
| `--accent-strong` | `#465839` | Primary solid button fill |
| `--on-accent` | `#F6F2E9` | Text & icons on Sage fills |
| `--warning` | `#94620E` | **Gold / Amber** — active listening state (WCAG AA on light) |
| `--danger` | `#B84227` | Error / unavailable / destructive states |
| `--success` | `#4E6140` | Saved / synced confirmation |

---

## 2. Typography

| Role | Font Family | Size | Weight | Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `headline-lg` | `Fraunces` | `36px` | `500` | `44px` | Desktop titles (`-0.02em`) |
| `headline-lg-mobile` | `Fraunces` | `28px` | `500` | `34px` | Mobile titles (`-0.015em`) |
| `headline-md` | `Fraunces` | `24px` | `500` | `30px` | Section / screen headers |
| `headline-sm` | `Fraunces` | `20px` | `500` | `26px` | Card / capture headers |
| `title-md` | `Manrope` | `18px` | `600` | `24px` | Subheaders & dialog titles |
| `body-lg` | `Manrope` | `18px` | `400` | `28px` | Live transcript text |
| `body-md` | `Manrope` | `16px` | `400` | `24px` | **Minimum body & input size on phone** |
| `label-lg` | `Manrope` | `15px` | `600` | `20px` | Button labels |
| `label-mono-md` | `IBM Plex Mono` | `13px` | `500` | `18px` | Detected type pills, shortcut keys (`Return`, `⌘ Space`) |
| `label-mono-sm` | `IBM Plex Mono` | `11px` | `500` | `16px` | Timestamps (`2m ago`), status pills (`LISTENING`), `INBOX` label |

---

## 3. Spacing & Radii

### Spacing Rhythm (`4px` / `8px` grid)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `space-xs` | `4px` (`0.25rem`) | Icon-to-label gaps inside chips |
| `space-sm` | `8px` (`0.5rem`) | Compact element gaps, metadata stacking |
| `space-md` | `16px` (`1rem`) | Standard card padding & gutters |
| `space-lg` | `24px` (`1.5rem`) | Section separation & capture hero breathing room |
| `space-xl` | `32px` (`2rem`) | Major structural breaks & safe-area buffers |
| `margin` | `20px` (`1.25rem`) | Mobile outer canvas horizontal margin |

### Corner Radii (Strict)
| Tier | Radius | Components |
| :--- | :--- | :--- |
| Controls & Chips | `6px` | Buttons, mode chips (`Thought`, `Task`, `Checklist`), status pills |
| Cards & Inputs | `10px` | `"Or type"` field, live transcript card, confirmation card, Mac window |
| Sheets Only | `14px` | Bottom sheets & modal drawers |
| Hero Mic Button | `9999px` | `96×96px` Android `"Tap to speak"` / `"Stop"` button (`48×48px` on Mac) |
