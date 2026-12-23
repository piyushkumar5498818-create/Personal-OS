'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bug,
  FileCode2,
  GitBranch,
  PanelBottom,
  RefreshCw,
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

interface VsCodeGitStatus {
  initialized: boolean;
  repoName: string;
  repoRoot: string;
  currentBranch: string;
  branches: string[];
  statusLines: string[];
  files: string[];
  error?: string;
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
    tab: 'terminal' | 'debug' | 'git';
    forOutput: TerminalOutputPayload | null;
  }>({ tab: 'terminal', forOutput: null });

  const setActiveTab = (tab: 'terminal' | 'debug' | 'git') =>
    setTabState({ tab, forOutput: output });

  const [zshCmd, setZshCmd] = useState('');
  const [zshRunning, setZshRunning] = useState(false);
  const [cwd, setCwd] = useState('~/Task_manager');
  const [homeDir, setHomeDir] = useState('');
  const [termUser, setTermUser] = useState('knowted');
  const [zshLog, setZshLog] = useState<
    Array<{ id: string; prompt: string; cmd: string; out: string; err?: string }>
  >([]);
  const [zshHistory, setZshHistory] = useState<string[]>([]);
  const [zshHistIdx, setZshHistIdx] = useState(-1);
  const promptInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl('/api/terminal/exec'))
      .then((r) => r.json())
      .then((data: { cwd?: string; home?: string; user?: string }) => {
        if (cancelled) return;
        if (data.cwd) setCwd(data.cwd);
        if (data.home) setHomeDir(data.home);
        if (data.user) setTermUser(data.user);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const shortCwd =
    homeDir && cwd.startsWith(homeDir)
      ? `~${cwd.slice(homeDir.length)}` || '~'
      : cwd;
  const promptPrefix = `${termUser}@knowted ${shortCwd} %`;

  const [gitState, setGitState] = useState<PracticeGitState>(() =>
    loadPracticeGitState()
  );
  const [gitStatus, setGitStatus] = useState<VsCodeGitStatus | null>(null);
  const [gitLoading, setGitLoading] = useState(false);

  // 1-to-1 GDB Debugger state
  const [gdbPrevOutput, setGdbPrevOutput] = useState(output);
  const [gdbStepIdx, setGdbStepIdx] = useState(0);
  const [gdbExited, setGdbExited] = useState(false);
  const [gdbCmd, setGdbCmd] = useState('');
  const [gdbLog, setGdbLog] = useState<
    Array<{ id: string; cmd: string; out: string }>
  >([]);
  const gdbInputRef = useRef<HTMLInputElement | null>(null);

  if (output !== gdbPrevOutput) {
    setGdbPrevOutput(output);
    const steps = output?.traceSteps ?? [];
    const firstBpIdx = steps.findIndex((s) => s.fn.includes('[BP]'));
    setGdbStepIdx(firstBpIdx >= 0 ? firstBpIdx : 0);
    setGdbExited(false);
    setGdbLog([]);
  }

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
        : 'terminal'
      : tabState.tab;

  async function refreshGitStatus() {
    setGitLoading(true);
    try {
      const res = await fetch(apiUrl('/api/git/inspect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoPath: '' }),
      });
      const data = (await res.json()) as {
        repoName?: string;
        repoRoot?: string;
        currentBranch?: string;
        branches?: string[];
        statusLines?: string[];
        files?: string[];
        error?: string;
      };
      if (!res.ok || data.error) {
        setGitStatus({
          initialized: false,
          repoName: 'workspace',
          repoRoot: '',
          currentBranch: '',
          branches: [],
          statusLines: [],
          files: [],
          error: data.error ?? 'Not initialized or running in cloud browser.',
        });
        return;
      }
      setGitStatus({
        initialized: true,
        repoName: data.repoName ?? 'repository',
        repoRoot: data.repoRoot ?? '',
        currentBranch: data.currentBranch ?? 'HEAD',
        branches: data.branches ?? [],
        statusLines: data.statusLines ?? [],
        files: data.files ?? [],
      });
    } catch (err) {
      setGitStatus({
        initialized: false,
        repoName: 'workspace',
        repoRoot: '',
        currentBranch: '',
        branches: [],
        statusLines: [],
        files: [],
        error: err instanceof Error ? err.message : 'Unable to check Git status.',
      });
    } finally {
      setGitLoading(false);
    }
  }

  useEffect(() => {
    if (effectiveTab === 'git' && !gitStatus && !gitLoading) {
      void refreshGitStatus();
    }
  }, [effectiveTab, gitStatus, gitLoading]);

  function runCloudShellFallback(cmd: string): string {
    const parts = cmd.trim().split(/\s+/);
    const bin = (parts[0] ?? '').toLowerCase();
    if (bin === 'pwd') return cwd;
    if (bin === 'cd') {
      const target = parts[1] ?? '~';
      if (target === '~' || target === '$HOME') {
        setCwd(homeDir || '/Users/knowted');
        return '';
      }
      if (target === '..') {
        const segs = cwd.split('/').filter(Boolean);
        segs.pop();
        setCwd('/' + segs.join('/'));
        return '';
      }
      if (target.startsWith('/')) {
        setCwd(target);
        return '';
      }
      setCwd(`${cwd.replace(/\/$/, '')}/${target}`);
      return '';
    }
    if (bin === 'whoami') return termUser || 'knowted';
    if (bin === 'date') return new Date().toString();
    if (bin === 'uname') return 'Darwin Knowted-Cloud (Browser Sandbox)';
    if (bin === 'echo') return cmd.trim().slice(4).trim();
    if (bin === 'ls') {
      const files = gitState.workingFiles.length
        ? gitState.workingFiles
        : ['README.md', 'main.cpp'];
      if (parts.some((p) => p.includes('l'))) {
        return [
          'drwxr-xr-x  knowted  .git',
          ...files.map((f) => `-rw-r--r--  knowted  ${f}`),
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
      return 'Shell commands: help, cd <dir>, cd .., ls, ls -la, pwd, echo, date, whoami, uname, git <cmd>, stdin <val>, clear.\nFull local zsh runs automatically on localhost.';
    }
    return `zsh: "${bin}" requires localhost. Type "help" for built-in cloud commands.`;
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
      onClear();
      return;
    }
    if (/^(stdin|input)\s+/i.test(cmd)) {
      const nextStdin = cmd.replace(/^(stdin|input)\s+/i, '');
      onStdinChange(nextStdin);
      setZshLog((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          prompt: promptPrefix,
          cmd,
          out: `Program stdin queued: "${nextStdin}" (click Run to execute with this input)`,
        },
      ]);
      return;
    }
    const activePrompt = promptPrefix;
    setZshRunning(true);
    try {
      const res = await fetch(apiUrl('/api/terminal/exec'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd, cwd }),
      });
      if (res.status === 403) {
        const cloudOut = runCloudShellFallback(cmd);
        setZshLog((prev) => [
          ...prev,
          { id: `${Date.now()}`, prompt: activePrompt, cmd, out: cloudOut },
        ]);
        return;
      }
      const data = (await res.json()) as {
        stdout?: string;
        stderr?: string;
        error?: string;
        cwd?: string;
      };
      if (data.cwd) setCwd(data.cwd);
      setZshLog((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          prompt: activePrompt,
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
          prompt: activePrompt,
          cmd,
          out: '',
          err: err instanceof Error ? err.message : 'shell request failed',
        },
      ]);
    } finally {
      setZshRunning(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)] font-mono text-xs">
      {/* Terminal Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--ink-primary)]">
            <Terminal className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
            <span>Terminal</span>
          </span>

          {running ? (
            <span className="text-[11px] text-[var(--accent-gold)]">
              Running...
            </span>
          ) : output ? (
            <>
              <span
                className={`text-[11px] ${
                  hasError
                    ? 'text-[var(--accent-terracotta)]'
                    : 'text-[var(--accent-sage)]'
                }`}
              >
                {hasError ? 'Error' : `Exit ${output.exitCode ?? 0}`}
              </span>
              {output.runtime ? (
                <span className="hidden text-[11px] text-[var(--ink-muted)] sm:inline">
                  {output.runtime}
                </span>
              ) : null}
              {typeof output.durationMs === 'number' ? (
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {output.durationMs}ms
                </span>
              ) : null}
            </>
          ) : (
            <span className="hidden text-[11px] text-[var(--ink-muted)] sm:inline">
              zsh · C · C++ · Python · JS
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="mr-1 flex items-center overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('terminal')}
              className={`h-6 rounded-md px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'terminal'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Terminal
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('debug')}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2.5 text-[10px] transition-colors ${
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
              onClick={() => setActiveTab('git')}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2.5 text-[10px] transition-colors ${
                effectiveTab === 'git'
                  ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <GitBranch className="h-3 w-3 stroke-[1.5]" />
              <span>Git Status</span>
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
            onClick={() => {
              onClear();
              setZshLog([]);
            }}
            title="Clear terminal"
            aria-label="Clear terminal"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <Trash2 className="h-3 w-3 stroke-[1.5]" />
          </button>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              title="Close terminal"
              aria-label="Close terminal"
              className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Unified Mac/Linux Terminal Body / Debug / VS Code Git Status */}
      <div className="min-h-0 flex-1 overflow-y-auto leading-relaxed">
        {effectiveTab === 'terminal' ? (
          <div
            onClick={() => promptInputRef.current?.focus()}
            className="flex h-full min-h-0 cursor-text flex-col bg-[#141210]/40"
          >
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
              {/* Program Run Output */}
              {output ? (
                <div className="space-y-1 border-l-2 border-[var(--accent-sage)] pl-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--accent-sage)]">
                    [{output.language ?? 'code'}] {stdinText ? `stdin: "${stdinText}"` : 'stdout'}
                  </p>
                  {output.error ? (
                    <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                      {output.error}
                    </pre>
                  ) : null}
                  {output.compileError ? (
                    <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                      {output.compileError}
                    </pre>
                  ) : null}
                  {output.stdout ? (
                    <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                      {output.stdout}
                    </pre>
                  ) : null}
                  {output.stderr ? (
                    <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                      {output.stderr}
                    </pre>
                  ) : null}
                  {!output.error &&
                  !output.compileError &&
                  !output.stdout &&
                  !output.stderr ? (
                    <span className="text-[var(--ink-muted)]">
                      (process exited with no output)
                    </span>
                  ) : null}
                </div>
              ) : null}

              {/* Mac/Linux Shell Stream */}
              {zshLog.length === 0 && !output ? (
                <p className="text-[var(--ink-muted)]">
                  Last login: {shortCwd} · Type shell commands (e.g.{' '}
                  <code className="text-[var(--ink-primary)]">ls -la</code>,{' '}
                  <code className="text-[var(--ink-primary)]">cd src</code>,{' '}
                  <code className="text-[var(--ink-primary)]">stdin 5 1 2 3 4 5</code>) or click{' '}
                  <span className="text-[var(--accent-peach)]">Run</span>.
                </p>
              ) : (
                zshLog.map((entry) => (
                  <div key={entry.id} className="space-y-0.5">
                    <p className="text-[var(--accent-sage)]">
                      {entry.prompt}{' '}
                      <span className="text-[var(--ink-primary)]">
                        {entry.cmd}
                      </span>
                    </p>
                    {entry.out ? (
                      <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                        {entry.out}
                      </pre>
                    ) : null}
                    {entry.err ? (
                      <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                        {entry.err}
                      </pre>
                    ) : null}
                  </div>
                ))
              )}

              {/* Live Inline Mac/Linux Prompt */}
              <form
                onSubmit={(e) => void handleRunZsh(e)}
                className="flex items-center gap-2 pt-0.5"
              >
                <span className="shrink-0 text-[var(--accent-sage)]">
                  {promptPrefix}
                </span>
                <input
                  ref={promptInputRef}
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
                  placeholder={zshRunning ? 'running...' : ''}
                  aria-label="Terminal shell command"
                  className="min-w-0 flex-1 bg-transparent text-[var(--ink-primary)] focus:outline-none"
                />
              </form>
            </div>
          </div>
        ) : effectiveTab === 'git' ? (
          /* VS Code-style Source Control / Git Status Panel */
          <div className="space-y-3 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    gitStatus?.initialized
                      ? 'bg-[var(--accent-sage)]'
                      : 'bg-[var(--accent-terracotta)]'
                  }`}
                />
                <span className="font-medium text-[var(--ink-primary)]">
                  {gitStatus?.initialized
                    ? `Initialized · ${gitStatus.repoName} (${gitStatus.currentBranch})`
                    : 'Not Initialized / Cloud Mode'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void refreshGitStatus()}
                disabled={gitLoading}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 stroke-[1.5] ${gitLoading ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {gitStatus?.error ? (
              <p className="text-[11px] text-[var(--ink-muted)]">
                {gitStatus.error} (Use the <strong>Git Sandbox</strong> tab in
                the left sidebar for interactive Git practice or Repo Import.)
              </p>
            ) : gitStatus ? (
              <>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                    Changes ({gitStatus.statusLines.length})
                  </p>
                  {gitStatus.statusLines.length === 0 ? (
                    <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                      Working tree clean.
                    </p>
                  ) : (
                    <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto">
                      {gitStatus.statusLines.map((line, i) => {
                        const code = line.slice(0, 2).trim() || 'M';
                        const file = line.slice(3).trim();
                        return (
                          <div
                            key={`${line}-${i}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="truncate text-[var(--ink-primary)]">
                              {file}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                code.includes('?') || code.includes('A')
                                  ? 'text-[var(--accent-sage)]'
                                  : code.includes('D')
                                    ? 'text-[var(--accent-terracotta)]'
                                    : 'text-[var(--accent-gold)]'
                              }`}
                            >
                              {code}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Tracked Structure ({gitStatus.files.length} files shown)
                  </p>
                  <div className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto text-[11px] text-[var(--ink-muted)]">
                    {gitStatus.files.map((f) => (
                      <div key={f} className="flex items-center gap-1.5 truncate">
                        <FileCode2 className="h-3 w-3 shrink-0" />
                        <span className="truncate">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : null}
          </div>
        ) : (
          /* 1-to-1 GDB Debugger Console */
          (() => {
            const steps = output?.traceSteps ?? [];
            const clampedStep =
              steps.length > 0 ? Math.min(gdbStepIdx, steps.length - 1) : 0;
            const currentStep = steps[clampedStep] ?? null;
            const frames = output?.callStack ?? [];
            const parsedLocals = (currentStep?.locals ?? '')
              .split(',')
              .map((pair) => pair.trim())
              .filter(Boolean)
              .map((pair) => {
                const eqIdx = pair.indexOf('=');
                return eqIdx >= 0
                  ? {
                      name: pair.slice(0, eqIdx).trim(),
                      val: pair.slice(eqIdx + 1).trim(),
                    }
                  : { name: pair, val: '' };
              });

            function runGdbCommand(raw: string) {
              const c = raw.trim();
              if (!c) return;
              const lower = c.toLowerCase();
              let resOut = '';

              if (lower === 'clear') {
                setGdbLog([]);
                return;
              }
              if (lower === 'help' || lower === 'h') {
                resOut =
                  'GDB commands: r / run (restart), bt (backtrace), n / next (step), s / step, c / continue, info locals, p <var>, clear';
              } else if (lower === 'r' || lower === 'run') {
                if (steps.length === 0) {
                  resOut = 'Click Debug on a C, C++, or Python block first.';
                } else {
                  const firstBp = steps.findIndex((s) => s.fn.includes('[BP]'));
                  const startIdx = firstBp >= 0 ? firstBp : 0;
                  setGdbExited(false);
                  setGdbStepIdx(startIdx);
                  const st = steps[startIdx];
                  resOut =
                    firstBp >= 0
                      ? `Starting program...\nBreakpoint hit at line ${st.line}, ${st.fn}\n${st.locals || ''}`
                      : `Starting program at line ${st.line}, ${st.fn}`;
                }
              } else if (lower === 'bt' || lower === 'backtrace') {
                resOut = gdbExited
                  ? 'No stack.'
                  : frames.length > 0
                    ? frames
                        .map(
                          (f) =>
                            `#${f.index}  ${f.fn} at ${f.file}:${currentStep?.line ?? f.line ?? 1}`
                        )
                        .join('\n')
                    : `#0  main () at main:${currentStep?.line ?? 1}`;
              } else if (lower === 'n' || lower === 'next' || lower === 's' || lower === 'step') {
                if (gdbExited || steps.length === 0) {
                  resOut =
                    'The program is not being run. Type "r" to restart or click Debug.';
                } else if (clampedStep + 1 < steps.length) {
                  const next = clampedStep + 1;
                  setGdbStepIdx(next);
                  const st = steps[next];
                  resOut = `${st.line}\t${st.fn} (${st.locals || 'no locals'})`;
                } else {
                  setGdbExited(true);
                  resOut = 'Continuing.\n[Inferior 1 exited normally]';
                }
              } else if (lower === 'c' || lower === 'continue') {
                if (gdbExited || steps.length === 0) {
                  resOut =
                    'The program is not being run. Type "r" to restart or click Debug.';
                } else {
                  const nextBp = steps.findIndex(
                    (s, idx) => idx > clampedStep && s.fn.includes('[BP]')
                  );
                  if (nextBp >= 0) {
                    setGdbStepIdx(nextBp);
                    const st = steps[nextBp];
                    resOut = `Breakpoint hit at line ${st.line}, ${st.fn}\n${st.locals || ''}`;
                  } else {
                    setGdbExited(true);
                    resOut = 'Continuing.\n[Inferior 1 exited normally]';
                  }
                }
              } else if (lower === 'info locals') {
                resOut = gdbExited
                  ? 'No frame selected.'
                  : parsedLocals.length > 0
                    ? parsedLocals.map((l) => `${l.name} = ${l.val}`).join('\n')
                    : 'No locals.';
              } else if (lower.startsWith('p ') || lower.startsWith('print ')) {
                const varName = c.replace(/^(p|print)\s+/i, '').trim();
                const found = parsedLocals.find((l) => l.name === varName);
                resOut = found
                  ? `$1 = ${found.val}`
                  : `No symbol "${varName}" in current context.`;
              } else {
                resOut = `Undefined command: "${c}". Try "help", "r", "bt", "n", "c", "info locals", or "p <var>".`;
              }

              setGdbLog((prev) => [
                ...prev,
                { id: `${Date.now()}`, cmd: c, out: resOut },
              ]);
            }

            return (
              <div className="flex h-full min-h-0 flex-col bg-[#141210]/40">
                {/* GDB Control Toolbar */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3 py-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => runGdbCommand('c')}
                      className="rounded-md bg-[var(--accent-sage)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--on-accent)]"
                    >
                      Continue (c)
                    </button>
                    <button
                      type="button"
                      onClick={() => runGdbCommand('n')}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-peach)]"
                    >
                      Step Over (n)
                    </button>
                    <button
                      type="button"
                      onClick={() => runGdbCommand('bt')}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-gold)]"
                    >
                      Backtrace (bt)
                    </button>
                    <button
                      type="button"
                      onClick={() => runGdbCommand('info locals')}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                    >
                      Info Locals
                    </button>
                  </div>
                  <span className="text-[10px] text-[var(--accent-gold)]">
                    {gdbExited
                      ? 'Exited normally (type r to rerun)'
                      : currentStep
                        ? `Step ${currentStep.step}/${steps.length} · Line ${currentStep.line}`
                        : output
                          ? `GDB Ready (${output.language ?? 'code'})`
                          : 'Click Debug on code to start GDB'}
                  </span>
                </div>

                {/* Split GDB View: (gdb) Console (Left) + Call Stack & Locals (Right) */}
                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                  <div
                    onClick={() => gdbInputRef.current?.focus()}
                    className="flex min-h-0 flex-1 cursor-text flex-col border-b border-[var(--border-hairline)] md:border-b-0 md:border-r"
                  >
                    <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3 text-[11px]">
                      <p className="text-[var(--ink-muted)]">
                        GNU gdb (Knowted 1.0) · {output ? `Reading symbols from ${output.language ?? 'program'}...done.` : 'Click Debug on any C, C++, or Python block.'}
                      </p>

                      {output?.stdout ? (
                        <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                          {output.stdout}
                        </pre>
                      ) : null}
                      {output?.compileError || output?.stderr || output?.error ? (
                        <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
                          {output.compileError || output.stderr || output.error}
                        </pre>
                      ) : null}

                      {gdbLog.map((entry) => (
                        <div key={entry.id} className="space-y-0.5">
                          <p className="text-[var(--accent-gold)]">
                            (gdb){' '}
                            <span className="text-[var(--ink-primary)]">
                              {entry.cmd}
                            </span>
                          </p>
                          <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                            {entry.out}
                          </pre>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runGdbCommand(gdbCmd);
                          setGdbCmd('');
                        }}
                        className="flex items-center gap-2 pt-0.5"
                      >
                        <span className="shrink-0 text-[var(--accent-gold)]">
                          (gdb)
                        </span>
                        <input
                          ref={gdbInputRef}
                          type="text"
                          value={gdbCmd}
                          onChange={(e) => setGdbCmd(e.target.value)}
                          placeholder="bt, n, c, info locals, p <var>, help..."
                          className="min-w-0 flex-1 bg-transparent text-[var(--ink-primary)] focus:outline-none"
                        />
                      </form>
                    </div>
                  </div>

                  {/* Right GDB Inspector: Call Stack + Local Variables */}
                  <div className="w-full shrink-0 space-y-2.5 overflow-y-auto bg-[var(--bg-surface)]/30 p-3 md:w-72 lg:w-80">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-peach)]">
                        Call Stack ({gdbExited ? 0 : frames.length})
                      </p>
                      {gdbExited || frames.length === 0 ? (
                        <p className="mt-1 text-[10px] text-[var(--ink-muted)]">
                          {gdbExited ? 'Program exited normally.' : 'No active stack frames.'}
                        </p>
                      ) : (
                        <div className="mt-1 space-y-1">
                          {frames.map((frame, idx) => {
                            const displayLine =
                              idx === 0 && currentStep
                                ? currentStep.line
                                : frame.line;
                            return (
                              <div
                                key={`${idx}-${frame.index}-${frame.file}-${frame.line ?? 0}`}
                                className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[10px]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--accent-peach)]">
                                    #{frame.index} {frame.fn}
                                  </span>
                                  <span className="text-[var(--ink-muted)]">
                                    {frame.file}
                                    {displayLine ? `:${displayLine}` : ''}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-sage)]">
                        Local Variables ({parsedLocals.length})
                      </p>
                      {parsedLocals.length === 0 ? (
                        <p className="mt-1 text-[10px] text-[var(--ink-muted)]">
                          {steps.length > 0
                            ? 'No locals in this frame.'
                            : 'Click line numbers to set breakpoints, then Debug.'}
                        </p>
                      ) : (
                        <div className="mt-1 divide-y divide-[var(--border-hairline)] rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10px]">
                          {parsedLocals.map((v) => (
                            <div
                              key={v.name}
                              className="flex items-center justify-between gap-2 px-2 py-1"
                            >
                              <span className="text-[var(--ink-muted)]">
                                {v.name}
                              </span>
                              <span className="truncate text-[var(--ink-primary)]">
                                {v.val}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {output?.diagnostics && output.diagnostics.length > 0 ? (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-terracotta)]">
                          Diagnostics ({output.diagnostics.length})
                        </p>
                        <div className="mt-1 space-y-1 text-[10px]">
                          {output.diagnostics.map((d, i) => (
                            <div
                              key={i}
                              className="rounded border border-[var(--accent-terracotta)]/40 bg-[var(--bg-canvas)] px-2 py-1 text-[var(--ink-primary)]"
                            >
                              {d.line ? `L${d.line}: ` : ''}
                              {d.message}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
