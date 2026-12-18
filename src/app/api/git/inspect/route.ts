import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { extname } from 'node:path';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);

async function runGit(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    timeout: 6000,
    maxBuffer: 2 * 1024 * 1024,
  });
  return stdout.trimEnd();
}

async function safeGit(cwd: string, args: string[], fallback = ''): Promise<string> {
  try {
    return await runGit(cwd, args);
  } catch {
    return fallback;
  }
}

export async function POST(request: Request) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      {
        error:
          'Local path inspection is only available on localhost / desktop app. Use Import Repo to analyze any folder directly in the browser.',
      },
      { status: 403 }
    );
  }

  let body: { repoPath?: string };
  try {
    body = (await request.json()) as { repoPath?: string };
  } catch {
    body = {};
  }

  const requestedPath = body.repoPath?.trim();
  if (requestedPath && !existsSync(requestedPath)) {
    return NextResponse.json(
      { error: `Path does not exist: ${requestedPath}` },
      { status: 400 }
    );
  }

  const targetDir = requestedPath || process.cwd();

  try {
    const repoRoot = await runGit(targetDir, ['rev-parse', '--show-toplevel']);
    const [
      currentBranch,
      branchesRaw,
      branchMetaRaw,
      statusRaw,
      commitsRaw,
      activityRaw,
      totalCommitsRaw,
      filesRaw,
    ] = await Promise.all([
      safeGit(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD'], 'HEAD'),
      safeGit(repoRoot, ['branch', '--list', '--no-color']),
      safeGit(repoRoot, [
        'for-each-ref',
        '--sort=-committerdate',
        '--format=%(refname:short)%1f%(committerdate:relative)%1f%(authorname)%1f%(subject)',
        'refs/heads',
      ]),
      safeGit(repoRoot, ['status', '--short']),
      safeGit(repoRoot, [
        'log',
        '-n',
        '40',
        '--all',
        '--date=iso-strict',
        '--format=%H%x1f%h%x1f%P%x1f%an%x1f%ad%x1f%D%x1f%s',
      ]),
      safeGit(repoRoot, [
        'log',
        '-n',
        '300',
        '--all',
        '--date=short',
        '--format=%ad%x1f%an',
      ]),
      safeGit(repoRoot, ['rev-list', '--count', '--all'], '0'),
      safeGit(repoRoot, ['ls-files']),
    ]);

    const branches = branchesRaw
      .split(/\r?\n/)
      .map((b) => b.replace(/^\*?\s+/, '').trim())
      .filter(Boolean);

    const branchDetails = branchMetaRaw
      ? branchMetaRaw
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => {
            const [name = '', updated = '', author = '', subject = ''] =
              line.split('\x1f');
            return {
              name,
              updated,
              author,
              subject,
              isCurrent: name === currentBranch,
            };
          })
      : branches.map((name) => ({
          name,
          updated: 'active',
          author: '',
          subject: '',
          isCurrent: name === currentBranch,
        }));

    const statusLines = statusRaw
      ? statusRaw.split(/\r?\n/).filter(Boolean).slice(0, 80)
      : [];

    const commits = commitsRaw
      ? commitsRaw
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => {
            const [
              hash = '',
              shortHash = '',
              parentsRaw = '',
              author = 'Unknown',
              date = '',
              refsRaw = '',
              subject = '',
            ] = line.split('\x1f');
            return {
              hash,
              shortHash,
              parents: parentsRaw.split(/\s+/).filter(Boolean),
              author,
              date,
              refs: refsRaw
                .split(',')
                .map((r) => r.trim())
                .filter(Boolean),
              subject,
            };
          })
      : [];

    // Aggregate 14-day activity and contributors from recent history
    const dayCounts = new Map<string, number>();
    const contributorCounts = new Map<string, number>();
    if (activityRaw) {
      for (const line of activityRaw.split(/\r?\n/)) {
        if (!line) continue;
        const [day = '', author = 'Unknown'] = line.split('\x1f');
        if (day) {
          dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
        }
        contributorCounts.set(author, (contributorCounts.get(author) ?? 0) + 1);
      }
    }

    const today = new Date();
    const activity: Array<{ date: string; count: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const isoDay = d.toISOString().slice(0, 10);
      activity.push({ date: isoDay, count: dayCounts.get(isoDay) ?? 0 });
    }

    const contributors = Array.from(contributorCounts.entries())
      .map(([name, commitCount]) => ({ name, commits: commitCount }))
      .sort((a, b) => b.commits - a.commits)
      .slice(0, 8);

    const allFiles = filesRaw ? filesRaw.split(/\r?\n/).filter(Boolean) : [];
    const extCounts = new Map<string, number>();
    for (const file of allFiles) {
      const ext = extname(file).toLowerCase() || '(no ext)';
      extCounts.set(ext, (extCounts.get(ext) ?? 0) + 1);
    }
    const totalFiles = allFiles.length;
    const languages = Array.from(extCounts.entries())
      .map(([ext, count]) => ({
        ext,
        count,
        pct: totalFiles > 0 ? Math.round((count / totalFiles) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return NextResponse.json({
      source: 'local',
      repoName: repoRoot.split(/[/\\]/).filter(Boolean).pop() ?? 'repository',
      repoRoot,
      currentBranch,
      branches,
      branchDetails,
      statusLines,
      commits,
      totalCommits: Number.parseInt(totalCommitsRaw, 10) || commits.length,
      activity,
      contributors,
      languages,
      files: allFiles.slice(0, 300),
      totalFiles,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Not a valid initialized Git repository.',
      },
      { status: 400 }
    );
  }
}
