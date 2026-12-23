import { execFile } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';
import {
  analyzeIncompleteCode,
  parseDiagnosticsAndStack,
  type DebugTraceStep,
} from '@/lib/code/diagnostics';

const execFileAsync = promisify(execFile);

const MAX_CODE_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES = 32 * 1024;
const EXECUTION_TIMEOUT_MS = 6000;
const WANDBOX_API_URL = 'https://wandbox.org/api/compile.json';
const GODBOLT_BASE_URL = 'https://godbolt.org/api/compiler';

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'javascript';

interface RunRequestBody {
  language?: string;
  code?: string;
  stdin?: string;
  debug?: boolean;
  breakpoints?: number[];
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

const TRACE_PREFIX = '__POS_TRACE__:';

function wrapPythonForDebug(
  userCode: string,
  breakpoints: number[] = []
): string {
  return `import sys as _sys, json as _json, traceback as _tb
_pos_steps = []
_pos_bps = set(${JSON.stringify(breakpoints)})
def _pos_tracer(frame, event, arg):
    if event != 'line':
        return _pos_tracer
    if frame.f_code.co_filename != '<user_code>':
        return _pos_tracer
    if len(_pos_steps) >= 120:
        return None
    _loc = {}
    for _k, _v in frame.f_locals.items():
        if _k.startswith('_pos_') or _k.startswith('__'):
            continue
        try:
            _r = repr(_v)
            _loc[_k] = _r[:40] + ('...' if len(_r) > 40 else '')
        except Exception:
            _loc[_k] = '<unprintable>'
    _summary = ', '.join(f'{k}={v}' for k, v in list(_loc.items())[:6])
    _fn = frame.f_code.co_name
    if frame.f_lineno in _pos_bps:
        _fn = '[BP] ' + _fn
    _pos_steps.append({
        'step': len(_pos_steps) + 1,
        'line': frame.f_lineno,
        'fn': _fn,
        'locals': _summary,
    })
    return _pos_tracer

_code_obj = compile(${JSON.stringify(userCode)}, '<user_code>', 'exec')
_sys.settrace(_pos_tracer)
try:
    exec(_code_obj, {'__name__': '__main__'})
except Exception:
    _sys.settrace(None)
    _tb.print_exc(file=_sys.stderr)
    _sys.stderr.write('\\n')
    for _s in _pos_steps:
        _sys.stderr.write(${JSON.stringify(TRACE_PREFIX)} + _json.dumps(_s) + '\\n')
    _sys.exit(1)
finally:
    _sys.settrace(None)
for _s in _pos_steps:
    _sys.stderr.write(${JSON.stringify(TRACE_PREFIX)} + _json.dumps(_s) + '\\n')
`;
}

function extractTraceFromStderr(rawStderr: string): {
  cleanStderr: string;
  traceSteps: DebugTraceStep[];
} {
  if (!rawStderr.includes(TRACE_PREFIX)) {
    return { cleanStderr: rawStderr, traceSteps: [] };
  }
  const cleanLines: string[] = [];
  const traceSteps: DebugTraceStep[] = [];
  for (const line of rawStderr.split(/\r?\n/)) {
    if (line.startsWith(TRACE_PREFIX)) {
      try {
        const parsed = JSON.parse(line.slice(TRACE_PREFIX.length)) as DebugTraceStep;
        if (typeof parsed.line === 'number') {
          traceSteps.push(parsed);
        }
      } catch {
        // Ignore malformed trace line
      }
    } else {
      cleanLines.push(line);
    }
  }
  return {
    cleanStderr: cleanLines.join('\n').trimEnd(),
    traceSteps,
  };
}

function buildCppDebugTrace(
  language: 'c' | 'cpp',
  code: string,
  breakpoints: number[]
): { callStack: ReturnType<typeof parseDiagnosticsAndStack>['callStack']; traceSteps: DebugTraceStep[] } {
  const fileName = language === 'c' ? 'main.c' : 'main.cpp';
  const lines = code.split(/\r?\n/);
  const bpSet = new Set(breakpoints);

  // Detect function definitions & active lines inside main/functions
  let currentFn = 'main';
  let mainLine = 1;
  const trackedLocals = new Map<string, string>();
  const traceSteps: DebugTraceStep[] = [];
  const fnNames: Array<{ name: string; line: number }> = [];

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    const fnMatch = trimmed.match(
      /^(?:int|void|long|double|float|bool|char|string|auto)\s+([a-zA-Z_]\w*)\s*\([^;]*\)\s*\{?/
    );
    if (fnMatch && !['if', 'for', 'while', 'switch'].includes(fnMatch[1])) {
      currentFn = fnMatch[1];
      if (currentFn === 'main') mainLine = lineNum;
      fnNames.push({ name: currentFn, line: lineNum });
    }

    // Extract simple variable declarations/assignments (e.g. int d = 5; or sum += t;)
    const declMatches = trimmed.matchAll(
      /\b(?:int|long(?:\s+long)?|double|float|char|bool|string|auto)\s+([a-zA-Z_]\w*)\s*=\s*([^;]+)/g
    );
    for (const m of declMatches) {
      trackedLocals.set(m[1], m[2].trim());
    }
    const assignMatch = trimmed.match(
      /^([a-zA-Z_]\w*)\s*=\s*([^;=]+);/
    );
    if (assignMatch && !trimmed.startsWith('//')) {
      trackedLocals.set(assignMatch[1], assignMatch[2].trim());
    }

    const isCodeLine =
      trimmed.length > 0 &&
      !trimmed.startsWith('//') &&
      !trimmed.startsWith('#') &&
      trimmed !== '{' &&
      trimmed !== '}';

    if (isCodeLine && currentFn) {
      const localsStr = Array.from(trackedLocals.entries())
        .slice(0, 6)
        .map(([k, v]) => `${k} = ${v}`)
        .join(', ');
      traceSteps.push({
        step: traceSteps.length + 1,
        line: lineNum,
        fn: bpSet.has(lineNum) ? `[BP] ${currentFn}` : currentFn,
        locals: localsStr,
      });
    }
  });

  const callStack =
    fnNames.length > 0
      ? fnNames.map((fn, idx) => ({
          index: idx,
          fn: `${fn.name} ()`,
          file: fileName,
          line: breakpoints[0] ?? fn.line,
          snippet: lines[(breakpoints[0] ?? fn.line) - 1]?.trim(),
        }))
      : [
          {
            index: 0,
            fn: 'main ()',
            file: fileName,
            line: breakpoints[0] ?? mainLine,
            snippet: lines[(breakpoints[0] ?? mainLine) - 1]?.trim(),
          },
        ];

  return { callStack, traceSteps: traceSteps.slice(0, 40) };
}

async function runViaGodbolt(
  language: 'c' | 'cpp' | 'python',
  code: string,
  stdin: string,
  startedAt: number,
  debug: boolean,
  breakpoints: number[]
) {
  const compilerId =
    language === 'c' ? 'cg141' : language === 'cpp' ? 'g141' : 'python312';
  const userArguments =
    language === 'c' ? '-std=c17' : language === 'cpp' ? '-std=c++20' : '';
  const sourceToRun =
    language === 'python' && debug ? wrapPythonForDebug(code, breakpoints) : code;

  const res = await fetch(`${GODBOLT_BASE_URL}/${compilerId}/compile`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      source: sourceToRun,
      options: {
        userArguments,
        executeParameters: { stdin },
        compilerOptions: { executorRequest: true },
      },
    }),
    signal: AbortSignal.timeout(14_000),
  });

  if (!res.ok) {
    throw new Error(`Godbolt HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    code?: number;
    didExecute?: boolean;
    timedOut?: boolean;
    stdout?: Array<{ text: string }>;
    stderr?: Array<{ text: string }>;
    buildResult?: {
      code?: number;
      stdout?: Array<{ text: string }>;
      stderr?: Array<{ text: string }>;
    };
  };

  const joinLines = (arr?: Array<{ text: string }>) =>
    (arr ?? []).map((x) => x.text).join('\n');

  const buildCode = data.buildResult?.code ?? 0;
  const compileErr =
    !data.didExecute && buildCode !== 0
      ? (joinLines(data.buildResult?.stderr) ||
          joinLines(data.buildResult?.stdout) ||
          'Compilation failed.').trim()
      : undefined;

  const exitCode = compileErr ? buildCode : (data.code ?? 0);
  const rawStdout = joinLines(data.stdout);
  const rawStderr = joinLines(data.stderr);
  const { cleanStderr, traceSteps } = extractTraceFromStderr(rawStderr);
  const { diagnostics, callStack } = parseDiagnosticsAndStack(
    language,
    compileErr,
    cleanStderr
  );

  if (debug && !compileErr && (language === 'c' || language === 'cpp')) {
    const synthesized = buildCppDebugTrace(language, code, breakpoints);
    if (callStack.length === 0) callStack.push(...synthesized.callStack);
    if (traceSteps.length === 0) traceSteps.push(...synthesized.traceSteps);
  }

  return NextResponse.json({
    ok: !compileErr && exitCode === 0,
    exitCode,
    stdout: truncateOutput(rawStdout),
    stderr: truncateOutput(cleanStderr),
    compileError: compileErr ? truncateOutput(compileErr) : undefined,
    runtime:
      language === 'c'
        ? 'GCC 14.1 (cloud)'
        : language === 'cpp'
          ? 'G++ 14.1 (cloud)'
          : 'Python 3.12 (cloud)',
    durationMs: Date.now() - startedAt,
    timedOut: Boolean(data.timedOut),
    diagnostics,
    callStack,
    incompleteHints:
      compileErr || exitCode !== 0 ? analyzeIncompleteCode(language, code) : [],
    traceSteps,
  });
}

async function runViaWandbox(
  language: 'c' | 'cpp' | 'python',
  code: string,
  stdin: string,
  startedAt: number,
  debug: boolean,
  breakpoints: number[] = []
) {
  try {
    return await runViaGodbolt(
      language,
      code,
      stdin,
      startedAt,
      debug,
      breakpoints
    );
  } catch {
    // Fall back to Wandbox if Godbolt is unreachable
  }

  const compiler =
    language === 'c'
      ? 'gcc-head-c'
      : language === 'cpp'
        ? 'gcc-head'
        : 'cpython-3.12.7';

  const options =
    language === 'c'
      ? 'warning,c17'
      : language === 'cpp'
        ? 'warning,c++20'
        : '';

  const runtimeLabel =
    language === 'c'
      ? 'GCC (cloud)'
      : language === 'cpp'
        ? 'G++ (cloud)'
        : 'Python 3.12 (cloud)';

  const sourceToRun =
    language === 'python' && debug ? wrapPythonForDebug(code, breakpoints) : code;

  let res: Response;
  try {
    res = await fetch(WANDBOX_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        compiler,
        code: sourceToRun,
        stdin,
        options,
      }),
      signal: AbortSignal.timeout(12_000),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Cloud runner error: ${err.message}`
            : 'Cloud runner timed out.',
      },
      { status: 502 }
    );
  }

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
  const rawCompileErr =
    data.compiler_error?.trim() ||
    (exitCode !== 0 && !data.program_output && !data.program_error
      ? data.compiler_message?.trim()
      : '') ||
    undefined;

  const rawStderr =
    data.program_error || (data.signal ? `Terminated by ${data.signal}` : '');
  const { cleanStderr, traceSteps } = extractTraceFromStderr(rawStderr);
  const { diagnostics, callStack } = parseDiagnosticsAndStack(
    language,
    rawCompileErr,
    cleanStderr
  );

  if (debug && !rawCompileErr && (language === 'c' || language === 'cpp')) {
    const synthesized = buildCppDebugTrace(language, code, breakpoints);
    if (callStack.length === 0) {
      callStack.push(...synthesized.callStack);
    }
    if (traceSteps.length === 0) {
      traceSteps.push(...synthesized.traceSteps);
    }
  }

  const incompleteHints =
    rawCompileErr || exitCode !== 0 ? analyzeIncompleteCode(language, code) : [];

  return NextResponse.json({
    ok: !rawCompileErr && exitCode === 0,
    exitCode: Number.isNaN(exitCode) ? 1 : exitCode,
    stdout: truncateOutput(data.program_output ?? ''),
    stderr: truncateOutput(cleanStderr),
    compileError: rawCompileErr ? truncateOutput(rawCompileErr) : undefined,
    runtime: runtimeLabel,
    durationMs: Date.now() - startedAt,
    timedOut: false,
    diagnostics,
    callStack,
    incompleteHints,
    traceSteps,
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
  const debug = Boolean(body.debug);
  const breakpoints = Array.isArray(body.breakpoints)
    ? body.breakpoints.filter((n) => typeof n === 'number' && n > 0)
    : [];
  const isVercel = Boolean(process.env.VERCEL);

  // On Vercel serverless Linux, use cloud GCC / Python directly
  if (isVercel && (language === 'c' || language === 'cpp' || language === 'python')) {
    try {
      return await runViaWandbox(language, code, body.stdin ?? '', startedAt, debug, breakpoints);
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
        return await runViaWandbox(
          language,
          code,
          body.stdin ?? '',
          startedAt,
          debug,
          breakpoints
        );
      }

      const sourcePath = join(
        workDir,
        language === 'c' ? 'main.c' : 'main.cpp'
      );
      const binaryPath = join(workDir, 'a.out');
      await writeFile(sourcePath, code, 'utf8');

      const stdFlag = language === 'c' ? '-std=c17' : '-std=c++20';
      const runtime = await getVersionLine(compiler);
      const isClang = /clang/i.test(runtime) || compiler.endsWith('/g++');
      const vlaFlag =
        language === 'cpp' && isClang ? ['-Wno-vla-cxx-extension'] : [];
      const compileFlags = debug
        ? [stdFlag, '-g', '-O0', '-Wall', ...vlaFlag, '-fsanitize=address,undefined', sourcePath, '-o', binaryPath]
        : [stdFlag, '-g', '-O2', '-Wall', ...vlaFlag, sourcePath, '-o', binaryPath];
      let compile = await runProcess(compiler, compileFlags, { cwd: workDir });

      // Polyfill <bits/stdc++.h> for Apple Clang if missing
      if (
        compile.exitCode !== 0 &&
        language === 'cpp' &&
        /bits\/stdc\+\+\.h.*not found/i.test(compile.stderr)
      ) {
        const stdCppHeaders = [
          '#include <iostream>',
          '#include <vector>',
          '#include <string>',
          '#include <algorithm>',
          '#include <map>',
          '#include <set>',
          '#include <unordered_map>',
          '#include <unordered_set>',
          '#include <queue>',
          '#include <stack>',
          '#include <cmath>',
          '#include <numeric>',
          '#include <climits>',
          '#include <cstring>',
        ].join('\n');
        const polyfilled = code.replace(
          /#include\s*<bits\/stdc\+\+\.h>/g,
          stdCppHeaders
        );
        await writeFile(sourcePath, polyfilled, 'utf8');
        compile = await runProcess(compiler, compileFlags, { cwd: workDir });
      }

      // Fallback without sanitizers if host compiler lacks ASan/UBSan runtime
      if (debug && compile.exitCode !== 0 && /sanitizer|ld: library/i.test(compile.stderr)) {
        compile = await runProcess(
          compiler,
          [stdFlag, '-g', '-O0', '-Wall', ...vlaFlag, sourcePath, '-o', binaryPath],
          { cwd: workDir }
        );
      }

      if (compile.exitCode !== 0) {
        const compileError = compile.stderr || 'Compilation failed.';
        const { diagnostics, callStack } = parseDiagnosticsAndStack(
          language,
          compileError,
          ''
        );
        return NextResponse.json({
          ok: false,
          exitCode: compile.exitCode,
          stdout: compile.stdout,
          stderr: '',
          compileError,
          runtime,
          durationMs: Date.now() - startedAt,
          timedOut: compile.timedOut,
          diagnostics,
          callStack,
          incompleteHints: analyzeIncompleteCode(language, code),
        });
      }

      const isMac = process.platform === 'darwin';
      const run = await runProcess(
        isMac ? '/usr/bin/time' : binaryPath,
        isMac ? ['-l', binaryPath] : [],
        {
          cwd: workDir,
          stdin: body.stdin,
        }
      );

      let cleanStderr = run.stderr;
      let memoryKb: number | undefined;
      if (isMac && run.stderr) {
        const memMatch = run.stderr.match(/(\d+)\s+maximum resident set size/);
        if (memMatch) {
          memoryKb = Math.round(Number(memMatch[1]) / 1024);
        }
        cleanStderr = run.stderr
          .replace(/^\s*\d+\.\d+\s+real\s+.*$/m, '')
          .replace(/^\s*\d+\s+maximum resident set size.*$/gm, '')
          .replace(/^\s*\d+\s+(?:average|instructions|cycles|peak memory|page|voluntary|involuntary|messages|signals|block|swaps).*$/gm, '')
          .trim();
      }

      const { diagnostics, callStack } = parseDiagnosticsAndStack(
        language,
        undefined,
        cleanStderr
      );

      const traceSteps: DebugTraceStep[] = [];
      if (debug && isMac) {
        const lldbBin = await findFirstExecutable(['/usr/bin/lldb']);
        if (lldbBin) {
          const lldbArgs = ['-b', binaryPath];
          const targetBps = breakpoints.slice(0, 6);
          if (targetBps.length > 0) {
            for (const bp of targetBps) {
              lldbArgs.push('-o', `breakpoint set --line ${bp}`);
            }
          } else {
            lldbArgs.push('-o', 'breakpoint set --name main');
          }
          lldbArgs.push('-o', 'run');
          const stops = Math.max(1, targetBps.length);
          for (let sIdx = 0; sIdx < stops; sIdx += 1) {
            lldbArgs.push('-o', 'bt', '-o', 'frame variable');
            if (sIdx < stops - 1) {
              lldbArgs.push('-o', 'continue');
            }
          }
          const lldbRes = await runProcess(lldbBin, lldbArgs, {
            cwd: workDir,
            stdin: body.stdin,
          });
          const btLines = (lldbRes.stdout + '\n' + lldbRes.stderr).split(/\r?\n/);
          const seenStackKeys = new Set<string>();
          let curStopLine: number | null = null;
          let curStopFn = 'main';
          let curStopLocals: string[] = [];

          const flushStop = () => {
            if (curStopLine !== null) {
              const prev = traceSteps[traceSteps.length - 1];
              const localsStr = curStopLocals.join(', ');
              if (prev && prev.line === curStopLine && !prev.locals && localsStr) {
                prev.locals = localsStr;
              } else if (!prev || prev.line !== curStopLine || localsStr) {
                traceSteps.push({
                  step: traceSteps.length + 1,
                  line: curStopLine,
                  fn: targetBps.includes(curStopLine)
                    ? `[BP] ${curStopFn}`
                    : curStopFn,
                  locals: localsStr,
                });
              }
            }
            curStopLine = null;
            curStopLocals = [];
          };

          for (const l of btLines) {
            const frameM = l.match(/frame #(\d+):.*?`([^\s(]+).*?\bat\s+([^:]+):(\d+)/);
            if (frameM) {
              const fIdx = Number(frameM[1]);
              const fnName = frameM[2];
              const fileName = frameM[3].split('/').pop() ?? frameM[3];
              const lineNum = Number(frameM[4]);
              if (fIdx === 0) {
                flushStop();
                curStopLine = lineNum;
                curStopFn = fnName;
              }
              const sKey = `${fIdx}-${fileName}-${lineNum}`;
              if (!seenStackKeys.has(sKey)) {
                seenStackKeys.add(sKey);
                callStack.push({
                  index: fIdx,
                  fn: fnName,
                  file: fileName,
                  line: lineNum,
                });
              }
            }
            const varM = l.match(/^\s*\(([^)]+)\)\s+([a-zA-Z_]\w*)\s*=\s*(.+)$/);
            if (varM) {
              curStopLocals.push(`${varM[2]} = ${varM[3].trim()}`);
            }
          }
          flushStop();
        }
      }

      if (debug && traceSteps.length <= 1) {
        const synthesized = buildCppDebugTrace(language, code, breakpoints);
        if (callStack.length === 0) {
          callStack.push(...synthesized.callStack);
        }
        if (synthesized.traceSteps.length > traceSteps.length) {
          traceSteps.length = 0;
          traceSteps.push(...synthesized.traceSteps);
        }
      }

      if (debug && callStack.length === 0) {
        callStack.push({
          index: 0,
          fn: 'main ()',
          file: language === 'c' ? 'main.c' : 'main.cpp',
          line: breakpoints[0] ?? 1,
          snippet: run.exitCode === 0 ? 'Exited normally (0)' : 'Runtime stop',
        });
      }

      return NextResponse.json({
        ok: run.exitCode === 0,
        exitCode: run.exitCode,
        stdout: run.stdout,
        stderr: cleanStderr,
        runtime,
        durationMs: Date.now() - startedAt,
        memoryKb,
        timedOut: run.timedOut,
        diagnostics,
        callStack,
        traceSteps,
        incompleteHints:
          run.exitCode !== 0 ? analyzeIncompleteCode(language, code) : [],
      });
    }

    if (language === 'python') {
      const pyBin = await findFirstExecutable([
        '/opt/homebrew/bin/python3',
        '/usr/local/bin/python3',
        '/usr/bin/python3',
      ]);
      if (!pyBin) {
        return await runViaWandbox('python', code, body.stdin ?? '', startedAt, debug, breakpoints);
      }

      const scriptPath = join(workDir, 'main.py');
      const pySource = debug ? wrapPythonForDebug(code, breakpoints) : code;
      await writeFile(scriptPath, pySource, 'utf8');
      const runtime = await getVersionLine(pyBin);

      const run = await runProcess(pyBin, ['-u', scriptPath], {
        cwd: workDir,
        stdin: body.stdin,
      });

      const { cleanStderr, traceSteps } = extractTraceFromStderr(run.stderr);
      const { diagnostics, callStack } = parseDiagnosticsAndStack(
        language,
        undefined,
        cleanStderr
      );

      return NextResponse.json({
        ok: run.exitCode === 0,
        exitCode: run.exitCode,
        stdout: run.stdout,
        stderr: cleanStderr,
        runtime,
        durationMs: Date.now() - startedAt,
        timedOut: run.timedOut,
        diagnostics,
        callStack,
        traceSteps,
        incompleteHints:
          run.exitCode !== 0 ? analyzeIncompleteCode(language, code) : [],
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

    const { diagnostics, callStack } = parseDiagnosticsAndStack(
      language,
      undefined,
      run.stderr
    );

    return NextResponse.json({
      ok: run.exitCode === 0,
      exitCode: run.exitCode,
      stdout: run.stdout,
      stderr: run.stderr,
      runtime: `Node ${nodeVersion}`,
      durationMs: Date.now() - startedAt,
      timedOut: run.timedOut,
      diagnostics,
      callStack,
      incompleteHints:
        run.exitCode !== 0 ? analyzeIncompleteCode(language, code) : [],
    });
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
