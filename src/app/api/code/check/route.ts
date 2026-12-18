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
  type CodeDiagnostic,
} from '@/lib/code/diagnostics';

const execFileAsync = promisify(execFile);

async function findCompiler(candidates: string[]): Promise<string | null> {
  for (const c of candidates) {
    try {
      await access(c, fsConstants.X_OK);
      return c;
    } catch {
      // continue
    }
  }
  return null;
}

export async function POST(request: Request) {
  let body: { language?: string; code?: string };
  try {
    body = (await request.json()) as { language?: string; code?: string };
  } catch {
    return NextResponse.json({ diagnostics: [] });
  }

  const language = (body.language ?? '').toLowerCase();
  const code = body.code ?? '';
  if (!code.trim()) {
    return NextResponse.json({ diagnostics: [] });
  }

  const incomplete = analyzeIncompleteCode(language, code);
  const hintDiags: CodeDiagnostic[] = incomplete.map((msg) => {
    const lineMatch = msg.match(/line\s+(\d+)/i);
    return {
      line: lineMatch ? Number(lineMatch[1]) : undefined,
      severity: 'warning',
      message: msg,
    };
  });

  if (process.env.VERCEL) {
    return NextResponse.json({ diagnostics: hintDiags });
  }

  const workDir = await mkdtemp(join(tmpdir(), 'pos-check-'));
  try {
    if (language === 'c' || language === 'cpp' || language === 'c++') {
      const bin = await findCompiler(
        language === 'c'
          ? [
              '/opt/homebrew/bin/gcc-15',
              '/opt/homebrew/bin/gcc-14',
              '/usr/bin/gcc',
            ]
          : [
              '/opt/homebrew/bin/g++-15',
              '/opt/homebrew/bin/g++-14',
              '/usr/bin/g++',
            ]
      );
      if (!bin) {
        return NextResponse.json({ diagnostics: hintDiags });
      }
      const file = join(workDir, language === 'c' ? 'main.c' : 'main.cpp');
      await writeFile(file, code, 'utf8');
      try {
        await execFileAsync(
          bin,
          [language === 'c' ? '-std=c17' : '-std=c++23', '-fsyntax-only', file],
          { cwd: workDir, timeout: 3000 }
        );
        return NextResponse.json({ diagnostics: hintDiags });
      } catch (err) {
        const stderr = (err as { stderr?: string }).stderr ?? '';
        const { diagnostics } = parseDiagnosticsAndStack(language, stderr, '');
        return NextResponse.json({
          diagnostics: [...diagnostics, ...hintDiags].slice(0, 15),
        });
      }
    }

    if (language === 'python' || language === 'py') {
      const py = await findCompiler([
        '/opt/homebrew/bin/python3',
        '/usr/local/bin/python3',
        '/usr/bin/python3',
      ]);
      if (!py) {
        return NextResponse.json({ diagnostics: hintDiags });
      }
      const file = join(workDir, 'main.py');
      await writeFile(file, code, 'utf8');
      try {
        await execFileAsync(py, ['-m', 'py_compile', file], {
          cwd: workDir,
          timeout: 3000,
        });
        return NextResponse.json({ diagnostics: hintDiags });
      } catch (err) {
        const stderr = (err as { stderr?: string }).stderr ?? '';
        const lineMatch = stderr.match(/line\s+(\d+)/i);
        const msg =
          stderr
            .split(/\r?\n/)
            .findLast((l) => l.trim().length > 0) ?? 'Python syntax error';
        return NextResponse.json({
          diagnostics: [
            {
              line: lineMatch ? Number(lineMatch[1]) : undefined,
              severity: 'error',
              message: msg.trim(),
            },
            ...hintDiags,
          ].slice(0, 15),
        });
      }
    }

    if (language === 'javascript' || language === 'js') {
      const file = join(workDir, 'main.mjs');
      await writeFile(file, code, 'utf8');
      try {
        await execFileAsync(process.execPath, ['--check', file], {
          cwd: workDir,
          timeout: 3000,
        });
        return NextResponse.json({ diagnostics: hintDiags });
      } catch (err) {
        const stderr = (err as { stderr?: string }).stderr ?? '';
        const lineMatch = stderr.match(/:(\d+)/);
        return NextResponse.json({
          diagnostics: [
            {
              line: lineMatch ? Number(lineMatch[1]) : undefined,
              severity: 'error',
              message:
                stderr.split(/\r?\n/).find((l) => /Error:/.test(l)) ??
                'Syntax error',
            },
            ...hintDiags,
          ].slice(0, 15),
        });
      }
    }

    return NextResponse.json({ diagnostics: hintDiags });
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
