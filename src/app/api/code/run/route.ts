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
const EXECUTION_TIMEOUT_MS = 5000;

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'javascript' | 'typescript' | 'bash';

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

function normalizeLanguage(rawLang: string | undefined, code: string): SupportedLanguage | null {
  const lang = (rawLang ?? '').trim().toLowerCase();

  if (lang === 'c') return 'c';
  if (lang === 'cpp' || lang === 'c++' || lang === 'cc' || lang === 'cxx') {
    return 'cpp';
  }
  if (lang === 'py' || lang === 'python' || lang === 'python3') {
    return 'python';
  }
  if (lang === 'js' || lang === 'javascript' || lang === 'mjs' || lang === 'cjs') {
    return 'javascript';
  }
  if (lang === 'ts' || lang === 'typescript') {
    return 'typescript';
  }
  if (lang === 'sh' || lang === 'bash' || lang === 'zsh' || lang === 'shell') {
    return 'bash';
  }

  // Heuristic detection when a code fence has no language tag
  if (!lang || lang === 'code' || lang === 'text') {
    if (
      /#include\s*<(iostream|vector|string|algorithm|bits\/stdc\+\+\.h)>/.test(code) ||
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

async function findFirstExecutable(candidates: ReadonlyArray<string>): Promise<string | null> {
  for (const candidate of candidates) {
    if (!candidate.startsWith('/')) {
      return candidate;
    }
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
            stderr || (timedOut ? 'Execution timed out (5s limit).' : errObj.message)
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

export async function POST(request: Request) {
  let body: RunRequestBody;
  try {
    body = (await request.json()) as RunRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const code = body.code ?? '';
  if (!code.trim()) {
    return NextResponse.json({ error: 'Code snippet is empty.' }, { status: 400 });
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
          'Unsupported or unspecified language. Tag your code fence with c, cpp, python, js, ts, or bash.',
      },
      { status: 400 }
    );
  }

  const workDir = await mkdtemp(join(tmpdir(), 'personal-os-run-'));
  const startedAt = Date.now();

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
              'gcc',
            ]
          : [
              '/opt/homebrew/bin/g++-15',
              '/opt/homebrew/bin/g++-14',
              '/opt/homebrew/bin/g++-13',
              '/usr/local/bin/g++-15',
              '/usr/local/bin/g++-14',
              '/usr/bin/g++',
              'g++',
            ];

      const compiler = await findFirstExecutable(candidates);
      if (!compiler) {
        return NextResponse.json(
          { error: `No ${language.toUpperCase()} compiler found on this system.` },
          { status: 500 }
        );
      }

      const sourcePath = join(workDir, language === 'c' ? 'main.c' : 'main.cpp');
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
        'python3',
      ]);
      if (!pyBin) {
        return NextResponse.json(
          { error: 'No python3 interpreter found on this system.' },
          { status: 500 }
        );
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

    if (language === 'javascript' || language === 'typescript') {
      const nodeBin = process.execPath;
      const scriptPath = join(
        workDir,
        language === 'typescript' ? 'main.ts' : 'main.mjs'
      );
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
    }

    // bash
    const bashBin = (await findFirstExecutable(['/bin/bash', 'bash'])) ?? 'bash';
    const scriptPath = join(workDir, 'main.sh');
    await writeFile(scriptPath, code, 'utf8');

    const run = await runProcess(bashBin, [scriptPath], {
      cwd: workDir,
      stdin: body.stdin,
    });

    return NextResponse.json({
      ok: run.exitCode === 0,
      exitCode: run.exitCode,
      stdout: run.stdout,
      stderr: run.stderr,
      runtime: 'bash',
      durationMs: Date.now() - startedAt,
      timedOut: run.timedOut,
    });
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
