'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  FileCode2,
  Folder,
  FolderGit2,
  FolderUp,
  GitBranch,
  GitCommit,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';
import { apiUrl } from '@/lib/api/base-url';
import {
  loadPracticeGitState,
  runPracticeGitCommand,
  type PracticeGitState,
} from '@/lib/git/practice-git';
import {
  buildCommitGraphLayout,
  inspectGitHubRepo,
  parseGitHubSlug,
  parseImportedRepoFiles,
  type GitCommitNode,
  type GitRepoAnalytics,
} from '@/lib/git/repo-analytics';

const QUICK_GIT_COMMANDS = [
  'git init',
  'git status',
  'git add .',
  'git commit -m "update"',
  'git branch feature',
  'git checkout -b dev',
  'git log',
] as const;

const LANE_COLORS = [
  'var(--accent-sage)',
  'var(--accent-peach)',
  'var(--accent-gold)',
  'var(--accent-terracotta)',
  'var(--ink-primary)',
] as const;

interface DirectoryGroup {
  dir: string;
  files: string[];
}

function groupFilesByDirectory(files: string[]): DirectoryGroup[] {
  const map = new Map<string, string[]>();
  for (const file of files) {
    const idx = file.lastIndexOf('/');
    const dir = idx > 0 ? file.slice(0, idx) : '(root)';
    const name = idx > 0 ? file.slice(idx + 1) : file;
    const list = map.get(dir) ?? [];
    list.push(name);
    map.set(dir, list);
  }
  return Array.from(map.entries())
    .map(([dir, items]) => ({ dir, files: items }))
    .sort((a, b) => a.dir.localeCompare(b.dir));
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function GitWorkspace({
  mode = 'inspector',
}: {
  mode?: 'sandbox' | 'inspector';
}) {
  const [tab, setTab] = useState<'repo' | 'graph' | 'sandbox'>(
    mode === 'sandbox' ? 'sandbox' : 'repo'
  );
  const [gitState, setGitState] = useState<PracticeGitState>(() =>
    loadPracticeGitState()
  );
  const [cmd, setCmd] = useState('');
  const [log, setLog] = useState<Array<{ id: string; cmd: string; out: string }>>(
    []
  );
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);

  const [repoPath, setRepoPath] = useState('');
  const [repoLoading, setRepoLoading] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [repoData, setRepoData] = useState<GitRepoAnalytics | null>(null);
  const [graphSource, setGraphSource] = useState<'local' | 'sandbox'>(
    mode === 'sandbox' ? 'sandbox' : 'local'
  );
  const [selectedCommitHash, setSelectedCommitHash] = useState<string | null>(
    null
  );
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(
    () => new Set(['(root)', 'src', 'src/app', 'src/components'])
  );

  const folderInputRef = useRef<HTMLInputElement | null>(null);

  function executeCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setCmd('');
    setHistIdx(-1);
    setHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    const { nextState, output } = runPracticeGitCommand(trimmed, gitState);
    setGitState(nextState);
    setLog((prev) => [...prev, { id: `${Date.now()}`, cmd: trimmed, out: output }]);
  }

  async function inspectLocalRepo(overridePath?: string) {
    const target = (overridePath ?? repoPath).trim();
    setRepoLoading(true);
    setRepoError(null);
    try {
      if (target && parseGitHubSlug(target)) {
        const ghData = await inspectGitHubRepo(target);
        setRepoData(ghData);
        setGraphSource('local');
        return;
      }
      const res = await fetch(apiUrl('/api/git/inspect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoPath: target }),
      });
      const data = (await res.json()) as Partial<GitRepoAnalytics> & {
        error?: string;
      };
      if (!res.ok || data.error) {
        setRepoError(data.error ?? `Failed (HTTP ${res.status})`);
        return;
      }
      setRepoData({
        source: 'local',
        repoName: data.repoName ?? 'repository',
        repoRoot: data.repoRoot ?? '',
        currentBranch: data.currentBranch ?? 'HEAD',
        branches: data.branches ?? [],
        branchDetails: data.branchDetails ?? [],
        statusLines: data.statusLines ?? [],
        commits: data.commits ?? [],
        totalCommits: data.totalCommits ?? data.commits?.length ?? 0,
        activity: data.activity ?? [],
        contributors: data.contributors ?? [],
        languages: data.languages ?? [],
        files: data.files ?? [],
        totalFiles: data.totalFiles ?? data.files?.length ?? 0,
      });
      setGraphSource('local');
    } catch (err) {
      setRepoError(
        err instanceof Error ? err.message : 'Unable to inspect repository.'
      );
    } finally {
      setRepoLoading(false);
    }
  }

  async function handleImportRepoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setRepoLoading(true);
    setRepoError(null);
    try {
      const parsed = await parseImportedRepoFiles(files);
      setRepoData(parsed);
      setGraphSource('local');
      setTab('repo');
    } catch (err) {
      setRepoError(
        err instanceof Error ? err.message : 'Failed to import repository folder.'
      );
    } finally {
      setRepoLoading(false);
    }
  }

  useEffect(() => {
    if (mode === 'sandbox') return;
    let cancelled = false;
    async function loadInitialRepo() {
      try {
        const res = await fetch(apiUrl('/api/git/inspect'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ repoPath: '' }),
        });
        const data = (await res.json()) as Partial<GitRepoAnalytics> & {
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || data.error) {
          setRepoError(data.error ?? `Failed (HTTP ${res.status})`);
          return;
        }
        setRepoData({
          source: 'local',
          repoName: data.repoName ?? 'repository',
          repoRoot: data.repoRoot ?? '',
          currentBranch: data.currentBranch ?? 'HEAD',
          branches: data.branches ?? [],
          branchDetails: data.branchDetails ?? [],
          statusLines: data.statusLines ?? [],
          commits: data.commits ?? [],
          totalCommits: data.totalCommits ?? data.commits?.length ?? 0,
          activity: data.activity ?? [],
          contributors: data.contributors ?? [],
          languages: data.languages ?? [],
          files: data.files ?? [],
          totalFiles: data.totalFiles ?? data.files?.length ?? 0,
        });
      } catch (err) {
        if (!cancelled) {
          setRepoError(
            err instanceof Error ? err.message : 'Unable to inspect repository.'
          );
        }
      }
    }
    void loadInitialRepo();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const sandboxCommits = useMemo<GitCommitNode[]>(() => {
    return gitState.commits.map((c, idx) => ({
      hash: c.id,
      shortHash: c.id.slice(0, 7),
      parents:
        idx + 1 < gitState.commits.length ? [gitState.commits[idx + 1].id] : [],
      author: 'You (Sandbox)',
      date: c.createdAt,
      refs:
        idx === 0 || gitState.branches[c.branch] === c.id
          ? [c.branch === gitState.head ? `HEAD -> ${c.branch}` : c.branch]
          : [],
      subject: c.message,
    }));
  }, [gitState.commits, gitState.branches, gitState.head]);

  const activeGraphCommits = useMemo(
    () => (graphSource === 'local' ? (repoData?.commits ?? []) : sandboxCommits),
    [graphSource, repoData?.commits, sandboxCommits]
  );

  const graphLayout = useMemo(
    () => buildCommitGraphLayout(activeGraphCommits),
    [activeGraphCommits]
  );

  const selectedCommit = useMemo(
    () =>
      activeGraphCommits.find((c) => c.hash === selectedCommitHash) ?? null,
    [activeGraphCommits, selectedCommitHash]
  );

  const directoryGroups = useMemo(
    () => groupFilesByDirectory(repoData?.files ?? []),
    [repoData?.files]
  );

  const maxActivityCount = useMemo(
    () =>
      Math.max(1, ...(repoData?.activity.map((a) => a.count) ?? [0])),
    [repoData?.activity]
  );

  const maxContributorCommits = useMemo(
    () =>
      Math.max(1, ...(repoData?.contributors.map((c) => c.commits) ?? [0])),
    [repoData?.contributors]
  );

  const donutSegments = useMemo(() => {
    const langs = repoData?.languages ?? [];
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    return langs.reduce<{
      offset: number;
      items: Array<{
        ext: string;
        count: number;
        pct: number;
        color: string;
        dash: number;
        gap: number;
        offset: number;
      }>;
    }>(
      (acc, lang, i) => {
        const dash = (lang.pct / 100) * circumference;
        const item = {
          ...lang,
          color: LANE_COLORS[i % LANE_COLORS.length],
          dash,
          gap: Math.max(0, circumference - dash),
          offset: -acc.offset,
        };
        return {
          offset: acc.offset + dash,
          items: [...acc.items, item],
        };
      },
      { offset: 0, items: [] }
    ).items;
  }, [repoData?.languages]);

  function toggleDir(dir: string) {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dir)) next.delete(dir);
      else next.add(dir);
      return next;
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-2 md:p-3">
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => {
          void handleImportRepoFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/40">
        {/* Header + Sub-tabs + Separate Import Repo Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <GitBranch className="h-4 w-4 stroke-[1.5] text-[var(--accent-peach)]" />
            <h1 className="font-serif text-base font-medium text-[var(--ink-primary)]">
              {mode === 'sandbox' ? 'Git Sandbox' : 'Git Inspector'}
            </h1>
            {mode === 'inspector' && repoData ? (
              <span className="hidden rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent-sage)] sm:inline-flex">
                {repoData.repoName} · {repoData.currentBranch}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'inspector' ? (
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-peach)] hover:text-[var(--accent-peach)]"
                title="Import any local repository folder to inspect files & languages"
              >
                <FolderUp className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
                <span>Import Repo</span>
              </button>
            ) : null}

            {mode === 'inspector' ? (
              <div className="flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 font-mono text-[11px]">
                {(
                  [
                    { id: 'repo', label: 'Repo Inspector' },
                    { id: 'graph', label: 'Branch Graph' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`rounded-full px-3 py-1 transition-all duration-200 ${
                      tab === t.id
                        ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  executeCommand('git reset');
                  setLog([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3 w-3 stroke-[1.5]" />
                <span>Reset Sandbox</span>
              </button>
            )}
          </div>
        </div>

        {tab === 'repo' ? (
          <div key="repo" className="pos-flow-in flex min-h-0 flex-1 flex-col">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void inspectLocalRepo();
              }}
              className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] px-3 py-2.5"
            >
              <FolderGit2 className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--accent-sage)]" />
              <input
                type="text"
                value={repoPath}
                onChange={(e) => setRepoPath(e.target.value)}
                placeholder="Local path (on localhost/Mac) or GitHub owner/repo (e.g. piyushkumar5498818-create/Personal-OS)"
                className="h-8 min-w-[200px] flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={repoLoading}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent-sage)] px-3.5 font-mono text-[11px] font-medium text-[var(--on-accent)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 stroke-[1.5] ${repoLoading ? 'animate-spin' : ''}`}
                />
                <span>{repoLoading ? 'Scanning...' : 'Inspect Path'}</span>
              </button>
            </form>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs">
              {repoError ? (
                <div className="rounded-xl border border-[var(--accent-terracotta)]/60 bg-[var(--bg-canvas)] p-3 text-[var(--accent-terracotta)]">
                  {repoError}
                </div>
              ) : repoData ? (
                <div className="space-y-3">
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Branches
                      </p>
                      <p className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                        {repoData.branches.length}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--accent-sage)]">
                        HEAD: {repoData.currentBranch}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Commits
                      </p>
                      <p className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                        {repoData.totalCommits}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">
                        {repoData.commits[0]?.shortHash
                          ? `Latest ${repoData.commits[0].shortHash}`
                          : repoData.source === 'imported'
                            ? 'Folder snapshot'
                            : 'No commits'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Tracked Files
                      </p>
                      <p className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                        {repoData.totalFiles}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--accent-gold)]">
                        {repoData.statusLines.length > 0
                          ? `${repoData.statusLines.length} modified`
                          : formatBytes(repoData.totalBytes) || 'Clean working tree'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Contributors
                      </p>
                      <p className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                        {repoData.contributors.length}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--accent-peach)]">
                        {repoData.contributors[0]?.name ?? 'No author history'}
                      </p>
                    </div>
                  </div>

                  {/* Visual Analytics Row: Commit Activity Bar Chart + Language Donut */}
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Commit Activity (14 Days)
                        </p>
                        <span className="text-[10px] text-[var(--accent-sage)]">
                          {hoveredDay
                            ? hoveredDay
                            : `${repoData.activity.reduce((s, a) => s + a.count, 0)} commits`}
                        </span>
                      </div>

                      <div className="mt-3">
                        <svg
                          viewBox="0 0 280 96"
                          className="h-28 w-full overflow-visible"
                          role="img"
                          aria-label="14-day commit activity bar chart"
                        >
                          <line
                            x1="0"
                            y1="76"
                            x2="280"
                            y2="76"
                            stroke="var(--border-hairline)"
                            strokeWidth="1"
                          />
                          {repoData.activity.map((pt, idx) => {
                            const barWidth = 14;
                            const x = idx * 20 + 3;
                            const h = Math.max(
                              pt.count > 0 ? 6 : 2,
                              Math.round((pt.count / maxActivityCount) * 64)
                            );
                            const y = 76 - h;
                            return (
                              <g
                                key={pt.date}
                                onMouseEnter={() =>
                                  setHoveredDay(`${pt.date}: ${pt.count} commit${pt.count === 1 ? '' : 's'}`)
                                }
                                onMouseLeave={() => setHoveredDay(null)}
                              >
                                <rect
                                  x={x}
                                  y={y}
                                  width={barWidth}
                                  height={h}
                                  rx="3"
                                  fill={
                                    pt.count > 0
                                      ? 'var(--accent-sage)'
                                      : 'var(--border-hairline)'
                                  }
                                  opacity={pt.count > 0 ? 0.9 : 0.45}
                                />
                                {idx % 3 === 0 ? (
                                  <text
                                    x={x + barWidth / 2}
                                    y="90"
                                    textAnchor="middle"
                                    fill="var(--ink-muted)"
                                    fontSize="7"
                                  >
                                    {pt.date.slice(5)}
                                  </text>
                                ) : null}
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>

                    {/* Language Donut & Horizontal Bars */}
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Language &amp; File-Type Distribution
                      </p>
                      {donutSegments.length > 0 ? (
                        <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
                          <svg
                            viewBox="0 0 100 100"
                            className="h-24 w-24 shrink-0"
                            role="img"
                            aria-label="Language distribution donut chart"
                          >
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              fill="none"
                              stroke="var(--border-hairline)"
                              strokeWidth="10"
                            />
                            {donutSegments.map((seg) => (
                              <circle
                                key={seg.ext}
                                cx="50"
                                cy="50"
                                r="38"
                                fill="none"
                                stroke={seg.color}
                                strokeWidth="10"
                                strokeDasharray={`${seg.dash} ${seg.gap}`}
                                strokeDashoffset={seg.offset}
                                transform="rotate(-90 50 50)"
                              />
                            ))}
                            <text
                              x="50"
                              y="48"
                              textAnchor="middle"
                              fill="var(--ink-primary)"
                              fontSize="12"
                              fontWeight="600"
                            >
                              {repoData.languages.length}
                            </text>
                            <text
                              x="50"
                              y="60"
                              textAnchor="middle"
                              fill="var(--ink-muted)"
                              fontSize="7"
                            >
                              types
                            </text>
                          </svg>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            {donutSegments.slice(0, 6).map((seg) => (
                              <div key={seg.ext} className="space-y-0.5">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="flex items-center gap-1.5 text-[var(--ink-primary)]">
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ backgroundColor: seg.color }}
                                    />
                                    {seg.ext}
                                  </span>
                                  <span className="text-[var(--ink-muted)]">
                                    {seg.count} ({seg.pct}%)
                                  </span>
                                </div>
                                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${Math.max(4, seg.pct)}%`,
                                      backgroundColor: seg.color,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-[11px] text-[var(--ink-muted)]">
                          No tracked files found.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contributors + Branches */}
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        <Users className="h-3 w-3 stroke-[1.5]" />
                        <span>Top Contributors</span>
                      </p>
                      {repoData.contributors.length > 0 ? (
                        <div className="mt-2.5 space-y-2">
                          {repoData.contributors.map((c, idx) => (
                            <div key={c.name} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="truncate text-[var(--ink-primary)]">
                                  {c.name}
                                </span>
                                <span className="text-[var(--ink-muted)]">
                                  {c.commits}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.round((c.commits / maxContributorCommits) * 100)}%`,
                                    backgroundColor:
                                      LANE_COLORS[idx % LANE_COLORS.length],
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                          {repoData.source === 'imported'
                            ? 'Browser folder picker hid .git/logs. Use Inspect Path on localhost for full author history.'
                            : 'No contributor history yet.'}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        Branches ({repoData.branchDetails.length})
                      </p>
                      {repoData.branchDetails.length > 0 ? (
                        <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
                          {repoData.branchDetails.map((b) => (
                            <div
                              key={b.name}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <span
                                  className={`font-medium ${
                                    b.isCurrent
                                      ? 'text-[var(--accent-sage)]'
                                      : 'text-[var(--ink-primary)]'
                                  }`}
                                >
                                  {b.isCurrent ? `* ${b.name}` : b.name}
                                </span>
                                {b.subject ? (
                                  <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                    {b.subject}
                                  </p>
                                ) : null}
                              </div>
                              <span className="shrink-0 text-[10px] text-[var(--ink-muted)]">
                                {b.updated}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                          No Git branch refs found in this folder.
                        </p>
                      )}
                    </div>
                  </div>

                  {repoData.statusLines.length > 0 ? (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                        Working Tree Changes ({repoData.statusLines.length})
                      </p>
                      <pre className="mt-1.5 max-h-36 overflow-auto text-[11px] text-[var(--ink-primary)]">
                        {repoData.statusLines.join('\n')}
                      </pre>
                    </div>
                  ) : null}

                  {/* Collapsible Directory Structure */}
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      Repository Directory Tree ({directoryGroups.length} folders ·{' '}
                      {repoData.files.length} files shown)
                    </p>
                    <div className="mt-2 max-h-72 space-y-1 overflow-y-auto text-[11px]">
                      {directoryGroups.map((group) => {
                        const isOpen = expandedDirs.has(group.dir);
                        return (
                          <div key={group.dir}>
                            <button
                              type="button"
                              onClick={() => toggleDir(group.dir)}
                              className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                              ) : (
                                <ChevronRight className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                              )}
                              <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--accent-peach)]" />
                              <span className="truncate">{group.dir}</span>
                              <span className="ml-auto text-[10px] text-[var(--ink-muted)]">
                                {group.files.length}
                              </span>
                            </button>
                            {isOpen ? (
                              <div className="pos-flow-in ml-6 space-y-0.5 border-l border-[var(--border-hairline)] pl-2.5 py-0.5">
                                {group.files.map((fname) => (
                                  <div
                                    key={`${group.dir}/${fname}`}
                                    className="flex items-center gap-1.5 truncate text-[var(--ink-muted)]"
                                  >
                                    <FileCode2 className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{fname}</span>
                                  </div>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[var(--ink-muted)]">
                  Click Inspect Path or Import Repo to analyze a repository.
                </p>
              )}
            </div>
          </div>
        ) : tab === 'graph' ? (
          <div key="graph" className="pos-flow-in flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-2 font-mono text-[11px]">
              <span className="rounded-full bg-[var(--accent-sage)]/15 px-2.5 py-0.5 text-[10px] text-[var(--accent-sage)]">
                Repository Commit &amp; Branch Graph
              </span>
              <button
                type="button"
                onClick={() => void inspectLocalRepo()}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] text-[var(--ink-primary)]"
              >
                <RefreshCw
                  className={`h-3 w-3 stroke-[1.5] ${repoLoading ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs">
              {graphSource === 'local' && repoError ? (
                <p className="text-[var(--accent-terracotta)]">{repoError}</p>
              ) : graphLayout.rows.length === 0 ? (
                <p className="text-[var(--ink-muted)]">
                  {graphSource === 'local'
                    ? 'No commits found in this view. Use Inspect Path on localhost or import a folder containing .git/logs/HEAD.'
                    : 'No commits in Practice Sandbox yet. Run git init, git add ., and git commit -m "init" first.'}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <div className="relative flex">
                      {/* Visual SVG Lane & Curve Graph */}
                      <svg
                        width={Math.max(40, graphLayout.laneCount * 22 + 12)}
                        height={graphLayout.rows.length * 40}
                        className="shrink-0"
                        role="img"
                        aria-label="Visual Git branch commit graph"
                      >
                        {graphLayout.edges.map((edge, idx) => {
                          const x1 = edge.fromLane * 22 + 14;
                          const y1 = edge.fromRow * 40 + 20;
                          const x2 = edge.toLane * 22 + 14;
                          const y2 = edge.toRow * 40 + 20;
                          const midY = (y1 + y2) / 2;
                          const color =
                            LANE_COLORS[edge.colorIndex % LANE_COLORS.length];
                          return (
                            <path
                              key={`${edge.fromRow}-${edge.toRow}-${idx}`}
                              d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                              fill="none"
                              stroke={color}
                              strokeWidth="2"
                              strokeOpacity="0.85"
                            />
                          );
                        })}

                        {graphLayout.rows.map((r) => {
                          const cx = r.lane * 22 + 14;
                          const cy = r.row * 40 + 20;
                          const color =
                            LANE_COLORS[r.colorIndex % LANE_COLORS.length];
                          const isSelected = selectedCommitHash === r.commit.hash;
                          const isHead = r.commit.refs.some((ref) =>
                            ref.includes('HEAD')
                          );
                          return (
                            <g
                              key={r.commit.hash}
                              className="cursor-pointer"
                              onClick={() =>
                                setSelectedCommitHash(
                                  isSelected ? null : r.commit.hash
                                )
                              }
                            >
                              {isHead || isSelected ? (
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r="8"
                                  fill="none"
                                  stroke={color}
                                  strokeWidth="1.5"
                                  strokeOpacity="0.6"
                                />
                              ) : null}
                              <circle
                                cx={cx}
                                cy={cy}
                                r={isSelected ? 5.5 : 4.5}
                                fill={color}
                                stroke="var(--bg-canvas)"
                                strokeWidth="1.5"
                              />
                            </g>
                          );
                        })}
                      </svg>

                      {/* Commit Details Rows aligned 40px per row */}
                      <div className="min-w-0 flex-1">
                        {graphLayout.rows.map((r) => {
                          const isSelected = selectedCommitHash === r.commit.hash;
                          return (
                            <button
                              key={r.commit.hash}
                              type="button"
                              onClick={() =>
                                setSelectedCommitHash(
                                  isSelected ? null : r.commit.hash
                                )
                              }
                              className={`flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors ${
                                isSelected
                                  ? 'bg-[var(--bg-surface)]'
                                  : 'hover:bg-[var(--bg-surface)]/50'
                              }`}
                            >
                              <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--accent-sage)]">
                                {r.commit.shortHash}
                              </span>
                              {r.commit.refs.slice(0, 2).map((ref) => (
                                <span
                                  key={ref}
                                  className="shrink-0 rounded-full border border-[var(--accent-peach)]/50 px-2 py-0.5 text-[10px] text-[var(--accent-peach)]"
                                >
                                  {ref}
                                </span>
                              ))}
                              <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--ink-primary)]">
                                {r.commit.subject}
                              </span>
                              <span className="hidden shrink-0 text-[10px] text-[var(--ink-muted)] sm:inline">
                                {r.commit.author}
                              </span>
                              <span className="shrink-0 text-[10px] text-[var(--ink-muted)]">
                                {formatShortDate(r.commit.date)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {selectedCommit ? (
                    <div className="pos-flow-in rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[var(--accent-sage)]">
                          Commit {selectedCommit.hash}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {selectedCommit.author} · {formatShortDate(selectedCommit.date)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[var(--ink-primary)]">
                        {selectedCommit.subject}
                      </p>
                      {selectedCommit.parents.length > 0 ? (
                        <p className="mt-1 text-[10px] text-[var(--ink-muted)]">
                          Parents: {selectedCommit.parents.map((p) => p.slice(0, 7)).join(', ')}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div key="sandbox" className="pos-flow-in flex min-h-0 flex-1 flex-col">
            {/* Learner Progress Checklist */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-4 py-2 font-mono text-[10px]">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  {
                    step: '1. Initialize',
                    done: gitState.initialized,
                    cmd: 'git init',
                  },
                  {
                    step: '2. Stage Files',
                    done: gitState.stagedFiles.length > 0 || gitState.commits.length > 0,
                    cmd: 'git add .',
                  },
                  {
                    step: '3. Commit',
                    done: gitState.commits.length > 0,
                    cmd: 'git commit -m "init"',
                  },
                  {
                    step: '4. Branch',
                    done: Object.keys(gitState.branches).length > 1,
                    cmd: 'git checkout -b feature',
                  },
                ].map((m) => (
                  <button
                    key={m.step}
                    type="button"
                    onClick={() => executeCommand(m.cmd)}
                    title={`Click to run: ${m.cmd}`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors ${
                      m.done
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)]/15 text-[var(--accent-sage)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:border-[var(--accent-peach)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span>{m.done ? '✓' : '○'}</span>
                    <span>{m.step}</span>
                  </button>
                ))}
              </div>
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[var(--accent-peach)]">
                HEAD → {gitState.initialized ? gitState.head : 'uninitialized'}
              </span>
            </div>

            {/* Side-by-Side Learner Workspace: Terminal (Left) + Live Visual Graph & Pipeline (Right) */}
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              {/* Left Pane: Quick Commands + Interactive Git Terminal */}
              <div className="flex min-h-0 flex-1 flex-col border-b border-[var(--border-hairline)] lg:border-b-0 lg:border-r">
                <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-[var(--border-hairline)] px-3 py-2">
                  {QUICK_GIT_COMMANDS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => executeCommand(q)}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[10px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-peach)] hover:text-[var(--accent-peach)]"
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
                  {log.length === 0 ? (
                    <div className="space-y-1.5 text-[var(--ink-muted)]">
                      <p>
                        Welcome to <strong className="text-[var(--ink-primary)]">Git Sandbox</strong>! Watch the visual pipeline &amp; branch graph on the right update in real time as you type commands.
                      </p>
                      <p>
                        Start by clicking <code className="text-[var(--accent-sage)]">git init</code> above or typing it below.
                      </p>
                    </div>
                  ) : (
                    log.map((entry) => (
                      <div
                        key={entry.id}
                        className="space-y-0.5 border-b border-[var(--border-hairline)]/60 pb-2"
                      >
                        <p className="text-[var(--accent-peach)]">&gt; {entry.cmd}</p>
                        {entry.out ? (
                          <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
                            {entry.out}
                          </pre>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeCommand(cmd);
                  }}
                  className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2"
                >
                  <span className="font-mono text-xs text-[var(--accent-peach)]">
                    git &gt;
                  </span>
                  <input
                    type="text"
                    value={cmd}
                    onChange={(e) => setCmd(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp' && history.length > 0) {
                        e.preventDefault();
                        const nextIdx = Math.min(histIdx + 1, history.length - 1);
                        setHistIdx(nextIdx);
                        setCmd(history[nextIdx]);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        const nextIdx = histIdx - 1;
                        setHistIdx(nextIdx);
                        setCmd(nextIdx >= 0 ? history[nextIdx] : '');
                      }
                    }}
                    placeholder='git status, touch app.cpp, git commit -m "msg"...'
                    aria-label="Practice Git command"
                    className="h-8 min-w-0 flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-peach)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!cmd.trim()}
                    aria-label="Run Git command"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-sage)] text-[var(--on-accent)] disabled:opacity-40"
                  >
                    <CornerDownLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </form>
              </div>

              {/* Right Pane: Side-by-Side Visual State + Live SVG Branch Graph */}
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-[var(--bg-canvas)]/50 p-3 font-mono text-xs">
                {/* 3-Stage Git Flow Visual */}
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      1. Working Tree
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {gitState.workingFiles.map((f) => (
                        <span
                          key={f}
                          className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--ink-primary)]"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--bg-canvas)] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                      2. Staging Area ({gitState.stagedFiles.length})
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {gitState.stagedFiles.length === 0 ? (
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          Empty (run git add .)
                        </span>
                      ) : (
                        gitState.stagedFiles.map((f) => (
                          <span
                            key={f}
                            className="rounded bg-[var(--accent-gold)]/15 px-1.5 py-0.5 text-[10px] text-[var(--accent-gold)]"
                          >
                            {f}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--accent-sage)]/50 bg-[var(--bg-canvas)] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--accent-sage)]">
                      3. Branches ({Object.keys(gitState.branches).length})
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {Object.keys(gitState.branches).map((b) => (
                        <span
                          key={b}
                          className={`rounded-full px-2 py-0.5 text-[10px] ${
                            b === gitState.head
                              ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                          }`}
                        >
                          {b === gitState.head ? `* ${b}` : b}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Visual SVG Commit & Branch Graph */}
                <div className="flex min-h-[200px] flex-1 flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      Live Commit &amp; Branch Graph ({sandboxCommits.length})
                    </span>
                    <span className="text-[10px] text-[var(--accent-peach)]">
                      {gitState.initialized ? 'Initialized' : 'Uninitialized'}
                    </span>
                  </div>

                  {sandboxCommits.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 py-6 text-center text-[11px] text-[var(--ink-muted)]">
                      <GitCommit className="h-5 w-5 stroke-[1.5] text-[var(--accent-peach)] opacity-70" />
                      <p>
                        {gitState.initialized
                          ? 'Repo initialized! Now run git add . and git commit -m "init" to see your first commit node.'
                          : 'Run git init to initialize your practice repository.'}
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const sbLayout = buildCommitGraphLayout(sandboxCommits);
                      return (
                        <div className="relative flex overflow-y-auto">
                          <svg
                            width={Math.max(40, sbLayout.laneCount * 22 + 12)}
                            height={sbLayout.rows.length * 40}
                            className="shrink-0"
                            role="img"
                            aria-label="Live Sandbox commit graph"
                          >
                            {sbLayout.edges.map((edge, idx) => {
                              const x1 = edge.fromLane * 22 + 14;
                              const y1 = edge.fromRow * 40 + 20;
                              const x2 = edge.toLane * 22 + 14;
                              const y2 = edge.toRow * 40 + 20;
                              const midY = (y1 + y2) / 2;
                              const color =
                                LANE_COLORS[edge.colorIndex % LANE_COLORS.length];
                              return (
                                <path
                                  key={`${edge.fromRow}-${edge.toRow}-${idx}`}
                                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                                  fill="none"
                                  stroke={color}
                                  strokeWidth="2"
                                />
                              );
                            })}
                            {sbLayout.rows.map((r) => {
                              const cx = r.lane * 22 + 14;
                              const cy = r.row * 40 + 20;
                              const color =
                                LANE_COLORS[r.colorIndex % LANE_COLORS.length];
                              return (
                                <circle
                                  key={r.commit.hash}
                                  cx={cx}
                                  cy={cy}
                                  r="5"
                                  fill={color}
                                  stroke="var(--bg-canvas)"
                                  strokeWidth="1.5"
                                />
                              );
                            })}
                          </svg>

                          <div className="min-w-0 flex-1">
                            {sbLayout.rows.map((r) => (
                              <div
                                key={r.commit.hash}
                                className="flex h-10 items-center gap-2 px-2 text-[11px]"
                              >
                                <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--accent-sage)]">
                                  {r.commit.shortHash}
                                </span>
                                {r.commit.refs.map((ref) => (
                                  <span
                                    key={ref}
                                    className="rounded-full border border-[var(--accent-peach)]/50 px-2 py-0.5 text-[10px] text-[var(--accent-peach)]"
                                  >
                                    {ref}
                                  </span>
                                ))}
                                <span className="min-w-0 flex-1 truncate text-[var(--ink-primary)]">
                                  {r.commit.subject}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
