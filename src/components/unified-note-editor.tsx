'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Code2,
  Copy,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { LiveProseBlock } from '@/components/live-prose-block';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import type { HtmlPreviewPayload } from '@/components/code-block-renderer';
import { apiUrl } from '@/lib/api/base-url';
import { safeRandomUUID } from '@/lib/db/indexeddb';
import { tokenizeCodeVerbatim, type TokenKind } from '@/lib/code/highlight';
import {
  parseMarkdownBlocks,
  serializeMarkdownBlocks,
  SNIPPET_LANGUAGES,
  type DocBlock,
} from '@/lib/editor/markdown-blocks';

const TOKEN_COLOR_CLASS: Record<TokenKind, string> = {
  plain: 'text-[var(--ink-primary)]',
  keyword: 'text-[var(--syn-keyword)]',
  type: 'text-[var(--syn-type)]',
  string: 'text-[var(--syn-string)]',
  number: 'text-[var(--syn-number)]',
  comment: 'text-[var(--syn-comment)] italic',
  func: 'text-[var(--syn-func)]',
};

interface EditableCodeCardProps {
  block: Extract<DocBlock, { kind: 'code' }>;
  showLineNumbers?: boolean;
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (globalLine: number) => void;
  stdinText?: string;
  onChangeCode: (nextCode: string) => void;
  onChangeLanguage: (nextLang: string) => void;
  onDeleteBlock: () => void;
  onTerminalResult?: (payload: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (payload: HtmlPreviewPayload) => void;
  onSelectCode?: (text: string) => void;
}

function EditableCodeCard({
  block,
  showLineNumbers = true,
  breakpoints,
  onToggleBreakpoint,
  stdinText = '',
  onChangeCode,
  onChangeLanguage,
  onDeleteBlock,
  onTerminalResult,
  onOpenHtmlPreview,
  onSelectCode,
}: EditableCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const langLower = block.language.toLowerCase();
  const isHtmlOrCss = langLower === 'html' || langLower === 'css';
  const isJs =
    langLower === 'js' || langLower === 'javascript' || langLower === 'ts';
  const isCompiledOrPython = ['c', 'cpp', 'c++', 'py', 'python'].includes(
    langLower
  );
  const isRunnable = isHtmlOrCss || isJs || isCompiledOrPython;
  const isDebuggable = ['c', 'cpp', 'c++', 'py', 'python'].includes(langLower);

  const lines = useMemo(() => block.code.split('\n'), [block.code]);
  const tokens = useMemo(
    () => tokenizeCodeVerbatim(block.code, block.language),
    [block.code, block.language]
  );

  async function handleRun(debug = false) {
    if (isHtmlOrCss) {
      const id = safeRandomUUID();
      const kind = langLower === 'html' ? 'html' : 'css';
      const srcDoc =
        kind === 'html'
          ? block.code
          : `<!doctype html><html><head><style>${block.code}</style></head><body><div class="preview">CSS Preview</div></body></html>`;
      onOpenHtmlPreview?.({
        title: `${kind.toUpperCase()} Preview`,
        srcDoc,
        kind,
      });
      void id;
      return;
    }

    if (isJs) {
      try {
        const logs: string[] = [];
        const origLog = console.log;
        console.log = (...args: unknown[]) => {
          logs.push(args.map((a) => String(a)).join(' '));
        };
        try {
          new Function(block.code)();
        } finally {
          console.log = origLog;
        }
        onTerminalResult?.({
          ok: true,
          exitCode: 0,
          stdout: logs.join('\n') || '(Executed with no console output)',
          stderr: '',
          language: 'js',
        });
      } catch (err) {
        onTerminalResult?.({
          ok: false,
          exitCode: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : 'Execution error',
          language: 'js',
        });
      }
      return;
    }

    if (!isCompiledOrPython) return;

    setRunning(true);
    try {
      const blockBreakpoints = breakpoints
        ? Array.from(breakpoints)
            .map((b) => b - block.startLine + 1)
            .filter((b) => b >= 1 && b <= lines.length)
        : [];

      const res = await fetch(apiUrl('/api/code/run'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: langLower,
          code: block.code,
          stdin: stdinText,
          debug,
          breakpoints: blockBreakpoints,
        }),
      });
      const data = (await res.json()) as TerminalOutputPayload;
      onTerminalResult?.(data);
    } catch {
      onTerminalResult?.({
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr: 'Could not reach code runner.',
        language: langLower,
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      {/* Single Clean Card Header (no raw ``` fence text in Live view) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-canvas)]/70 px-3 py-1.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <select
            aria-label="Code block language"
            value={block.language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            className="rounded border border-transparent bg-transparent py-0.5 font-mono text-[11px] font-medium text-[var(--text)] hover:border-[var(--border)] focus:border-[var(--accent)] focus:outline-none"
          >
            {SNIPPET_LANGUAGES.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
              >
                {opt.value}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {isRunnable ? (
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(false)}
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2 font-mono text-[10px] font-medium text-[var(--accent)] hover:bg-[var(--accent)]/25 disabled:opacity-50"
            >
              {running ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span>{isHtmlOrCss ? 'Preview' : 'Run'}</span>
            </button>
          ) : null}
          {isDebuggable && onTerminalResult ? (
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(true)}
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--accent-peach)]/40 bg-[var(--accent-peach)]/15 px-2 font-mono text-[10px] font-medium text-[var(--accent-peach)] hover:bg-[var(--accent-peach)]/25 disabled:opacity-50"
            >
              <Bug className="h-3 w-3" />
              <span>Debug</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(block.code);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              } catch {
                // ignore
              }
            }}
            title="Copy snippet"
            aria-label="Copy snippet"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--accent)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={onDeleteBlock}
            title="Remove code block"
            aria-label="Remove code block"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Editable Syntax-Highlighted Code Surface */}
      <div className="relative flex overflow-x-auto bg-[var(--bg-surface)]/40">
        {showLineNumbers ? (
          <div className="w-10 shrink-0 select-none border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)]/30 py-3 pr-2 text-right font-mono text-[12px] leading-[1.6] text-[var(--ink-muted)]">
            {lines.map((_, idx) => {
              const globalLine = block.startLine + idx;
              const hasBp = breakpoints?.has(globalLine) ?? false;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleBreakpoint?.(globalLine)}
                  title={
                    hasBp
                      ? `Remove breakpoint (line ${idx + 1})`
                      : `Add breakpoint (line ${idx + 1})`
                  }
                  className="flex w-full items-center justify-end gap-1 hover:text-[var(--ink-primary)]"
                >
                  {hasBp ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-terracotta)]" />
                  ) : null}
                  <span>{idx + 1}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="relative min-w-0 flex-1">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none m-0 overflow-hidden whitespace-pre-wrap break-words p-3 font-mono text-[13px] leading-[1.6]"
          >
            {tokens.length === 0
              ? ' '
              : tokens.map((seg, segIdx) => (
                  <span key={segIdx} className={TOKEN_COLOR_CLASS[seg.kind]}>
                    {seg.text}
                  </span>
                ))}
          </pre>

          <textarea
            ref={textareaRef}
            value={block.code}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={Math.max(3, lines.length)}
            onChange={(e) => onChangeCode(e.target.value)}
            onSelect={(e) => {
              if (!onSelectCode) return;
              const { selectionStart, selectionEnd, value } = e.currentTarget;
              onSelectCode(
                selectionEnd > selectionStart
                  ? value.slice(selectionStart, selectionEnd)
                  : ''
              );
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const next =
                  block.code.slice(0, start) + '  ' + block.code.slice(end);
                onChangeCode(next);
                requestAnimationFrame(() => {
                  el.setSelectionRange(start + 2, start + 2);
                });
              }
            }}
            className="absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent p-3 font-mono text-[13px] leading-[1.6] text-transparent caret-[var(--ink-primary)] selection:bg-[var(--accent)]/25 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

interface UnifiedNoteEditorProps {
  body: string;
  onChangeBody: (nextBody: string) => void;
  showLineNumbers?: boolean;
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (globalLine: number) => void;
  stdinText?: string;
  onTerminalResult?: (payload: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (payload: HtmlPreviewPayload) => void;
  onSelectionChange?: (selectedText: string) => void;
  placeholder?: string;
}

export function UnifiedNoteEditor({
  body,
  onChangeBody,
  showLineNumbers = true,
  breakpoints,
  onToggleBreakpoint,
  stdinText = '',
  onTerminalResult,
  onOpenHtmlPreview,
  onSelectionChange,
  placeholder,
}: UnifiedNoteEditorProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(body), [body]);
  const [insertPopup, setInsertPopup] = useState<{
    x: number;
    y: number;
    afterIndex: number;
  } | null>(null);

  useEffect(() => {
    if (!insertPopup) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setInsertPopup(null);
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [insertPopup]);

  function updateBlock(index: number, nextBlock: DocBlock) {
    const next = blocks.map((b, idx) => (idx === index ? nextBlock : b));
    onChangeBody(serializeMarkdownBlocks(next));
  }

  function removeBlock(index: number) {
    const next = blocks.filter((_, idx) => idx !== index);
    onChangeBody(serializeMarkdownBlocks(next));
  }

  function insertCodeSnippetAt(afterIndex: number, language: string) {
    const nextBlocks = [...blocks];
    nextBlocks.splice(afterIndex + 1, 0, {
      id: `code-new-${afterIndex + 1}`,
      kind: 'code',
      language,
      code: '',
      startLine: 1,
    });
    onChangeBody(serializeMarkdownBlocks(nextBlocks));
    setInsertPopup(null);
  }

  return (
    <div
      className="relative min-h-full flex-1 px-4 py-4 md:px-6"
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) {
          setInsertPopup({
            x: e.clientX,
            y: e.clientY,
            afterIndex: blocks.length - 1,
          });
        }
      }}
    >
      <div className="mx-auto max-w-3xl space-y-2">
        {blocks.map((block, index) => (
          <Fragment key={`${block.kind}-${index}`}>
            {block.kind === 'prose' ? (
              <LiveProseBlock
                value={block.content}
                placeholder={
                  index === 0
                    ? placeholder ?? 'Write notes or Markdown…'
                    : 'Continue writing…'
                }
                onChange={(nextMarkdown) =>
                  updateBlock(index, { ...block, content: nextMarkdown })
                }
                onDoubleClickInsert={(coords) =>
                  setInsertPopup({
                    x: coords.x,
                    y: coords.y,
                    afterIndex: index,
                  })
                }
                onSelectionText={onSelectionChange}
              />
            ) : (
              <EditableCodeCard
                block={block}
                showLineNumbers={showLineNumbers}
                breakpoints={breakpoints}
                onToggleBreakpoint={onToggleBreakpoint}
                stdinText={stdinText}
                onChangeCode={(nextCode) =>
                  updateBlock(index, { ...block, code: nextCode })
                }
                onChangeLanguage={(nextLang) =>
                  updateBlock(index, { ...block, language: nextLang })
                }
                onDeleteBlock={() => removeBlock(index)}
                onTerminalResult={onTerminalResult}
                onOpenHtmlPreview={onOpenHtmlPreview}
                onSelectCode={onSelectionChange}
              />
            )}
          </Fragment>
        ))}

        <button
          type="button"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setInsertPopup({
              x: rect.left,
              y: rect.top,
              afterIndex: blocks.length - 1,
            });
          }}
          className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-dashed border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
        >
          <Plus className="h-3 w-3" />
          <span>Add code snippet</span>
        </button>
      </div>

      {/* Double-click "Insert another code snippet here?" Popover */}
      {insertPopup ? (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setInsertPopup(null)}
        >
          <div
            role="dialog"
            aria-label="Insert code snippet"
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${Math.min(Math.max(12, insertPopup.x - 20), typeof window !== 'undefined' ? window.innerWidth - 290 : insertPopup.x)}px`,
              top: `${Math.min(Math.max(12, insertPopup.y + 8), typeof window !== 'undefined' ? window.innerHeight - 170 : insertPopup.y)}px`,
              boxShadow: 'var(--shadow-floating)',
            }}
            className="kt-menu-enter fixed w-72 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-canvas)] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--ink-primary)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-peach)]" />
                <span>Add another code snippet here?</span>
              </div>
              <button
                type="button"
                onClick={() => setInsertPopup(null)}
                aria-label="Close snippet prompt"
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
              {SNIPPET_LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() =>
                    insertCodeSnippetAt(insertPopup.afterIndex, lang.value)
                  }
                  className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1.5 text-center text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)]/15"
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
