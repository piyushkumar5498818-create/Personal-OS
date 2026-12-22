import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);
const CWD_MARKER = '__KNOWTED_CWD__:';

export async function GET() {
  if (process.env.VERCEL) {
    return NextResponse.json({
      cwd: '/Users/knowted/workspace',
      home: '/Users/knowted',
      user: 'knowted',
      cloud: true,
    });
  }
  return NextResponse.json({
    cwd: process.cwd(),
    home: homedir(),
    user: process.env.USER || 'user',
    cloud: false,
  });
}

function extractTrailingCwd(
  rawStdout: string,
  fallbackCwd: string
): { stdout: string; cwd: string } {
  const idx = rawStdout.lastIndexOf(CWD_MARKER);
  if (idx === -1) {
    return { stdout: rawStdout, cwd: fallbackCwd };
  }
  const before = rawStdout.slice(0, idx).replace(/\r?\n$/, '');
  const after = rawStdout.slice(idx + CWD_MARKER.length).trim();
  const nextCwd = after && existsSync(after) ? after : fallbackCwd;
  return { stdout: before, cwd: nextCwd };
}

export async function POST(request: Request) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      {
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr:
          'Local zsh shell is disabled on cloud Vercel deployments.',
      },
      { status: 403 }
    );
  }

  let body: { command?: string; cwd?: string };
  try {
    body = (await request.json()) as { command?: string; cwd?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const command = (body.command ?? '').trim();
  if (!command) {
    return NextResponse.json({ error: 'Empty command' }, { status: 400 });
  }

  const cwd =
    body.cwd && existsSync(body.cwd) ? body.cwd : process.cwd();
  const wrapped = `${command}\n__ec=$?\nprintf "\\n${CWD_MARKER}%s\\n" "$(pwd)"\nexit $__ec`;

  try {
    const { stdout, stderr } = await execFileAsync('/bin/zsh', ['-lc', wrapped], {
      cwd,
      timeout: 8000,
      maxBuffer: 1024 * 1024,
    });
    const parsed = extractTrailingCwd(stdout ?? '', cwd);
    return NextResponse.json({
      ok: true,
      exitCode: 0,
      stdout: parsed.stdout,
      stderr: stderr ?? '',
      cwd: parsed.cwd,
    });
  } catch (err) {
    const e = err as {
      code?: number;
      stdout?: string;
      stderr?: string;
      message?: string;
    };
    const parsed = extractTrailingCwd(e.stdout ?? '', cwd);
    return NextResponse.json({
      ok: false,
      exitCode: typeof e.code === 'number' ? e.code : 1,
      stdout: parsed.stdout,
      stderr: e.stderr || e.message || 'Command failed.',
      cwd: parsed.cwd,
    });
  }
}
