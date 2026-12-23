'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bug, Check, Copy, Play, RefreshCw } from 'lucide-react';
import type { TerminalOutputPayload } from '@/components/terminal-panel';
import { apiUrl } from '@/lib/api/base-url';
import { safeRandomUUID } from '@/lib/db/indexeddb';
import { tokenizeCodeVerbatim, type TokenKind } from '@/lib/code/highlight';

type BodySegment =
  | { kind: 'text'; value: string }
  | { kind: 'code'; language: string; code: string; startLine: number };

export interface HtmlPreviewPayload {
  title: string;
  srcDoc: string;
  kind: 'html' | 'css';
}

const TOKEN_COLOR_CLASS: Record<TokenKind, string> = {
  plain: 'text-[var(--ink-primary)]',
  keyword: 'text-[var(--syn-keyword)]',
  type: 'text-[var(--syn-type)]',
  string: 'text-[var(--syn-string)]',
  number: 'text-[var(--syn-number)]',
  comment: 'text-[var(--syn-comment)] italic',
  func: 'text-[var(--syn-func)]',
};

/**
 * Detects whether a note body is wrapped in a single outer markdown code fence
 * (e.g. ```cpp ... ```) with no surrounding prose, so the editor can hide
 * the wrapper visually while keeping markdown storage intact.
 */
export function unwrapSingleFence(raw: string): {
  isSingleFence: boolean;
  lang: string;
  innerCode: string;
} {
  if (!raw) return { isSingleFence: false, lang: '', innerCode: raw };
  const match = raw.match(/^\s*```([^\n]*)\r?\n([\s\S]*?)^```[ \t]*\s*$/m);
  if (!match || (match.index ?? 0) !== 0) {
    return { isSingleFence: false, lang: '', innerCode: raw };
  }
  const matchedLen = match[0].length;
  if (matchedLen < raw.trimEnd().length) {
    return { isSingleFence: false, lang: '', innerCode: raw };
  }
  const innerCode = match[2].replace(/\r?\n$/, '');
  if (/(?:^|\n)```/.test(innerCode)) {
    return { isSingleFence: false, lang: '', innerCode: raw };
  }
  return {
    isSingleFence: true,
    lang: (match[1] ?? '').trim(),
    innerCode,
  };
}

/**
 * Infers a runnable/previewable language from title extension or raw syntax
 * so pasted code without ``` fences still compiles, debugs, and previews cleanly.
 */
export function detectRawCodeLanguage(
  raw: string,
  title?: string
): string | null {
  const lowerTitle = (title ?? '').trim().toLowerCase();
  if (/\.(cpp|cc|cxx|hpp)$/.test(lowerTitle)) return 'cpp';
  if (/\.(c|h)$/.test(lowerTitle)) return 'c';
  if (/\.py$/.test(lowerTitle)) return 'python';
  if (/\.(html|htm)$/.test(lowerTitle)) return 'html';
  if (/\.css$/.test(lowerTitle)) return 'css';
  if (/\.(js|mjs|cjs|ts|tsx|jsx)$/.test(lowerTitle)) return 'js';

  const trimmed = raw.trim();
  if (trimmed.length < 12) return null;
  if (/#include\s*<(iostream|vector|string|algorithm|bits\/stdc\+\+\.h)>/.test(trimmed) || /\bstd::/.test(trimmed)) {
    return 'cpp';
  }
  if (/#include\s*</.test(trimmed) && /\bmain\s*\(/.test(trimmed)) {
    return 'c';
  }
  if (/^\s*(?:def\s+\w+\(|from\s+\S+\s+import\s+|import\s+\w+|print\s*\()/m.test(trimmed)) {
    return 'python';
  }
  if (/<!DOCTYPE\s+html|<html[\s>]|<div[\s>]|<body[\s>]/i.test(trimmed)) {
    return 'html';
  }
  if (/^[.#a-zA-Z][\w-]*\s*\{[^}]*:[^}]*\}/m.test(trimmed) && !/\bint\s+main\s*\(/.test(trimmed)) {
    return 'css';
  }
  if (/^\s*(?:function\s+\w+\(|const\s+\w+\s*=|let\s+\w+\s*=|console\.log\()/m.test(trimmed)) {
    return 'js';
  }
  return null;
}

/**
 * Splits note markdown body into prose segments and verbatim fenced code blocks
 * without trimming, collapsing, or reformatting whitespace inside code fences.
 */
export function parseBodySegments(
  raw: string,
  title?: string,
  fallbackLanguage?: string
): BodySegment[] {
  if (!raw) return [];

  const segments: BodySegment[] = [];
  const fenceRegex = /^```([^\n]*)\r?\n([\s\S]*?)^```[ \t]*(?:\r?\n|$)/gm;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: 'text',
        value: raw.slice(lastIndex, match.index),
      });
    }

    const language = (match[1] ?? '').trim();
    const code = match[2].replace(/\r?\n$/, '');
    const startLine = raw.slice(0, match.index).split('\n').length + 1;
    segments.push({ kind: 'code', language, code, startLine });

    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    segments.push({ kind: 'text', value: raw.slice(lastIndex) });
  }

  const hasFence = segments.some((s) => s.kind === 'code');
  if (!hasFence && raw.trim().length > 0) {
    const inferred = detectRawCodeLanguage(raw, title) ?? fallbackLanguage ?? null;
    if (inferred) {
      return [
        {
          kind: 'code',
          language: inferred,
          code: raw.replace(/\r?\n$/, ''),
          startLine: 1,
        },
      ];
    }
  }

  return segments;
}

function buildSandboxedWebDoc(
  kind: 'html' | 'css' | 'js',
  code: string,
  runId: string
): string {
  const bridgeScript = `<script>
(function(){
  const runId = ${JSON.stringify(runId)};
  const send = (type, text) => parent.postMessage({ source: 'pos-sandbox', runId, type, text }, '*');
  const fmt = (args) => args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ');
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { send('log', fmt(a)); origLog.apply(console, a); };
  console.error = (...a) => { send('err', fmt(a)); origErr.apply(console, a); };
  window.onerror = (msg, _s, line) => { send('err', msg + (line ? ' (line ' + line + ')' : '')); };
})();
</script>`;

  if (kind === 'html') {
    return `${bridgeScript}\n${code}`;
  }

  if (kind === 'css') {
    return `<!doctype html><html><head><style>body{font-family:system-ui,sans-serif;padding:16px;margin:0;color:#1b1815;background:#f6f2e9;}\n${code}</style></head><body><div class="card container box"><h1>Heading Preview</h1><p>Paragraph preview with <a href="#preview">a link</a> and <button type="button">Button</button>.</p></div></body></html>`;
  }

  return `<!doctype html><html><head>${bridgeScript}</head><body><script>\ntry {\n${code}\n} catch (e) { console.error(e && e.message ? e.message : String(e)); }\n</script></body></html>`;
}

function VerbatimCodeBlock({
  language,
  code,
  startLine = 1,
  stdinText,
  breakpoints = [],
  onTerminalStart,
  onTerminalResult,
  onOpenHtmlPreview,
}: {
  language: string;
  code: string;
  startLine?: number;
  stdinText: string;
  breakpoints?: number[];
  onTerminalStart?: () => void;
  onTerminalResult?: (res: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (preview: HtmlPreviewPayload) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const [inlinePreviewDoc, setInlinePreviewDoc] = useState<string | null>(null);
  const [sandboxRunId, setSandboxRunId] = useState<string | null>(null);

  const tokens = useMemo(
    () => tokenizeCodeVerbatim(code, language),
    [code, language]
  );

  const langLower = language.trim().toLowerCase();
  const isHtmlOrCss = langLower === 'html' || langLower === 'css';
  const isJs = langLower === 'js' || langLower === 'javascript';

  useEffect(() => {
    if (!sandboxRunId || !onTerminalResult) return;
    let logs = '';
    let errs = '';

    function onMessage(e: MessageEvent) {
      const payload = e.data as {
        source?: string;
        runId?: string;
        type?: 'log' | 'err';
        text?: string;
      };
      if (payload?.source !== 'pos-sandbox' || payload.runId !== sandboxRunId) {
        return;
      }
      if (payload.type === 'err') {
        errs = errs ? `${errs}\n${payload.text}` : (payload.text ?? '');
      } else {
        logs = logs ? `${logs}\n${payload.text}` : (payload.text ?? '');
      }
      onTerminalResult?.({
        ok: !errs,
        exitCode: errs ? 1 : 0,
        stdout: logs,
        stderr: errs,
        runtime: 'Browser JS Sandbox',
        durationMs: 1,
      });
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [sandboxRunId, onTerminalResult]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleRun(debug = false) {
    if (isHtmlOrCss) {
      const id = safeRandomUUID();
      const kind = langLower === 'html' ? 'html' : 'css';
      const srcDoc = buildSandboxedWebDoc(kind, code, id);
      if (onOpenHtmlPreview) {
        onOpenHtmlPreview({
          title: `${kind.toUpperCase()} Preview`,
          srcDoc,
          kind,
        });
      } else {
        setInlinePreviewDoc(srcDoc);
      }
      return;
    }

    if (isJs) {
      const id = safeRandomUUID();
      setSandboxRunId(id);
      const srcDoc = buildSandboxedWebDoc('js', code, id);
      setInlinePreviewDoc(srcDoc);
      onTerminalResult?.({
        ok: true,
        exitCode: 0,
        stdout: '',
        stderr: '',
        runtime: 'Browser JS Sandbox',
        durationMs: 1,
      });
      return;
    }

    setRunning(true);
    onTerminalStart?.();
    try {
      const res = await fetch(apiUrl('/api/code/run'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          code,
          stdin: stdinText,
          debug,
          breakpoints,
        }),
      });
      const data = (await res.json()) as TerminalOutputPayload;
      const lineOffset = startLine - 1;
      const mappedTrace = Array.isArray(data.traceSteps)
        ? data.traceSteps.map((s) => ({
            ...s,
            line: s.line + lineOffset,
          }))
        : data.traceSteps;
      const mappedStack = Array.isArray(data.callStack)
        ? data.callStack.map((f) => ({
            ...f,
            line: typeof f.line === 'number' ? f.line + lineOffset : f.line,
          }))
        : data.callStack;
      onTerminalResult?.({
        ...data,
        traceSteps: mappedTrace,
        callStack: mappedStack,
        language,
        debugMode: debug,
      });
    } catch (err) {
      onTerminalResult?.({
        ok: false,
        error: err instanceof Error ? err.message : 'Execution request failed.',
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="my-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
            {language || 'code'}
          </span>
          {breakpoints.length > 0 ? (
            <span className="rounded-md bg-[var(--accent-terracotta)]/15 px-2 py-0.5 font-mono text-[10px] text-[var(--accent-terracotta)]">
              BP: {breakpoints.join(', ')}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleRun(false)}
            disabled={running}
            style={{
              boxShadow:
                '0 0 14px color-mix(in srgb, var(--accent-peach) 55%, transparent)',
            }}
            className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--accent-peach)] bg-[var(--accent-peach)] px-2.5 font-mono text-[11px] font-medium text-[#1B1815] transition-all hover:brightness-110 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-peach)]"
          >
            {running ? (
              <RefreshCw className="h-3 w-3 animate-spin stroke-[1.5]" />
            ) : (
              <Play className="h-3 w-3 stroke-[1.5]" />
            )}
            <span>
              {running
                ? 'Running'
                : isHtmlOrCss
                  ? 'Preview'
                  : 'Run'}
            </span>
          </button>

          {!isHtmlOrCss ? (
            <button
              type="button"
              onClick={() => void handleRun(true)}
              disabled={running}
              title="Run with Call Stack, Sanitizers & Variable Trace"
              className="inline-flex h-6 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Bug className="h-3 w-3 stroke-[1.5]" />
              <span>Debug</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex h-6 items-center gap-1 border px-2 font-mono text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
              copied
                ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                : 'border-transparent text-[var(--ink-primary)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 stroke-[1.5]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 stroke-[1.5]" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed whitespace-pre [tab-size:4]">
        <code>
          {tokens.map((tok, i) => (
            <span key={i} className={TOKEN_COLOR_CLASS[tok.kind]}>
              {tok.text}
            </span>
          ))}
        </code>
      </pre>

      {inlinePreviewDoc && isJs ? (
        <iframe
          key={sandboxRunId ?? 'js-sandbox'}
          sandbox="allow-scripts"
          srcDoc={inlinePreviewDoc}
          title="JS Sandbox"
          className="hidden"
        />
      ) : inlinePreviewDoc ? (
        <iframe
          sandbox="allow-scripts"
          srcDoc={inlinePreviewDoc}
          title="HTML Preview"
          className="h-48 w-full border-t border-[var(--border-hairline)] bg-[#F6F2E9]"
        />
      ) : null}
    </div>
  );
}

export function NoteBodyPreview({
  body,
  title,
  fallbackLanguage,
  stdinText = '',
  breakpoints = [],
  onTerminalStart,
  onTerminalResult,
  onOpenHtmlPreview,
}: {
  body: string;
  title?: string;
  fallbackLanguage?: string;
  stdinText?: string;
  breakpoints?: number[];
  onTerminalStart?: () => void;
  onTerminalResult?: (res: TerminalOutputPayload) => void;
  onOpenHtmlPreview?: (preview: HtmlPreviewPayload) => void;
}) {
  const segments = parseBodySegments(body, title, fallbackLanguage);

  if (segments.length === 0) {
    return (
      <p className="font-mono text-xs text-[var(--ink-muted)]">
        Empty note body. Switch to Edit or Split to write prose or insert a code block.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {segments.map((segment, index) =>
        segment.kind === 'code' ? (
          <VerbatimCodeBlock
            key={`code-${index}`}
            language={segment.language}
            code={segment.code}
            startLine={segment.startLine}
            stdinText={stdinText}
            breakpoints={breakpoints
              .map((bp) => bp - segment.startLine + 1)
              .filter(
                (rel) => rel >= 1 && rel <= segment.code.split('\n').length
              )}
            onTerminalStart={onTerminalStart}
            onTerminalResult={onTerminalResult}
            onOpenHtmlPreview={onOpenHtmlPreview}
          />
        ) : (
          <div
            key={`text-${index}`}
            className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-[var(--ink-primary)]"
          >
            {segment.value}
          </div>
        )
      )}
    </div>
  );
}
