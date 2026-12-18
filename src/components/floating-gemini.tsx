'use client';

import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { CopilotPanel } from '@/components/copilot-panel';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';
import type { Folder, Item } from '@/lib/types/item';

interface FloatingGeminiProps {
  items: Item[];
  folders: Folder[];
  activeNote: Item | null;
  onApplyNoteBody: (noteId: string, nextBody: string) => void;
  hidden: boolean;
  onHideChange: (hidden: boolean) => void;
}

const ORB_STORAGE_KEY = 'personal-os:gemini-orb-pos-v1';
const ORB_SIZE = 50;

function getDefaultPos(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return {
    x: Math.max(16, window.innerWidth - ORB_SIZE - 22),
    y: Math.max(72, window.innerHeight - ORB_SIZE - 90),
  };
}

function clampPos(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  return {
    x: Math.min(Math.max(12, x), Math.max(12, window.innerWidth - ORB_SIZE - 12)),
    y: Math.min(Math.max(60, y), Math.max(60, window.innerHeight - ORB_SIZE - 16)),
  };
}

export function FloatingGemini({
  items,
  folders,
  activeNote,
  onApplyNoteBody,
  hidden,
  onHideChange,
}: FloatingGeminiProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const [dragging, setDragging] = useState(false);
  const [overTrash, setOverTrash] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const chatPresence = useAnimatedPresence(chatOpen && !hidden, 300);

  const trashZoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(ORB_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { x?: number; y?: number };
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            setPos(clampPos(parsed.x, parsed.y));
            return;
          }
        }
      } catch {
        // ignore invalid storage
      }
      setPos(getDefaultPos());
    }, 0);

    function onResize() {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
    }
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  function resetPosition() {
    const def = getDefaultPos();
    setPos(def);
    try {
      window.localStorage.setItem(ORB_STORAGE_KEY, JSON.stringify(def));
    } catch {
      // ignore
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (!pos) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = pos.x;
    const origY = pos.y;
    let moved = false;
    let latestPos = { x: origX, y: origY };
    let isOverTrashNow = false;

    setDragging(true);

    function checkTrashOverlap(cx: number, cy: number): boolean {
      const rect = trashZoneRef.current?.getBoundingClientRect();
      if (!rect) return false;
      return (
        cx >= rect.left - 18 &&
        cx <= rect.right + 18 &&
        cy >= rect.top - 18 &&
        cy <= rect.bottom + 18
      );
    }

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.hypot(dx, dy) > 5) {
        moved = true;
      }
      latestPos = clampPos(origX + dx, origY + dy);
      setPos(latestPos);
      isOverTrashNow = checkTrashOverlap(ev.clientX, ev.clientY);
      setOverTrash(isOverTrashNow);
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragging(false);
      setOverTrash(false);

      if (isOverTrashNow) {
        setChatOpen(false);
        onHideChange(true);
        return;
      }

      if (moved) {
        try {
          window.localStorage.setItem(
            ORB_STORAGE_KEY,
            JSON.stringify(latestPos)
          );
        } catch {
          // ignore
        }
      } else {
        setChatOpen((prev) => !prev);
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  if (hidden || !pos) return null;

  // Compute floating chat box coordinates anchored cleanly near orb
  const boxWidth = typeof window !== 'undefined' ? Math.min(380, window.innerWidth - 24) : 360;
  const boxHeight = typeof window !== 'undefined' ? Math.min(500, window.innerHeight * 0.68) : 460;
  const boxLeft =
    typeof window !== 'undefined'
      ? Math.min(
          Math.max(12, pos.x - boxWidth + ORB_SIZE),
          Math.max(12, window.innerWidth - boxWidth - 12)
        )
      : 16;
  const boxTop =
    typeof window !== 'undefined'
      ? pos.y - boxHeight - 12 >= 60
        ? pos.y - boxHeight - 12
        : Math.min(pos.y + ORB_SIZE + 12, window.innerHeight - boxHeight - 12)
      : 80;

  return (
    <>
      {/* Draggable Floating Gemini AI Orb */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        aria-label="Gemini AI (drag to move, tap to open)"
        title="Drag to move anywhere · Tap to open Gemini AI"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: `${ORB_SIZE}px`,
          height: `${ORB_SIZE}px`,
        }}
        className={`fixed z-40 flex touch-none select-none items-center justify-center rounded-full border border-[var(--accent-gold)]/80 bg-[var(--bg-surface)] text-[var(--accent-gold)] transition-transform ${
          dragging
            ? 'scale-110 cursor-grabbing bg-[var(--bg-canvas)]'
            : 'hover:scale-105 cursor-grab'
        }`}
      >
        <Sparkles className="h-5 w-5 stroke-[1.6]" />
      </button>

      {/* Slide-up Drop-to-Hide Trash Zone while dragging */}
      {dragging ? (
        <div className="pos-pop-in fixed inset-x-0 bottom-6 z-50 flex justify-center pointer-events-none">
          <div
            ref={trashZoneRef}
            className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 font-mono text-xs transition-all duration-200 ${
              overTrash
                ? 'scale-105 border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)] text-[var(--on-accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
            }`}
          >
            <Trash2 className="h-4 w-4 stroke-[1.5]" />
            <span>{overTrash ? 'Release to hide' : 'Drop here to hide'}</span>
          </div>
        </div>
      ) : null}

      {/* Soft Floating Hover Chat Window */}
      {chatPresence.mounted ? (
        <div
          style={{
            left: `${boxLeft}px`,
            top: `${boxTop}px`,
            width: `${boxWidth}px`,
            height: `${boxHeight}px`,
          }}
          className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
            chatPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3.5 py-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--accent-gold)]">
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Gemini AI</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetPosition}
                title="Reset Gemini AI button position"
                aria-label="Reset Gemini AI button position"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                title="Close Gemini AI"
                aria-label="Close Gemini AI"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <CopilotPanel
              items={items}
              folders={folders}
              activeNote={activeNote}
              onApplyNoteBody={onApplyNoteBody}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
