'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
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
const BOX_SIZE_STORAGE_KEY = 'personal-os:gemini-box-size-v1';
const ORB_SIZE = 50;
const MIN_BOX_WIDTH = 300;
const MIN_BOX_HEIGHT = 320;
const DEFAULT_BOX_WIDTH = 420;
const DEFAULT_BOX_HEIGHT = 520;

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

function clampBoxSize(w: number, h: number): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: DEFAULT_BOX_WIDTH, height: DEFAULT_BOX_HEIGHT };
  }
  const maxW = Math.max(MIN_BOX_WIDTH, Math.min(780, window.innerWidth - 24));
  const maxH = Math.max(MIN_BOX_HEIGHT, window.innerHeight - 72);
  return {
    width: Math.min(Math.max(MIN_BOX_WIDTH, w), maxW),
    height: Math.min(Math.max(MIN_BOX_HEIGHT, h), maxH),
  };
}

function clampBoxRect(
  left: number,
  top: number,
  width: number,
  height: number
): { left: number; top: number; width: number; height: number } {
  const size = clampBoxSize(width, height);
  if (typeof window === 'undefined') {
    return { left, top, ...size };
  }
  return {
    left: Math.min(
      Math.max(12, left),
      Math.max(12, window.innerWidth - size.width - 12)
    ),
    top: Math.min(
      Math.max(58, top),
      Math.max(58, window.innerHeight - size.height - 12)
    ),
    ...size,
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
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: DEFAULT_BOX_WIDTH,
    height: DEFAULT_BOX_HEIGHT,
  });
  const [customBoxPos, setCustomBoxPos] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);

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
          } else {
            setPos(getDefaultPos());
          }
        } else {
          setPos(getDefaultPos());
        }

        const savedSize = window.localStorage.getItem(BOX_SIZE_STORAGE_KEY);
        if (savedSize) {
          const parsedSize = JSON.parse(savedSize) as {
            width?: number;
            height?: number;
          };
          if (
            typeof parsedSize.width === 'number' &&
            typeof parsedSize.height === 'number'
          ) {
            setBoxSize(clampBoxSize(parsedSize.width, parsedSize.height));
          }
        } else {
          setBoxSize(clampBoxSize(DEFAULT_BOX_WIDTH, DEFAULT_BOX_HEIGHT));
        }
      } catch {
        setPos(getDefaultPos());
      }
    }, 0);

    function onResize() {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
      setBoxSize((prev) => clampBoxSize(prev.width, prev.height));
    }
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  function persistBoxSize(next: { width: number; height: number }) {
    try {
      window.localStorage.setItem(BOX_SIZE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function resetPosition() {
    const def = getDefaultPos();
    const defSize = clampBoxSize(DEFAULT_BOX_WIDTH, DEFAULT_BOX_HEIGHT);
    setPos(def);
    setBoxSize(defSize);
    setCustomBoxPos(null);
    setExpanded(false);
    persistBoxSize(defSize);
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
        setCustomBoxPos(null);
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

  function startBoxDrag(
    e: React.PointerEvent<HTMLDivElement>,
    currentRect: { left: number; top: number; width: number; height: number }
  ) {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;

    function onMove(ev: PointerEvent) {
      const next = clampBoxRect(
        currentRect.left + (ev.clientX - startX),
        currentRect.top + (ev.clientY - startY),
        currentRect.width,
        currentRect.height
      );
      setCustomBoxPos({ left: next.left, top: next.top });
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startBoxResize(
    e: React.PointerEvent<HTMLDivElement>,
    edge: 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'bottom-right',
    currentRect: { left: number; top: number; width: number; height: number }
  ) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    let latestSize = { width: currentRect.width, height: currentRect.height };

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      let nextLeft = currentRect.left;
      let nextTop = currentRect.top;
      let nextWidth = currentRect.width;
      let nextHeight = currentRect.height;

      if (edge === 'left' || edge === 'top-left') {
        const clamped = clampBoxSize(currentRect.width - dx, currentRect.height);
        nextLeft = currentRect.left + (currentRect.width - clamped.width);
        nextWidth = clamped.width;
      }
      if (edge === 'right' || edge === 'bottom-right') {
        nextWidth = currentRect.width + dx;
      }
      if (edge === 'top' || edge === 'top-left') {
        const clamped = clampBoxSize(nextWidth, currentRect.height - dy);
        nextTop = currentRect.top + (currentRect.height - clamped.height);
        nextHeight = clamped.height;
      }
      if (edge === 'bottom' || edge === 'bottom-right') {
        nextHeight = currentRect.height + dy;
      }

      const finalRect = clampBoxRect(nextLeft, nextTop, nextWidth, nextHeight);
      latestSize = { width: finalRect.width, height: finalRect.height };
      setExpanded(false);
      setBoxSize(latestSize);
      setCustomBoxPos({ left: finalRect.left, top: finalRect.top });
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      persistBoxSize(latestSize);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  if (hidden || !pos) return null;

  const activeSize = expanded
    ? clampBoxSize(640, typeof window !== 'undefined' ? window.innerHeight - 90 : 620)
    : clampBoxSize(boxSize.width, boxSize.height);

  const defaultLeft =
    typeof window !== 'undefined'
      ? Math.min(
          Math.max(12, pos.x - activeSize.width + ORB_SIZE),
          Math.max(12, window.innerWidth - activeSize.width - 12)
        )
      : 16;

  const defaultTop =
    typeof window !== 'undefined'
      ? pos.y - activeSize.height - 12 >= 58
        ? pos.y - activeSize.height - 12
        : Math.max(58, window.innerHeight - activeSize.height - 16)
      : 80;

  const boxRect = clampBoxRect(
    customBoxPos?.left ?? defaultLeft,
    customBoxPos?.top ?? defaultTop,
    activeSize.width,
    activeSize.height
  );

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

      {/* Resizable & Draggable Floating Chat Window */}
      {chatPresence.mounted ? (
        <div
          style={{
            left: `${boxRect.left}px`,
            top: `${boxRect.top}px`,
            width: `${boxRect.width}px`,
            height: `${boxRect.height}px`,
          }}
          className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
            chatPresence.closing ? 'pos-pop-out' : 'pos-pop-in'
          }`}
        >
          {/* Edge & Corner Resize Handles */}
          <div
            onPointerDown={(e) => startBoxResize(e, 'left', boxRect)}
            title="Drag to resize width"
            className="absolute inset-y-3 left-0 z-20 w-1.5 cursor-ew-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'right', boxRect)}
            title="Drag to resize width"
            className="absolute inset-y-3 right-0 z-20 w-1.5 cursor-ew-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'top', boxRect)}
            title="Drag to resize height"
            className="absolute inset-x-3 top-0 z-20 h-1.5 cursor-ns-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'bottom', boxRect)}
            title="Drag to resize height"
            className="absolute inset-x-3 bottom-0 z-20 h-1.5 cursor-ns-resize hover:bg-[var(--accent-gold)]/30"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'top-left', boxRect)}
            title="Drag corner to resize"
            className="absolute left-0 top-0 z-30 h-3 w-3 cursor-nwse-resize"
          />
          <div
            onPointerDown={(e) => startBoxResize(e, 'bottom-right', boxRect)}
            title="Drag corner to resize"
            className="absolute bottom-0 right-0 z-30 h-3 w-3 cursor-nwse-resize"
          />

          {/* Draggable Header Bar */}
          <div
            onPointerDown={(e) => startBoxDrag(e, boxRect)}
            className="flex shrink-0 cursor-grab items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3.5 py-2 active:cursor-grabbing"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--accent-gold)]">
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Gemini AI</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                title={expanded ? 'Compact size' : 'Expand window'}
                aria-label={expanded ? 'Compact Gemini AI window' : 'Expand Gemini AI window'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5 stroke-[1.5]" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 stroke-[1.5]" />
                )}
              </button>
              <button
                type="button"
                onClick={resetPosition}
                title="Reset Gemini AI size & position"
                aria-label="Reset Gemini AI size and position"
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
