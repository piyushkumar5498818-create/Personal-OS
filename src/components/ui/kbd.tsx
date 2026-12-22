'use client';

import { useSyncExternalStore } from 'react';

function subscribeNoop() {
  return () => {};
}

function getIsMacClient(): boolean {
  if (typeof navigator === 'undefined') return true;
  return /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
}

function getIsMacServer(): boolean {
  return true;
}

export function useIsMac(): boolean {
  return useSyncExternalStore(subscribeNoop, getIsMacClient, getIsMacServer);
}

export function formatShortcut(key: string, mod = false, isMac = true): string {
  const upper = key.toUpperCase();
  if (!mod) return upper;
  return isMac ? `⌘${upper}` : `Ctrl ${upper}`;
}

interface KbdProps {
  shortcut: string;
  mod?: boolean;
  className?: string;
}

export function Kbd({ shortcut, mod = false, className = '' }: KbdProps) {
  const isMac = useIsMac();
  const label = formatShortcut(shortcut, mod, isMac);

  return (
    <kbd
      className={`inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--text-muted)] ${className}`}
    >
      {label}
    </kbd>
  );
}
