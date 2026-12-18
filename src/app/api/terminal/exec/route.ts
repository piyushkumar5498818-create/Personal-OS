import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);

export async function POST(request: Request) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      {
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr:
          'Local zsh shell is disabled on cloud Vercel deployments. Use the desktop/localhost app for zsh, or use Output / Practice Git tabs here.',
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

  try {
    const { stdout, stderr } = await execFileAsync('/bin/zsh', ['-lc', command], {
      cwd,
      timeout: 8000,
      maxBuffer: 1024 * 1024,
    });
    return NextResponse.json({
      ok: true,
      exitCode: 0,
      stdout: stdout ?? '',
      stderr: stderr ?? '',
      cwd,
    });
  } catch (err) {
    const e = err as {
      code?: number;
      stdout?: string;
      stderr?: string;
      message?: string;
    };
    return NextResponse.json({
      ok: false,
      exitCode: typeof e.code === 'number' ? e.code : 1,
      stdout: e.stdout ?? '',
      stderr: e.stderr || e.message || 'Command failed.',
      cwd,
    });
  }
}
