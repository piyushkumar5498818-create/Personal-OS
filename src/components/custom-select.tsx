'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  className?: string;
  menuMinWidth?: number;
}

export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  menuMinWidth = 150,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const presence = useAnimatedPresence(open, 220);

  const selected = options.find((o) => o.value === value) ?? options[0];

  function toggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const width = Math.max(menuMinWidth, rect.width);
      const left = Math.min(
        rect.left,
        Math.max(8, window.innerWidth - width - 8)
      );
      const top = Math.min(
        rect.bottom + 6,
        Math.max(8, window.innerHeight - 240)
      );
      setMenuPos({ top, left, width });
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={toggleOpen}
        className={`inline-flex items-center justify-between gap-1.5 rounded-full bg-transparent font-mono text-[11px] text-[var(--ink-primary)] transition-colors focus:outline-none ${className}`}
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 stroke-[1.5] text-[var(--ink-muted)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {presence.mounted && menuPos ? (
        <div
          ref={menuRef}
          role="listbox"
          aria-label={ariaLabel}
          style={{
            top: `${menuPos.top}px`,
            left: `${menuPos.left}px`,
            minWidth: `${menuPos.width}px`,
          }}
          className={`fixed z-50 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 font-mono text-[11px] ${
            presence.closing ? 'pos-pop-out' : 'pos-pop-in'
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-sage)]'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]/70'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active ? (
                  <Check className="h-3 w-3 shrink-0 stroke-[1.75] text-[var(--accent-sage)]" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
