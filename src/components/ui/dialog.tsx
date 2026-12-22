'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui/button';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';

interface ModalBaseProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

function useDialogBehavior(
  open: boolean,
  onClose: () => void,
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const container = containerRef.current;
    if (container) {
      const firstFocusable = container.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && container) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, onClose, containerRef]);
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  className = '',
}: ModalBaseProps) {
  const presence = useAnimatedPresence(open, 220);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogBehavior(open, onClose, panelRef);

  if (!presence.mounted) return null;

  return (
    <div
      style={{ zIndex: 'var(--z-modal)' }}
      className={`fixed inset-0 flex items-center justify-center bg-black/55 p-4 ${
        presence.closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ boxShadow: 'var(--shadow-floating)' }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-canvas)] p-5 ${
          presence.closing ? 'kt-menu-exit' : 'kt-menu-enter'
        } ${className}`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id={titleId}
            className="font-serif text-[20px] font-medium text-[var(--text)]"
          >
            {title}
          </h2>
          <IconButton aria-label={`Close ${title}`} title="Close" onClick={onClose}>
            <X className="h-4 w-4 stroke-[1.5]" />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  className = '',
}: ModalBaseProps) {
  const presence = useAnimatedPresence(open, 220);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogBehavior(open, onClose, panelRef);

  if (!presence.mounted) return null;

  return (
    <div
      style={{ zIndex: 'var(--z-sheet)' }}
      className={`fixed inset-0 flex items-end bg-black/55 md:hidden ${
        presence.closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ boxShadow: 'var(--shadow-floating)' }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full rounded-t-[var(--radius-lg)] border-t border-[var(--border)] bg-[var(--bg-canvas)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] ${
          presence.closing ? 'kt-menu-exit' : 'kt-sheet-enter'
        } ${className}`}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2
            id={titleId}
            className="font-serif text-[16px] font-medium text-[var(--text)]"
          >
            {title}
          </h2>
          <IconButton aria-label={`Close ${title}`} title="Close" onClick={onClose}>
            <X className="h-4 w-4 stroke-[1.5]" />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
