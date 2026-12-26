'use client';

import { useEffect, useRef } from 'react';
import {
  htmlElementToProseMarkdown,
  proseMarkdownToHtml,
} from '@/lib/editor/markdown-blocks';

interface LiveProseBlockProps {
  value: string;
  placeholder?: string;
  onChange: (nextMarkdown: string) => void;
  onDoubleClickInsert?: (coords: { x: number; y: number }) => void;
  onFocusBlock?: () => void;
  onSelectionText?: (text: string) => void;
  className?: string;
}

export function LiveProseBlock({
  value,
  placeholder = 'Write notes or Markdown…',
  onChange,
  onDoubleClickInsert,
  onFocusBlock,
  onSelectionText,
  className = '',
}: LiveProseBlockProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastSyncedRef = useRef<string>(value);
  const isComposingRef = useRef(false);

  // Sync external value changes (note switch, AI apply, dictation) without clobbering active typing
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastSyncedRef.current) return;
    lastSyncedRef.current = value;
    el.innerHTML = proseMarkdownToHtml(value);
  }, [value]);

  // Initial mount hydration
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = proseMarkdownToHtml(value);
    lastSyncedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncFromDom() {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlElementToProseMarkdown(el);
    lastSyncedRef.current = md;
    onChange(md);
  }

  function reportSelection() {
    if (!onSelectionText) return;
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) {
      onSelectionText('');
      return;
    }
    if (el.contains(sel.anchorNode)) {
      onSelectionText(sel.toString());
    }
  }

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Note documentation editor"
      data-placeholder={placeholder}
      onFocus={() => onFocusBlock?.()}
      onInput={() => {
        if (!isComposingRef.current) {
          syncFromDom();
        }
      }}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={() => {
        isComposingRef.current = false;
        syncFromDom();
      }}
      onMouseUp={reportSelection}
      onKeyUp={reportSelection}
      onDoubleClick={(e) => {
        if (!onDoubleClickInsert) return;
        // Let word-selection happen on text if Shift is held; otherwise offer quick snippet insertion
        const sel = window.getSelection();
        const selected = sel?.toString().trim() ?? '';
        // If user double-clicked on empty area or whitespace (no word selected), show popup immediately;
        // if they double-clicked at the end of a line / empty line, also show popup.
        if (!selected || e.target === editorRef.current) {
          onDoubleClickInsert({ x: e.clientX, y: e.clientY });
        }
      }}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          e.stopPropagation();
          document.execCommand('bold');
          syncFromDom();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          e.stopPropagation();
          document.execCommand('italic');
          syncFromDom();
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          document.execCommand('insertText', false, '  ');
          syncFromDom();
        }
      }}
      className={`min-h-[36px] w-full whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--ink-primary)] focus:outline-none empty:before:pointer-events-none empty:before:text-[var(--ink-muted)] empty:before:content-[attr(data-placeholder)] [&_strong]:font-semibold [&_strong]:text-[var(--ink-primary)] [&_em]:italic ${className}`}
    />
  );
}
