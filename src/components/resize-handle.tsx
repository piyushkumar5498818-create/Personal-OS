'use client';

import { useState } from 'react';

interface ResizeHandleProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** 'grow-right' for handles on the right edge of a left panel; 'grow-left' for handles on the left edge of a right panel */
  direction: 'grow-right' | 'grow-left';
  onChange: (nextWidth: number) => void;
  onDraggingChange?: (dragging: boolean) => void;
  className?: string;
}

export function ResizeHandle({
  label,
  value,
  min,
  max,
  direction,
  onChange,
  onDraggingChange,
  className = '',
}: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false);

  function clamp(next: number) {
    return Math.min(max, Math.max(min, Math.round(next)));
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = value;

    setDragging(true);
    onDraggingChange?.(true);

    function onPointerMove(moveEvent: PointerEvent) {
      const delta = moveEvent.clientX - startX;
      const signed = direction === 'grow-right' ? delta : -delta;
      onChange(clamp(startWidth + signed));
    }

    function onPointerUp() {
      setDragging(false);
      onDraggingChange?.(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 24 : 8;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(clamp(value + (direction === 'grow-right' ? -step : step)));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(clamp(value + (direction === 'grow-right' ? step : -step)));
    }
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      title={`${label} (${value}px) — drag or use arrow keys`}
      className={`group relative z-10 -mx-[3px] hidden w-[7px] shrink-0 cursor-col-resize select-none items-stretch justify-center focus-visible:outline-none md:flex ${className}`}
    >
      <span
        className={`w-[2px] transition-colors duration-150 ${
          dragging
            ? 'bg-[var(--accent-sage)]'
            : 'bg-transparent group-hover:bg-[var(--accent-sage)]/70 group-focus-visible:bg-[var(--accent-sage)]'
        }`}
      />
    </div>
  );
}
