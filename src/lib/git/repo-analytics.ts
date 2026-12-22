export interface GitCommitNode {
  hash: string;
  shortHash: string;
  parents: string[];
  author: string;
  date: string;
  refs: string[];
  subject: string;
}

export interface GitBranchDetail {
  name: string;
  updated: string;
  author: string;
  subject: string;
  isCurrent: boolean;
}

export interface GitActivityPoint {
  date: string;
  count: number;
}

export interface GitContributorStat {
  name: string;
  commits: number;
}

export interface GitLanguageStat {
  ext: string;
  count: number;
  pct: number;
}

export interface GitRepoAnalytics {
  source: 'local' | 'imported';
  repoName: string;
  repoRoot: string;
  currentBranch: string;
  branches: string[];
  branchDetails: GitBranchDetail[];
  statusLines: string[];
  commits: GitCommitNode[];
  totalCommits: number;
  activity: GitActivityPoint[];
  contributors: GitContributorStat[];
  languages: GitLanguageStat[];
  files: string[];
  totalFiles: number;
  totalBytes?: number;
  hasGitMetadata?: boolean;
}

export interface GraphLayoutRow {
  commit: GitCommitNode;
  row: number;
  lane: number;
  colorIndex: number;
}

export interface GraphLayoutEdge {
  fromRow: number;
  fromLane: number;
  toRow: number;
  toLane: number;
  colorIndex: number;
}

export interface CommitGraphLayout {
  rows: GraphLayoutRow[];
  edges: GraphLayoutEdge[];
  laneCount: number;
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'build',
  '.turbo',
  'target',
  '.gradle',
]);

function getExt(path: string): string {
  const base = path.split('/').pop() ?? path;
  const idx = base.lastIndexOf('.');
  if (idx <= 0) return '(no ext)';
  return base.slice(idx).toLowerCase();
}

function build14DayActivity(dayCounts: Map<string, number>): GitActivityPoint[] {
  const today = new Date();
  const points: GitActivityPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    points.push({ date: iso, count: dayCounts.get(iso) ?? 0 });
  }
  return points;
}

/**
 * Parses a browser-imported folder (`FileList` from `<input webkitdirectory />`)
 * into full repository analytics and extracts `.git/` refs/logs when present.
 */
export async function parseImportedRepoFiles(
  fileList: FileList
): Promise<GitRepoAnalytics> {
  const allEntries = Array.from(fileList);
  const firstRel = allEntries[0]?.webkitRelativePath || 'imported-repo';
  const repoName = firstRel.split('/')[0] || 'imported-repo';

  const sourceFiles: string[] = [];
  const extCounts = new Map<string, number>();
  let totalBytes = 0;

  let headFile: File | undefined;
  let logsHeadFile: File | undefined;
  const refHeadFiles: Array<{ branch: string; file: File }> = [];

  for (const file of allEntries) {
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split('/');
    const innerPath = parts.length > 1 ? parts.slice(1).join('/') : rel;

    if (innerPath === '.git/HEAD') {
      headFile = file;
      continue;
    }
    if (innerPath === '.git/logs/HEAD') {
      logsHeadFile = file;
      continue;
    }
    if (innerPath.startsWith('.git/refs/heads/')) {
      refHeadFiles.push({
        branch: innerPath.slice('.git/refs/heads/'.length),
        file,
      });
      continue;
    }

    if (innerPath.startsWith('.git/') || parts.some((p) => SKIP_DIRS.has(p))) {
      continue;
    }

    sourceFiles.push(innerPath);
    totalBytes += file.size;
    const ext = getExt(innerPath);
    extCounts.set(ext, (extCounts.get(ext) ?? 0) + 1);
  }

  sourceFiles.sort((a, b) => a.localeCompare(b));
  const totalFiles = sourceFiles.length;

  const languages: GitLanguageStat[] = Array.from(extCounts.entries())
    .map(([ext, count]) => ({
      ext,
      count,
      pct: totalFiles > 0 ? Math.round((count / totalFiles) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  let currentBranch = 'main';
  if (headFile) {
    const headText = (await headFile.text()).trim();
    const match = headText.match(/^ref:\s*refs\/heads\/(.+)$/);
    currentBranch = match ? match[1].trim() : headText.slice(0, 7) || 'HEAD';
  }

  const branchTipHashes = new Map<string, string[]>();
  const branches: string[] = [];
  for (const ref of refHeadFiles) {
    branches.push(ref.branch);
    const tip = (await ref.file.text()).trim();
    if (tip) {
      const list = branchTipHashes.get(tip) ?? [];
      list.push(ref.branch);
      branchTipHashes.set(tip, list);
    }
  }
  if (branches.length === 0 && headFile) {
    branches.push(currentBranch);
  }

  const commits: GitCommitNode[] = [];
  const dayCounts = new Map<string, number>();
  const contributorCounts = new Map<string, number>();

  if (logsHeadFile) {
    const logText = await logsHeadFile.text();
    const lines = logText.split(/\r?\n/).filter(Boolean).reverse().slice(0, 60);
    for (const line of lines) {
      const tabIdx = line.indexOf('\t');
      const metaPart = tabIdx >= 0 ? line.slice(0, tabIdx) : line;
      const subject = tabIdx >= 0 ? line.slice(tabIdx + 1).trim() : 'commit';
      const tokens = metaPart.split(/\s+/);
      if (tokens.length < 4) continue;
      const parentHash = tokens[0];
      const hash = tokens[1];
      const tzIdx = tokens.findIndex((t, i) => i >= 3 && /^[+-]\d{4}$/.test(t));
      const tsToken = tzIdx > 0 ? Number.parseInt(tokens[tzIdx - 1], 10) : 0;
      const authorEnd = tzIdx > 1 ? tzIdx - 1 : tokens.length;
      const authorRaw = tokens.slice(2, authorEnd).join(' ');
      const author = authorRaw.replace(/<[^>]+>/g, '').trim() || 'Author';
      const isoDate = tsToken
        ? new Date(tsToken * 1000).toISOString()
        : new Date().toISOString();
      const day = isoDate.slice(0, 10);

      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
      contributorCounts.set(author, (contributorCounts.get(author) ?? 0) + 1);

      const refs = branchTipHashes.get(hash)?.map((b) =>
        b === currentBranch ? `HEAD -> ${b}` : b
      ) ?? [];

      commits.push({
        hash,
        shortHash: hash.slice(0, 7),
        parents: /^0+$/.test(parentHash) ? [] : [parentHash],
        author,
        date: isoDate,
        refs,
        subject,
      });
    }
  }

  const branchDetails: GitBranchDetail[] = branches.map((name) => ({
    name,
    updated: logsHeadFile ? 'from .git/logs' : 'imported',
    author: commits[0]?.author ?? '',
    subject: commits[0]?.subject ?? '',
    isCurrent: name === currentBranch,
  }));

  const contributors: GitContributorStat[] = Array.from(
    contributorCounts.entries()
  )
    .map(([name, count]) => ({ name, commits: count }))
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 8);

  return {
    source: 'imported',
    repoName,
    repoRoot: `Imported folder: ${repoName}`,
    currentBranch: headFile ? currentBranch : 'folder-snapshot',
    branches,
    branchDetails,
    statusLines: [],
    commits,
    totalCommits: commits.length,
    activity: build14DayActivity(dayCounts),
    contributors,
    languages,
    files: sourceFiles.slice(0, 300),
    totalFiles,
    totalBytes,
    hasGitMetadata: Boolean(headFile || logsHeadFile || refHeadFiles.length > 0),
  };
}

/**
 * Assigns visual SVG lane columns and parent-child edges to a topological
 * commit list so branches and merges render as a connected node-link graph.
 */
export function buildCommitGraphLayout(
  commits: GitCommitNode[]
): CommitGraphLayout {
  if (commits.length === 0) {
    return { rows: [], edges: [], laneCount: 1 };
  }

  const hashToRow = new Map<string, number>();
  commits.forEach((c, idx) => hashToRow.set(c.hash, idx));

  const activeLanes: Array<string | null> = [];
  const laneColors = new Map<number, number>();
  let nextColor = 0;

  const rows: GraphLayoutRow[] = [];
  const edges: GraphLayoutEdge[] = [];
  let maxLane = 0;

  commits.forEach((commit, row) => {
    let lane = activeLanes.indexOf(commit.hash);
    if (lane === -1) {
      const freeSlot = activeLanes.indexOf(null);
      if (freeSlot !== -1) {
        lane = freeSlot;
      } else {
        lane = activeLanes.length;
        activeLanes.push(commit.hash);
      }
      laneColors.set(lane, nextColor++);
    }

    const colorIndex = laneColors.get(lane) ?? lane;
    maxLane = Math.max(maxLane, lane);

    rows.push({ commit, row, lane, colorIndex });

    // Free any duplicate lanes pointing to this same commit (merge convergence)
    for (let i = 0; i < activeLanes.length; i++) {
      if (i !== lane && activeLanes[i] === commit.hash) {
        activeLanes[i] = null;
      }
    }

    if (commit.parents.length === 0) {
      activeLanes[lane] = null;
    } else {
      const [firstParent, ...otherParents] = commit.parents;
      activeLanes[lane] = firstParent;

      const firstParentRow = hashToRow.get(firstParent);
      if (firstParentRow !== undefined) {
        edges.push({
          fromRow: row,
          fromLane: lane,
          toRow: firstParentRow,
          toLane: lane,
          colorIndex,
        });
      }

      for (const parent of otherParents) {
        let pLane = activeLanes.indexOf(parent);
        if (pLane === -1) {
          const freeSlot = activeLanes.indexOf(null);
          if (freeSlot !== -1) {
            pLane = freeSlot;
            activeLanes[pLane] = parent;
          } else {
            pLane = activeLanes.length;
            activeLanes.push(parent);
          }
          laneColors.set(pLane, nextColor++);
        }
        maxLane = Math.max(maxLane, pLane);
        const pRow = hashToRow.get(parent);
        if (pRow !== undefined) {
          edges.push({
            fromRow: row,
            fromLane: lane,
            toRow: pRow,
            toLane: pLane,
            colorIndex: laneColors.get(pLane) ?? pLane,
          });
        }
      }
    }
  });

  // Also link first-parent edges if parent shifted lanes due to merge convergence
  const rowToLane = new Map<number, number>();
  rows.forEach((r) => rowToLane.set(r.row, r.lane));
  const normalizedEdges = edges.map((e) => ({
    ...e,
    toLane: rowToLane.get(e.toRow) ?? e.toLane,
  }));

  return {
    rows,
    edges: normalizedEdges,
    laneCount: Math.max(1, maxLane + 1),
  };
}

export function parseGitHubSlug(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  const urlMatch = trimmed.match(/github\.com\/([^/\s]+)\/([^/\s]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch && !trimmed.startsWith('/')) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }
  return null;
}

/**
 * Fetches full commit history, contributors, branches, languages, and file tree
 * from a public GitHub repository so Git Inspector works even on cloud/Vercel.
 */
export async function inspectGitHubRepo(
  rawInput: string
): Promise<GitRepoAnalytics> {
  const parsed = parseGitHubSlug(rawInput);
  if (!parsed) {
    throw new Error('Enter a valid GitHub URL or owner/repo (e.g. vercel/next.js).');
  }

  const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
  const repoRes = await fetch(base);
  if (!repoRes.ok) {
    throw new Error(
      repoRes.status === 404
        ? `GitHub repository "${parsed.owner}/${parsed.repo}" not found (or private).`
        : `GitHub API error (HTTP ${repoRes.status}).`
    );
  }
  const repoMeta = (await repoRes.json()) as {
    name?: string;
    full_name?: string;
    default_branch?: string;
    size?: number;
  };
  const defaultBranch = repoMeta.default_branch || 'main';

  const [commitsRes, branchesRes, langsRes, treeRes] = await Promise.all([
    fetch(`${base}/commits?per_page=40`),
    fetch(`${base}/branches?per_page=30`),
    fetch(`${base}/languages`),
    fetch(`${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`),
  ]);

  const commitsJson = commitsRes.ok
    ? ((await commitsRes.json()) as Array<{
        sha: string;
        parents: Array<{ sha: string }>;
        commit: {
          message: string;
          author?: { name?: string; date?: string };
        };
      }>)
    : [];

  const branchesJson = branchesRes.ok
    ? ((await branchesRes.json()) as Array<{
        name: string;
        commit?: { sha: string };
      }>)
    : [];

  const langsJson = langsRes.ok
    ? ((await langsRes.json()) as Record<string, number>)
    : {};

  const treeJson = treeRes.ok
    ? ((await treeRes.json()) as {
        tree?: Array<{ path: string; type: string }>;
      })
    : {};

  const branchTipMap = new Map<string, string[]>();
  const branches = branchesJson.map((b) => {
    if (b.commit?.sha) {
      const list = branchTipMap.get(b.commit.sha) ?? [];
      list.push(b.name === defaultBranch ? `HEAD -> ${b.name}` : b.name);
      branchTipMap.set(b.commit.sha, list);
    }
    return b.name;
  });

  const dayCounts = new Map<string, number>();
  const contributorCounts = new Map<string, number>();

  const commits: GitCommitNode[] = commitsJson.map((c) => {
    const author = c.commit.author?.name || 'Contributor';
    const isoDate = c.commit.author?.date || '';
    if (isoDate) {
      const day = isoDate.slice(0, 10);
      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
    }
    contributorCounts.set(author, (contributorCounts.get(author) ?? 0) + 1);

    return {
      hash: c.sha,
      shortHash: c.sha.slice(0, 7),
      parents: c.parents.map((p) => p.sha),
      author,
      date: isoDate,
      refs: branchTipMap.get(c.sha) ?? [],
      subject: c.commit.message.split(/\r?\n/)[0] || '',
    };
  });

  const totalLangBytes = Object.values(langsJson).reduce((s, v) => s + v, 0);
  const languages: GitLanguageStat[] = Object.entries(langsJson)
    .map(([ext, bytes]) => ({
      ext,
      count: bytes,
      pct: totalLangBytes > 0 ? Math.round((bytes / totalLangBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const files = (treeJson.tree ?? [])
    .filter((n) => n.type === 'blob')
    .map((n) => n.path)
    .slice(0, 300);

  const contributors: GitContributorStat[] = Array.from(
    contributorCounts.entries()
  )
    .map(([name, count]) => ({ name, commits: count }))
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 8);

  const branchDetails: GitBranchDetail[] = branches.map((name) => ({
    name,
    updated: 'GitHub',
    author: commits[0]?.author ?? '',
    subject: commits[0]?.subject ?? '',
    isCurrent: name === defaultBranch,
  }));

  return {
    source: 'local',
    repoName: repoMeta.full_name || `${parsed.owner}/${parsed.repo}`,
    repoRoot: `https://github.com/${parsed.owner}/${parsed.repo}`,
    currentBranch: defaultBranch,
    branches,
    branchDetails,
    statusLines: [],
    commits,
    totalCommits: commits.length,
    activity: build14DayActivity(dayCounts),
    contributors,
    languages,
    files,
    totalFiles: files.length,
    hasGitMetadata: true,
  };
}
