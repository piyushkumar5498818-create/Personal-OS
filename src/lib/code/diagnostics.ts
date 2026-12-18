export interface CodeDiagnostic {
  line?: number;
  column?: number;
  severity: 'error' | 'warning' | 'hint';
  message: string;
}

export interface CallFrame {
  index: number;
  fn: string;
  file: string;
  line?: number;
  column?: number;
  snippet?: string;
}

export interface DebugTraceStep {
  step: number;
  line: number;
  fn: string;
  locals: string;
}

/**
 * Checks for common incomplete or uncompiled code issues (unclosed brackets,
 * unterminated strings, missing main/includes) so beginners get immediate hints.
 */
export function analyzeIncompleteCode(
  language: string,
  code: string
): string[] {
  const hints: string[] = [];
  const lang = language.toLowerCase();

  // Check balanced (), {}, [] ignoring strings and line comments
  const stack: Array<{ ch: string; line: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const closing: Record<string, string> = { ')': '(', '}': '{', ']': '[' };
  const lines = code.split(/\r?\n/);

  let inBlockComment = false;
  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    let inSingle = false;
    let inDouble = false;

    for (let j = 0; j < lineText.length; j++) {
      const ch = lineText[j];
      const next = lineText[j + 1];

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          j++;
        }
        continue;
      }

      if (!inSingle && !inDouble) {
        if (ch === '/' && next === '*') {
          inBlockComment = true;
          j++;
          continue;
        }
        if (ch === '/' && next === '/' && lang !== 'python') break;
        if (ch === '#' && lang === 'python') break;
      }

      if (ch === '\\' && (inSingle || inDouble)) {
        j++;
        continue;
      }

      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }

      if (inSingle || inDouble) continue;

      if (pairs[ch]) {
        stack.push({ ch, line: i + 1 });
      } else if (closing[ch]) {
        const top = stack[stack.length - 1];
        if (top && top.ch === closing[ch]) {
          stack.pop();
        } else {
          hints.push(`Unexpected '${ch}' on line ${i + 1}.`);
        }
      }
    }

    if (inDouble) {
      hints.push(`Unterminated string literal (") on line ${i + 1}.`);
    }
  }

  for (const unclosed of stack.slice(-3)) {
    hints.push(`Unclosed '${unclosed.ch}' opened on line ${unclosed.line}.`);
  }

  if (lang === 'c' || lang === 'cpp' || lang === 'c++') {
    if (!/\bmain\s*\(/.test(code)) {
      hints.push('Missing entry point: no main() function found.');
    }
    if (
      /\b(cout|cin|endl)\b/.test(code) &&
      !/#include\s*<iostream>/.test(code)
    ) {
      hints.push('Missing #include <iostream> for cout/cin.');
    }
    if (/\bvector\s*</.test(code) && !/#include\s*<vector>/.test(code)) {
      hints.push('Missing #include <vector> for std::vector.');
    }
    if (/\bprintf\s*\(/.test(code) && !/#include\s*<stdio\.h>/.test(code) && !/#include\s*<cstdio>/.test(code)) {
      hints.push('Missing #include <stdio.h> or <cstdio> for printf.');
    }
  }

  return Array.from(new Set(hints)).slice(0, 5);
}

/**
 * Extracts structured compiler diagnostics and runtime call stack frames
 * from GCC/G++, Python, Node.js, or ASan/UBSan output.
 */
export function parseDiagnosticsAndStack(
  language: string,
  compileError?: string,
  stderr?: string
): {
  diagnostics: CodeDiagnostic[];
  callStack: CallFrame[];
} {
  const diagnostics: CodeDiagnostic[] = [];
  const callStack: CallFrame[] = [];

  if (compileError) {
    const gccRegex = /^[^:\n]+:(\d+):(?:(\d+):)?\s*(fatal error|error|warning|note):\s*(.+)$/gm;
    let m: RegExpExecArray | null;
    while ((m = gccRegex.exec(compileError)) !== null) {
      const sev = m[3];
      if (sev === 'note') continue;
      diagnostics.push({
        line: Number(m[1]),
        column: m[2] ? Number(m[2]) : undefined,
        severity: sev === 'warning' ? 'warning' : 'error',
        message: m[4].trim(),
      });
    }
  }

  if (stderr) {
    // Python Traceback frames
    const pyLines = stderr.split(/\r?\n/);
    for (let i = 0; i < pyLines.length; i++) {
      const frameMatch = pyLines[i].match(
        /^\s*File\s+"([^"]+)",\s+line\s+(\d+)(?:,\s+in\s+(.+))?$/
      );
      if (frameMatch) {
        const nextLine = pyLines[i + 1]?.trim();
        callStack.push({
          index: callStack.length,
          file: frameMatch[1].split('/').pop() ?? frameMatch[1],
          line: Number(frameMatch[2]),
          fn: frameMatch[3]?.trim() || '<module>',
          snippet: nextLine && !nextLine.startsWith('File "') ? nextLine : undefined,
        });
      }
    }

    // Python SyntaxError / final exception line
    const pyErrLine = pyLines.findLast((l) =>
      /^(SyntaxError|IndentationError|NameError|TypeError|ValueError|IndexError|KeyError|ZeroDivisionError|AttributeError|RuntimeError|ModuleNotFoundError|ImportError):/.test(
        l.trim()
      )
    );
    if (pyErrLine) {
      const lastFrame = callStack[callStack.length - 1];
      diagnostics.push({
        line: lastFrame?.line,
        severity: 'error',
        message: pyErrLine.trim(),
      });
    }

    // ASan / UBSan C/C++ stack frames: "#0 0x... in fn /path/main.cpp:12:5"
    const asanRegex = /^\s*#(\d+)\s+0x[0-9a-fA-F]+\s+in\s+([^\s(]+).*?\s([^\s:]+):(\d+)(?::(\d+))?/gm;
    let asanMatch: RegExpExecArray | null;
    while ((asanMatch = asanRegex.exec(stderr)) !== null) {
      callStack.push({
        index: Number(asanMatch[1]),
        fn: asanMatch[2],
        file: asanMatch[3].split('/').pop() ?? asanMatch[3],
        line: Number(asanMatch[4]),
        column: asanMatch[5] ? Number(asanMatch[5]) : undefined,
      });
    }

    // UBSan runtime error line: "main.cpp:10:5: runtime error: ..."
    const ubsanRegex = /^[^:\n]+:(\d+):(\d+):\s*runtime error:\s*(.+)$/gm;
    let ubMatch: RegExpExecArray | null;
    while ((ubMatch = ubsanRegex.exec(stderr)) !== null) {
      diagnostics.push({
        line: Number(ubMatch[1]),
        column: Number(ubMatch[2]),
        severity: 'error',
        message: ubMatch[3].trim(),
      });
    }

    // Node.js / JS stack frames: "at fn (file:line:col)" or "at file:line:col"
    if (language === 'javascript' || language === 'js') {
      const jsFrameRegex = /^\s*at\s+(?:([^\s(]+)\s+\()?([^():\n]+):(\d+):(\d+)\)?$/gm;
      let jsMatch: RegExpExecArray | null;
      while ((jsMatch = jsFrameRegex.exec(stderr)) !== null) {
        const file = jsMatch[2].split('/').pop() ?? jsMatch[2];
        if (file.startsWith('node:')) continue;
        callStack.push({
          index: callStack.length,
          fn: jsMatch[1] || '<anonymous>',
          file,
          line: Number(jsMatch[3]),
          column: Number(jsMatch[4]),
        });
      }
    }
  }

  return {
    diagnostics: diagnostics.slice(0, 20),
    callStack: callStack.slice(0, 20),
  };
}
