'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';

interface PopoverProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  children: ReactNode;
  className?: string;
  align?: 'left' | 'right';
}

export function Popover({
  open,
  onClose,
  triggerRef,
  children,
  className = '',
  align = 'right',
}: PopoverProps) {
  const presence = useAnimatedPresence(open, 150);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        triggerRef?.current?.focus();
      }
    }

    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        panelRef.current?.contains(target) ||
        triggerRef?.current?.contains(target)
      ) {
        return;
      }
      onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, onClose, triggerRef]);

  if (!presence.mounted) return null;

  return (
    <div
      ref={panelRef}
      style={{
        zIndex: 'var(--z-menu)',
        boxShadow: 'var(--shadow-floating)',
        transformOrigin: align === 'right' ? 'top right' : 'top left',
      }}
      className={`rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-canvas)] ${
        presence.closing ? 'kt-menu-exit' : 'kt-menu-enter'
      } ${className}`}
    >
      {children}
    </div>
  );
}
