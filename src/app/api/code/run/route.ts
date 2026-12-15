import { execFile } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);

const MAX_CODE_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES = 32 * 1024;
const EXECUTION_TIMEOUT_MS = 6000;
const WANDBOX_API_URL = 'https://wandbox.org/api/compile.json';

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'javascript';

interface RunRequestBody {
  language?: string;
  code?: string;
  stdin?: string;
}

interface ExecOutcome {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

function normalizeLanguage(
  rawLang: string | undefined,
  code: string
): SupportedLanguage | null {
  const lang = (rawLang ?? '').trim().toLowerCase();

  if (lang === 'c') return 'c';
  if (lang === 'cpp' || lang === 'c++' || lang === 'cc' || lang === 'cxx') {
    return 'cpp';
  }
  if (lang === 'py' || lang === 'python' || lang === 'python3') {
    return 'python';
  }
  if (
    lang === 'js' ||
    lang === 'javascript' ||
    lang === 'mjs' ||
    lang === 'cjs'
  ) {
    return 'javascript';
  }

  // Heuristic detection when a code fence has no language tag
  if (!lang || lang === 'code' || lang === 'text') {
    if (
      /#include\s*<(iostream|vector|string|algorithm|bits\/stdc\+\+\.h)>/.test(
        code
      ) ||
      /\bstd::/.test(code)
    ) {
      return 'cpp';
    }
    if (/#include\s*</.test(code) && /\bmain\s*\(/.test(code)) {
      return 'c';
    }
    if (/^\s*(def |class |from \S+ import |import |print\()/m.test(code)) {
      return 'python';
    }
    if (/\bconsole\.log\s*\(/.test(code)) {
      return 'javascript';
    }
  }

  return null;
}

async function findFirstExecutable(
  candidates: ReadonlyArray<string>
): Promise<string | null> {
  for (const candidate of candidates) {
    try {
      await access(candidate, fsConstants.X_OK);
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function getVersionLine(bin: string, flag = '--version'): Promise<string> {
  try {
    const { stdout, stderr } = await execFileAsync(bin, [flag], {
      timeout: 1500,
    });
    const firstLine = (stdout || stderr).split(/\r?\n/)[0]?.trim();
    return firstLine || bin;
  } catch {
    return bin;
  }
}

function truncateOutput(text: string): string {
  if (Buffer.byteLength(text, 'utf8') <= MAX_OUTPUT_BYTES) {
    return text;
  }
  return `${text.slice(0, MAX_OUTPUT_BYTES)}\n... [output truncated]`;
}

function runProcess(
  command: string,
  args: string[],
  options: { cwd: string; stdin?: string }
): Promise<ExecOutcome> {
  return new Promise((resolve) => {
    const child = execFile(
      command,
      args,
      {
        cwd: options.cwd,
        timeout: EXECUTION_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES * 2,
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({
            exitCode: 0,
            stdout: truncateOutput(stdout),
            stderr: truncateOutput(stderr),
            timedOut: false,
          });
          return;
        }

        const errObj = error as NodeJS.ErrnoException & {
          code?: number | string;
          killed?: boolean;
          signal?: string;
        };

        const timedOut = Boolean(errObj.killed && errObj.signal === 'SIGTERM');
        const exitCode = typeof errObj.code === 'number' ? errObj.code : 1;

        resolve({
          exitCode,
          stdout: truncateOutput(stdout),
          stderr: truncateOutput(
            stderr ||
              (timedOut ? 'Execution timed out (6s limit).' : errObj.message)
          ),
          timedOut,
        });
      }
    );

    if (child.stdin) {
      if (options.stdin) {
        child.stdin.write(options.stdin);
      }
      child.stdin.end();
    }
  });
}

async function runViaWandbox(
  language: 'c' | 'cpp' | 'python',
  code: string,
  stdin: string,
  startedAt: number
) {
  const compiler =
    language === 'c'
      ? 'gcc-head-c'
      : language === 'cpp'
        ? 'gcc-head'
        : 'cpython-3.15.2';

  const options =
    language === 'c'
      ? 'warning,c17'
      : language === 'cpp'
        ? 'warning,c++23'
        : '';

  const runtimeLabel =
    language === 'c'
      ? 'GCC 17 (cloud)'
      : language === 'cpp'
        ? 'G++ 17 (cloud)'
        : 'Python 3.15.2 (cloud)';

  const res = await fetch(WANDBOX_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      compiler,
      code,
      stdin,
      options,
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: `Cloud runner returned HTTP ${res.status}.` },
      { status: 502 }
    );
  }

  const data = (await res.json()) as {
    status?: string;
    signal?: string;
    compiler_error?: string;
    compiler_message?: string;
    program_output?: string;
    program_error?: string;
  };

  const exitCode = data.status !== undefined ? Number(data.status) : 0;
  const compileError = data.compiler_error?.trim() || undefined;

  return NextResponse.json({
    ok: !compileError && exitCode === 0,
    exitCode: Number.isNaN(exitCode) ? 1 : exitCode,
    stdout: truncateOutput(data.program_output ?? ''),
    stderr: truncateOutput(
      data.program_error || (data.signal ? `Terminated by ${data.signal}` : '')
    ),
    compileError: compileError ? truncateOutput(compileError) : undefined,
    runtime: runtimeLabel,
    durationMs: Date.now() - startedAt,
    timedOut: false,
  });
}

export async function POST(request: Request) {
  let body: RunRequestBody;
  try {
    body = (await request.json()) as RunRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload.' },
      { status: 400 }
    );
  }

  const code = body.code ?? '';
  if (!code.trim()) {
    return NextResponse.json(
      { error: 'Code snippet is empty.' },
      { status: 400 }
    );
  }
  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
    return NextResponse.json(
      { error: 'Code snippet exceeds 64 KB limit.' },
      { status: 400 }
    );
  }

  const language = normalizeLanguage(body.language, code);
  if (!language) {
    return NextResponse.json(
      {
        error:
          'Unsupported language. Supported: python, cpp, c, html, css, js.',
      },
      { status: 400 }
    );
  }

  const startedAt = Date.now();
  const isVercel = Boolean(process.env.VERCEL);

  // On Vercel serverless Linux, use cloud GCC / Python directly
  if (isVercel && (language === 'c' || language === 'cpp' || language === 'python')) {
    try {
      return await runViaWandbox(language, code, body.stdin ?? '', startedAt);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Cloud execution failed.',
        },
        { status: 502 }
      );
    }
  }

  const workDir = await mkdtemp(join(tmpdir(), 'personal-os-run-'));

  try {
    if (language === 'c' || language === 'cpp') {
      const candidates =
        language === 'c'
          ? [
              '/opt/homebrew/bin/gcc-15',
              '/opt/homebrew/bin/gcc-14',
              '/opt/homebrew/bin/gcc-13',
              '/usr/local/bin/gcc-15',
              '/usr/local/bin/gcc-14',
              '/usr/bin/gcc',
            ]
          : [
              '/opt/homebrew/bin/g++-15',
              '/opt/homebrew/bin/g++-14',
              '/opt/homebrew/bin/g++-13',
              '/usr/local/bin/g++-15',
              '/usr/local/bin/g++-14',
              '/usr/bin/g++',
            ];

      const compiler = await findFirstExecutable(candidates);
      if (!compiler) {
        return await runViaWandbox(language, code, body.stdin ?? '', startedAt);
      }

      const sourcePath = join(
        workDir,
        language === 'c' ? 'main.c' : 'main.cpp'
      );
      const binaryPath = join(workDir, 'a.out');
      await writeFile(sourcePath, code, 'utf8');

      const stdFlag = language === 'c' ? '-std=c17' : '-std=c++23';
      const runtime = await getVersionLine(compiler);
      const compile = await runProcess(
        compiler,
        [stdFlag, '-O2', '-Wall', sourcePath, '-o', binaryPath],
        { cwd: workDir }
      );

      if (compile.exitCode !== 0) {
        return NextResponse.json({
          ok: false,
          exitCode: compile.exitCode,
          stdout: compile.stdout,
          stderr: '',
          compileError: compile.stderr || 'Compilation failed.',
          runtime,
          durationMs: Date.now() - startedAt,
          timedOut: compile.timedOut,
        });
      }

      const run = await runProcess(binaryPath, [], {
        cwd: workDir,
        stdin: body.stdin,
      });

      return NextResponse.json({
        ok: run.exitCode === 0,
        exitCode: run.exitCode,
        stdout: run.stdout,
        stderr: run.stderr,
        runtime,
        durationMs: Date.now() - startedAt,
        timedOut: run.timedOut,
      });
    }

    if (language === 'python') {
      const pyBin = await findFirstExecutable([
        '/opt/homebrew/bin/python3',
        '/usr/local/bin/python3',
        '/usr/bin/python3',
      ]);
      if (!pyBin) {
        return await runViaWandbox('python', code, body.stdin ?? '', startedAt);
      }

      const scriptPath = join(workDir, 'main.py');
      await writeFile(scriptPath, code, 'utf8');
      const runtime = await getVersionLine(pyBin);

      const run = await runProcess(pyBin, ['-u', scriptPath], {
        cwd: workDir,
        stdin: body.stdin,
      });

      return NextResponse.json({
        ok: run.exitCode === 0,
        exitCode: run.exitCode,
        stdout: run.stdout,
        stderr: run.stderr,
        runtime,
        durationMs: Date.now() - startedAt,
        timedOut: run.timedOut,
      });
    }

    // JavaScript fallback on server
    const nodeBin = process.execPath;
    const scriptPath = join(workDir, 'main.mjs');
    await writeFile(scriptPath, code, 'utf8');
    const nodeVersion = await getVersionLine(nodeBin, '-v');

    const run = await runProcess(nodeBin, [scriptPath], {
      cwd: workDir,
      stdin: body.stdin,
    });

    return NextResponse.json({
      ok: run.exitCode === 0,
      exitCode: run.exitCode,
      stdout: run.stdout,
      stderr: run.stderr,
      runtime: `Node ${nodeVersion}`,
      durationMs: Date.now() - startedAt,
      timedOut: run.timedOut,
    });
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
