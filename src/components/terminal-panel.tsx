'use client';

import { useState } from 'react';
import {
  ArrowUpRight,
  Bug,
  GitBranch,
  PanelBottom,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { apiUrl } from '@/lib/api/base-url';
import type {
  CallFrame,
  CodeDiagnostic,
  DebugTraceStep,
} from '@/lib/code/diagnostics';
import {
  loadPracticeGitState,
  runPracticeGitCommand,
  type PracticeGitState,
} from '@/lib/git/practice-git';

export interface TerminalOutputPayload {
  ok?: boolean;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  compileError?: string;
  runtime?: string;
  durationMs?: number;
  memoryKb?: number;
  error?: string;
  language?: string;
  debugMode?: boolean;
  diagnostics?: CodeDiagnostic[];
  callStack?: CallFrame[];
  incompleteHints?: string[];
  traceSteps?: DebugTraceStep[];
}

interface TerminalPanelProps {
  output: TerminalOutputPayload | null;
  running: boolean;
  stdinText: string;
  onStdinChange: (next: string) => void;
  onClear: () => void;
  mode: 'docked' | 'tab';
  onToggleMode: () => void;
  onClose?: () => void;
}

export function TerminalPanel({
  output,
  running,
  stdinText,
  onStdinChange,
  onClear,
  mode,
  onToggleMode,
  onClose,
}: TerminalPanelProps) {
  const [tabState, setTabState] = useState<{
    tab: 'output' | 'debug' | 'zsh' | 'git';
    forOutput: TerminalOutputPayload | null;
  }>({ tab: 'zsh', forOutput: null });
  const setActiveTab = (tab: 'output' | 'debug' | 'zsh' | 'git') =>
    setTabState({ tab, forOutput: output });
  const [zshCmd, setZshCmd] = useState('');
  const [zshRunning, setZshRunning] = useState(false);
  const [zshLog, setZshLog] = useState<
    Array<{ id: string; cmd: string; out: string; err?: string }>
  >([]);
  const [zshHistory, setZshHistory] = useState<string[]>([]);
  const [zshHistIdx, setZshHistIdx] = useState(-1);

  const [gitState, setGitState] = useState<PracticeGitState>(() =>
    loadPracticeGitState()
  );
  const [gitCmd, setGitCmd] = useState('');
  const [gitLog, setGitLog] = useState<Array<{ id: string; cmd: string; out: string }>>([]);
  const [gitHistory, setGitHistory] = useState<string[]>([]);
  const [gitHistIdx, setGitHistIdx] = useState(-1);

  const hasError = Boolean(
    output && (!output.ok || output.error || output.compileError)
  );
  const debugItemCount =
    (output?.incompleteHints?.length ?? 0) +
    (output?.diagnostics?.length ?? 0) +
    (output?.callStack?.length ?? 0) +
    (output?.traceSteps?.length ?? 0);
  const effectiveTab =
    output && output !== tabState.forOutput
      ? output.debugMode
        ? 'debug'
        : 'output'
      : tabState.tab;

  function runCloudShellFallback(cmd: string): string {
    const parts = cmd.trim().split(/\s+/);
    const bin = (parts[0] ?? '').toLowerCase();
    if (bin === 'pwd') return '/workspace/personal-os';
    if (bin === 'whoami') return 'tester';
    if (bin === 'date') return new Date().toString();
    if (bin === 'uname') return 'PersonalOS Cloud Sandbox (Browser)';
    if (bin === 'echo') return cmd.trim().slice(4).trim();
    if (bin === 'ls') {
      const files = gitState.workingFiles.length
        ? gitState.workingFiles
        : ['README.md', 'main.cpp'];
      if (parts.some((p) => p.includes('l'))) {
        return [
          'drwxr-xr-x  cloud  .git',
          ...files.map((f) => `-rw-r--r--  cloud  ${f}`),
        ].join('\n');
      }
      return files.join('  ');
    }
    if (bin === 'git') {
      const { nextState, output: gitOut } = runPracticeGitCommand(cmd, gitState);
      setGitState(nextState);
      return gitOut;
    }
    if (bin === 'help') {
      return 'Cloud shell commands: help, ls, ls -la, pwd, echo, date, whoami, uname, git <cmd>, clear.\nFor full local zsh access, run on localhost or the macOS .dmg app.';
    }
    return `Cloud shell: "${bin}" requires local zsh (available on localhost or macOS .dmg). Type "help" for supported cloud commands.`;
  }

  async function handleRunZsh(e: React.FormEvent) {
    e.preventDefault();
    const cmd = zshCmd.trim();
    if (!cmd || zshRunning) return;
    setZshCmd('');
    setZshHistIdx(-1);
    setZshHistory((prev) => [cmd, ...prev.slice(0, 49)]);
    if (cmd.toLowerCase() === 'clear') {
      setZshLog([]);
      return;
    }
    setZshRunning(true);
    try {
      const res = await fetch(apiUrl('/api/terminal/exec'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd }),
      });
      if (res.status === 403) {
        const cloudOut = runCloudShellFallback(cmd);
        setZshLog((prev) => [
          ...prev,
          {
            id: `${Date.now()}`,
            cmd,
            out: cloudOut,
          },
        ]);
        return;
      }
      const data = (await res.json()) as {
        stdout?: string;
        stderr?: string;
        error?: string;
      };
      setZshLog((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          cmd,
          out: data.stdout ?? '',
          err: data.stderr || data.error || undefined,
        },
      ]);
    } catch (err) {
      setZshLog((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          cmd,
          out: '',
          err: err instanceof Error ? err.message : 'zsh request failed',
        },
      ]);
    } finally {
      setZshRunning(false);
    }
  }

  function handleRunGit(e: React.FormEvent) {
    e.preventDefault();
    const cmd = gitCmd.trim();
    if (!cmd) return;
    setGitCmd('');
    setGitHistIdx(-1);
    setGitHistory((prev) => [cmd, ...prev.slice(0, 49)]);
    const { nextState, output: gitOut } = runPracticeGitCommand(cmd, gitState);
    setGitState(nextState);
    setGitLog((prev) => [...prev, { id: `${Date.now()}`, cmd, out: gitOut }]);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px]">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
            <Terminal className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
            <span>Terminal</span>
          </span>

          {running ? (
            <span className="text-[var(--accent-gold)]">Running...</span>
          ) : output ? (
            <>
              <span
                className={
                  hasError
                    ? 'text-[var(--accent-terracotta)]'
                    : 'text-[var(--accent-sage)]'
                }
              >
                {output.compileError
                  ? 'Compile Error'
                  : output.error
                    ? 'Error'
                    : `Exit ${output.exitCode ?? 0}`}
              </span>
              {output.runtime ? (
                <span className="truncate text-[var(--ink-muted)]">
                  {output.runtime}
                </span>
              ) : null}
              {output.durationMs !== undefined ? (
                <span className="shrink-0 text-[var(--ink-muted)]">
                  {output.durationMs}ms
                </span>
              ) : null}
              {output.memoryKb !== undefined ? (
                <span className="shrink-0 text-[var(--accent-peach)]">
                  {output.memoryKb >= 1024
                    ? `${(output.memoryKb / 1024).toFixed(1)} MB`
                    : `${output.memoryKb} KB`}
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-[var(--ink-muted)]">
              Ready (C, C++, Python, JS)
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="mr-1 flex items-center overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('output')}
              className={`h-6 rounded-full px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'output'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Output
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('debug')}
              className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'debug'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Bug className="h-3 w-3 stroke-[1.5]" />
              <span>Debug{debugItemCount > 0 ? ` (${debugItemCount})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('zsh')}
              className={`h-6 rounded-full px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'zsh'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              zsh
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('git')}
              className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'git'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <GitBranch className="h-3 w-3 stroke-[1.5]" />
              <span>Git</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMode}
            title={
              mode === 'docked'
                ? 'Open Terminal as Editor Tab'
                : 'Dock Terminal below editor'
            }
            className="inline-flex h-6 items-center gap-1 border border-transparent px-2 text-[10px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            {mode === 'docked' ? (
              <>
                <ArrowUpRight className="h-3 w-3 stroke-[1.5]" />
                <span>Open as Tab</span>
              </>
            ) : (
              <>
                <PanelBottom className="h-3 w-3 stroke-[1.5]" />
                <span>Dock Below</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClear}
            title="Clear terminal output"
            aria-label="Clear terminal output"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <Trash2 className="h-3 w-3 stroke-[1.5]" />
          </button>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              title="Hide Terminal"
              aria-label="Hide Terminal"
              className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Stdin bar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-xs">
        <span className="shrink-0 text-[10px] uppercase text-[var(--ink-muted)]">
          stdin &gt;
        </span>
        <input
          type="text"
          value={stdinText}
          onChange={(e) => onStdinChange(e.target.value)}
          placeholder="Optional input for cin / scanf / input()..."
          aria-label="Terminal standard input"
          className="w-full bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
      </div>

      {/* Output / Debug / zsh / Git stream */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        {effectiveTab === 'zsh' ? (
          <div className="flex h-full min-h-0 flex-col justify-between gap-2">
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {zshLog.length === 0 ? (
                <p className="text-[var(--ink-muted)]">
                  Local zsh shell ready (Up/Down for command history). Try <code className="text-[var(--ink-primary)]">ls -la</code> or <code className="text-[var(--ink-primary)]">g++ --version</code>.
                </p>
              ) : (
                zshLog.map((entry) => (
                  <div key={entry.id} className="space-y-0.5 border-b border-[var(--border-hairline)]/60 pb-2">
                    <p className="text-[var(--accent-sage)]">$ {entry.cmd}</p>
                    {entry.out ? (
                      <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">{entry.out}</pre>
                    ) : null}
                    {entry.err ? (
                      <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">{entry.err}</pre>
                    ) : null}
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleRunZsh(e)}
              className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1"
            >
              <span className="text-[11px] text-[var(--accent-sage)]">zsh $</span>
              <input
                type="text"
                value={zshCmd}
                onChange={(e) => setZshCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && zshHistory.length > 0) {
                    e.preventDefault();
                    const nextIdx = Math.min(zshHistIdx + 1, zshHistory.length - 1);
                    setZshHistIdx(nextIdx);
                    setZshCmd(zshHistory[nextIdx]);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const nextIdx = zshHistIdx - 1;
                    setZshHistIdx(nextIdx);
                    setZshCmd(nextIdx >= 0 ? zshHistory[nextIdx] : '');
                  }
                }}
                placeholder={zshRunning ? 'Running...' : 'Enter zsh command...'}
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
              />
            </form>
          </div>
        ) : effectiveTab === 'git' ? (
          <div className="flex h-full min-h-0 flex-col justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-hairline)] pb-2 text-[10px]">
              <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--accent-peach)]">
                Practice Git Sandbox
              </span>
              <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--ink-primary)]">
                HEAD: {gitState.initialized ? gitState.head : 'uninitialized'}
              </span>
              <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--ink-muted)]">
                Commits: {gitState.commits.length}
              </span>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {gitLog.length === 0 ? (
                <p className="text-[var(--ink-muted)]">
                  Practice Git safely in-memory. Start with <code className="text-[var(--ink-primary)]">git init</code>, <code className="text-[var(--ink-primary)]">git status</code>, or <code className="text-[var(--ink-primary)]">git help</code>.
                </p>
              ) : (
                gitLog.map((entry) => (
                  <div key={entry.id} className="space-y-0.5 border-b border-[var(--border-hairline)]/60 pb-2">
                    <p className="text-[var(--accent-peach)]">&gt; {entry.cmd}</p>
                    {entry.out ? (
                      <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">{entry.out}</pre>
                    ) : null}
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={handleRunGit}
              className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1"
            >
              <span className="text-[11px] text-[var(--accent-peach)]">git &gt;</span>
              <input
                type="text"
                value={gitCmd}
                onChange={(e) => setGitCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && gitHistory.length > 0) {
                    e.preventDefault();
                    const nextIdx = Math.min(gitHistIdx + 1, gitHistory.length - 1);
                    setGitHistIdx(nextIdx);
                    setGitCmd(gitHistory[nextIdx]);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const nextIdx = gitHistIdx - 1;
                    setGitHistIdx(nextIdx);
                    setGitCmd(nextIdx >= 0 ? gitHistory[nextIdx] : '');
                  }
                }}
                placeholder='e.g. git init, git add ., git commit -m "init"'
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
              />
            </form>
          </div>
        ) : effectiveTab === 'debug' ? (
          <div className="space-y-3">
            {!output ? (
              <p className="text-[var(--ink-muted)]">
                Click Debug (or Run) on a code block to inspect incomplete-resource hints, compiler diagnostics, call stack frames, and variable trace.
              </p>
            ) : debugItemCount === 0 ? (
              <p className="text-[var(--ink-muted)]">
                No diagnostics, stack frames, or trace steps recorded for this run.
              </p>
            ) : null}

            {output?.incompleteHints && output.incompleteHints.length > 0 ? (
              <div className="border border-[var(--accent-gold)]/70 bg-[var(--bg-surface)] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
                  Incomplete / Uncompiled Checks
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[var(--ink-primary)]">
                  {output.incompleteHints.map((hint, idx) => (
                    <li key={idx}>• {hint}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {output?.diagnostics && output.diagnostics.length > 0 ? (
              <div className="border border-[var(--accent-terracotta)]/70 bg-[var(--bg-surface)] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-terracotta)]">
                  Diagnostics ({output.diagnostics.length})
                </p>
                <div className="mt-1.5 space-y-1.5">
                  {output.diagnostics.map((d, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 border-t border-[var(--border-hairline)] pt-1.5 first:border-t-0 first:pt-0 text-[11px]"
                    >
                      <span className="shrink-0 text-[var(--accent-gold)]">
                        {d.line ? `L${d.line}${d.column ? `:${d.column}` : ''}` : d.severity}
                      </span>
                      <span className="text-[var(--ink-primary)]">{d.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {output?.callStack && output.callStack.length > 0 ? (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Call Stack ({output.callStack.length} frames)
                </p>
                <div className="mt-1.5 space-y-1.5">
                  {output.callStack.map((frame, idx) => (
                    <div
                      key={`${idx}-${frame.index}-${frame.file}-${frame.line ?? 0}`}
                      className="border-t border-[var(--border-hairline)] pt-1.5 first:border-t-0 first:pt-0 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--accent-peach)]">
                          #{frame.index} {frame.fn}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {frame.file}
                          {frame.line ? `:${frame.line}` : ''}
                          {frame.column ? `:${frame.column}` : ''}
                        </span>
                      </div>
                      {frame.snippet ? (
                        <p className="mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">
                          {frame.snippet}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {output?.traceSteps && output.traceSteps.length > 0 ? (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-sage)]">
                  Execution Trace ({output.traceSteps.length} steps)
                </p>
                <div className="mt-1.5 max-h-48 space-y-1 overflow-y-auto">
                  {output.traceSteps.map((step) => (
                    <div
                      key={step.step}
                      className="flex items-baseline gap-2 border-t border-[var(--border-hairline)] pt-1 first:border-t-0 first:pt-0 text-[11px]"
                    >
                      <span className="w-10 shrink-0 text-[var(--ink-muted)]">
                        #{step.step}
                      </span>
                      <span className="w-12 shrink-0 text-[var(--accent-gold)]">
                        L{step.line}
                      </span>
                      <span className="w-24 shrink-0 truncate text-[var(--accent-peach)]">
                        {step.fn}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[var(--ink-primary)]">
                        {step.locals || '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            {!output && !running ? (
              <p className="text-[var(--ink-muted)]">
                Click Run or Debug on any C, C++, Python, or JS snippet to inspect compiler, output, and call stack here.
              </p>
            ) : null}
            {output?.error ? (
              <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {output.error}
              </pre>
            ) : null}
            {output?.compileError ? (
              <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {output.compileError}
              </pre>
            ) : null}
            {output?.stdout ? (
              <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                {output.stdout}
              </pre>
            ) : null}
            {output?.stderr ? (
              <pre className="mt-1 whitespace-pre-wrap text-[var(--accent-terracotta)]">
                {output.stderr}
              </pre>
            ) : null}
            {output &&
            !output.error &&
            !output.compileError &&
            !output.stdout &&
            !output.stderr ? (
              <span className="text-[var(--ink-muted)]">(process exited with no output)</span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
