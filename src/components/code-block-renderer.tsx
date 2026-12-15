'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Play, RefreshCw, Terminal, X } from 'lucide-react';

type BodySegment =
  | { kind: 'text'; value: string }
  | { kind: 'code'; language: string; code: string };

interface RunCodeResponse {
  ok?: boolean;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  compileError?: string;
  runtime?: string;
  durationMs?: number;
  timedOut?: boolean;
  error?: string;
  htmlPreview?: string;
}

/**
 * Splits note markdown body into prose segments and verbatim fenced code blocks
 * without trimming, collapsing, or reformatting whitespace inside code fences.
 */
export function parseBodySegments(raw: string): BodySegment[] {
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
    segments.push({ kind: 'code', language, code });

    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    segments.push({ kind: 'text', value: raw.slice(lastIndex) });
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
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);
  const [stdinOpen, setStdinOpen] = useState(false);
  const [stdinText, setStdinText] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunCodeResponse | null>(null);
  const [sandboxRunId, setSandboxRunId] = useState<string | null>(null);

  const langLower = language.trim().toLowerCase();
  const isWebLang =
    langLower === 'html' ||
    langLower === 'css' ||
    langLower === 'js' ||
    langLower === 'javascript';

  useEffect(() => {
    if (!sandboxRunId) return;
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
      setResult((prev) => {
        if (!prev) return prev;
        if (payload.type === 'err') {
          return {
            ...prev,
            ok: false,
            stderr: prev.stderr ? `${prev.stderr}\n${payload.text}` : payload.text,
          };
        }
        return {
          ...prev,
          stdout: prev.stdout ? `${prev.stdout}\n${payload.text}` : payload.text,
        };
      });
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [sandboxRunId]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleRun() {
    if (isWebLang) {
      const id = crypto.randomUUID();
      setSandboxRunId(id);
      const kind =
        langLower === 'html' ? 'html' : langLower === 'css' ? 'css' : 'js';
      const srcDoc = buildSandboxedWebDoc(kind, code, id);
      setResult({
        ok: true,
        exitCode: 0,
        stdout: '',
        stderr: '',
        runtime:
          kind === 'html'
            ? 'HTML5 Sandbox'
            : kind === 'css'
              ? 'CSS Preview'
              : 'Browser JS',
        durationMs: 1,
        htmlPreview: srcDoc,
      });
      return;
    }

    setSandboxRunId(null);
    setRunning(true);
    try {
      const res = await fetch('/api/code/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          code,
          stdin: stdinText,
        }),
      });
      const data = (await res.json()) as RunCodeResponse;
      setResult(data);
    } catch (err) {
      setResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Execution request failed.',
      });
    } finally {
      setRunning(false);
    }
  }

  const hasError = Boolean(
    result && (!result.ok || result.error || result.compileError)
  );

  return (
    <div className="my-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          {language || 'code'}
        </span>

        <div className="flex items-center gap-1.5">
          {!isWebLang ? (
            <button
              type="button"
              onClick={() => setStdinOpen((prev) => !prev)}
              aria-pressed={stdinOpen}
              title="Toggle standard input (stdin)"
              className={`inline-flex h-6 items-center gap-1 border px-2 font-mono text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                stdinOpen
                  ? 'border-[var(--accent-peach)] text-[var(--accent-peach)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Terminal className="h-3 w-3 stroke-[1.5]" />
              <span>stdin</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void handleRun()}
            disabled={running}
            className="inline-flex h-6 items-center gap-1 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-2 font-mono text-[11px] text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            {running ? (
              <RefreshCw className="h-3 w-3 animate-spin stroke-[1.5]" />
            ) : (
              <Play className="h-3 w-3 stroke-[1.5]" />
            )}
            <span>{running ? 'Running' : 'Run'}</span>
          </button>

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

      {stdinOpen && !isWebLang ? (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
          <textarea
            rows={2}
            value={stdinText}
            onChange={(e) => setStdinText(e.target.value)}
            placeholder="Optional stdin input..."
            aria-label="Program standard input"
            className="w-full resize-y bg-transparent font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
        </div>
      ) : null}

      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[var(--ink-primary)] whitespace-pre [tab-size:4]">
        <code>{code}</code>
      </pre>

      {result ? (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-1 font-mono text-[10px]">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={
                  hasError
                    ? 'text-[var(--accent-terracotta)]'
                    : 'text-[var(--accent-sage)]'
                }
              >
                {result.compileError
                  ? 'Compile Error'
                  : result.error
                    ? 'Error'
                    : `Exit ${result.exitCode ?? 0}`}
              </span>
              {result.runtime ? (
                <span className="truncate text-[var(--ink-muted)]">
                  {result.runtime}
                </span>
              ) : null}
              {result.durationMs !== undefined ? (
                <span className="shrink-0 text-[var(--ink-muted)]">
                  {result.durationMs}ms
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setSandboxRunId(null);
              }}
              aria-label="Clear output"
              className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3 w-3 stroke-[1.5]" />
            </button>
          </div>

          {result.htmlPreview ? (
            <iframe
              key={sandboxRunId ?? 'web-preview'}
              sandbox="allow-scripts"
              srcDoc={result.htmlPreview}
              title="Code live preview"
              className={`w-full border-0 bg-[#F6F2E9] ${
                langLower === 'js' || langLower === 'javascript'
                  ? 'hidden'
                  : 'h-48'
              }`}
            />
          ) : null}

          <div className="max-h-56 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
            {result.error ? (
              <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {result.error}
              </pre>
            ) : null}
            {result.compileError ? (
              <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {result.compileError}
              </pre>
            ) : null}
            {result.stdout ? (
              <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                {result.stdout}
              </pre>
            ) : null}
            {result.stderr ? (
              <pre className="mt-1 whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {result.stderr}
              </pre>
            ) : null}
            {!result.error &&
            !result.compileError &&
            !result.stdout &&
            !result.stderr &&
            (!result.htmlPreview ||
              langLower === 'js' ||
              langLower === 'javascript') ? (
              <span className="text-[var(--ink-muted)]">(no output)</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function NoteBodyPreview({ body }: { body: string }) {
  const segments = parseBodySegments(body);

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
