'use client';

import { useEffect, useRef } from 'react';

export interface UsePttGestureOptions {
  onStart: () => void;
  onStop: () => void;
  enabled?: boolean;
  pttKey?: 'control' | 'alt' | 'f9' | 'off';
}

/**
 * Bridges native push-to-talk events (`knowted:ptt-start` / `knowted:ptt-stop`
 * dispatched by Android Volume-Down >= 0.3s or Tauri Fn/Ctrl global hooks)
 * as well as an optional browser fallback (Control or F9 when not typing).
 */
export function usePttGesture({
  onStart,
  onStop,
  enabled = true,
  pttKey = 'control',
}: UsePttGestureOptions) {
  const onStartRef = useRef(onStart);
  const onStopRef = useRef(onStop);
  const holdingRef = useRef(false);

  useEffect(() => {
    onStartRef.current = onStart;
    onStopRef.current = onStop;
  }, [onStart, onStop]);

  useEffect(() => {
    if (!enabled) return;

    function handleNativeStart() {
      if (holdingRef.current) return;
      holdingRef.current = true;
      onStartRef.current();
    }

    function handleNativeStop() {
      if (!holdingRef.current) return;
      holdingRef.current = false;
      onStopRef.current();
    }

    function isTypingElement(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    }

    // Browser-only hold-to-talk fallback
    function matchesKey(e: KeyboardEvent): boolean {
      if (pttKey === 'off') return false;
      if (pttKey === 'f9') return e.code === 'F9';
      if (pttKey === 'alt') return e.code === 'AltLeft' || e.code === 'AltRight';
      return e.code === 'ControlLeft' || e.code === 'ControlRight';
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.repeat) return;
      if (!matchesKey(e)) return;
      if (isTypingElement(e.target) && e.code !== 'F9') return;
      e.preventDefault();
      handleNativeStart();
    }

    function handleKeyUp(e: KeyboardEvent) {
      if (!matchesKey(e)) return;
      handleNativeStop();
    }

    window.addEventListener('knowted:ptt-start', handleNativeStart);
    window.addEventListener('knowted:ptt-stop', handleNativeStop);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('knowted:ptt-start', handleNativeStart);
      window.removeEventListener('knowted:ptt-stop', handleNativeStop);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [enabled, pttKey]);
}
