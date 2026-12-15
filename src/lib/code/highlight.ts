export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'type'
  | 'string'
  | 'number'
  | 'comment'
  | 'func';

export interface CodeToken {
  kind: TokenKind;
  text: string;
}

const KEYWORDS_BY_LANG: Record<string, Set<string>> = {
  cpp: new Set([
    'alignas', 'alignof', 'and', 'asm', 'auto', 'break', 'case', 'catch',
    'class', 'concept', 'const', 'consteval', 'constexpr', 'constinit',
    'continue', 'co_await', 'co_return', 'co_yield', 'decltype', 'default',
    'delete', 'do', 'else', 'enum', 'explicit', 'export', 'extern', 'false',
    'for', 'friend', 'goto', 'if', 'inline', 'mutable', 'namespace', 'new',
    'noexcept', 'nullptr', 'operator', 'or', 'private', 'protected', 'public',
    'register', 'requires', 'return', 'sizeof', 'static', 'static_assert',
    'struct', 'switch', 'template', 'this', 'throw', 'true', 'try', 'typedef',
    'typeid', 'typename', 'union', 'using', 'virtual', 'volatile', 'while',
    '#include', '#define', '#ifdef', '#ifndef', '#endif', '#pragma',
  ]),
  c: new Set([
    'auto', 'break', 'case', 'const', 'continue', 'default', 'do', 'else',
    'enum', 'extern', 'for', 'goto', 'if', 'inline', 'register', 'restrict',
    'return', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union',
    'volatile', 'while', 'NULL', '#include', '#define', '#ifdef', '#ifndef',
    '#endif', '#pragma',
  ]),
  python: new Set([
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
    'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
    'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
    'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  ]),
  js: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends',
    'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
    'let', 'new', 'null', 'of', 'return', 'static', 'super', 'switch', 'this',
    'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while',
    'yield',
  ]),
  css: new Set([
    '@media', '@import', '@keyframes', '@layer', '@theme', 'important',
    'from', 'to',
  ]),
  html: new Set([]),
};

const TYPE_WORDS = new Set([
  'int', 'long', 'short', 'char', 'float', 'double', 'bool', 'void', 'size_t',
  'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t', 'int32_t', 'int64_t',
  'string', 'vector', 'map', 'unordered_map', 'set', 'unordered_set', 'pair',
  'queue', 'stack', 'deque', 'std', 'cout', 'cin', 'endl', 'printf', 'scanf',
  'str', 'list', 'dict', 'tuple', 'set', 'range', 'len', 'print', 'input',
  'console', 'document', 'window', 'Array', 'Object', 'Promise', 'Map', 'Set',
]);

/**
 * Tokenizes code verbatim (concatenating all returned token.text values
 * equals the exact original input string, preserving every space and tab).
 */
export function tokenizeCodeVerbatim(
  code: string,
  language: string
): CodeToken[] {
  const lang = language.trim().toLowerCase();
  const normalizedLang =
    lang === 'c++' || lang === 'cc' || lang === 'cxx'
      ? 'cpp'
      : lang === 'py' || lang === 'python3'
        ? 'python'
        : lang === 'javascript' || lang === 'ts' || lang === 'typescript'
          ? 'js'
          : lang;

  const keywords = KEYWORDS_BY_LANG[normalizedLang] ?? KEYWORDS_BY_LANG.cpp;

  const tokens: CodeToken[] = [];
  let i = 0;
  const n = code.length;

  function push(kind: TokenKind, text: string) {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      tokens.push({ kind, text });
    }
  }

  while (i < n) {
    const ch = code[i];

    // Line comments (// or # in python)
    if (
      (ch === '/' && code[i + 1] === '/') ||
      (normalizedLang === 'python' && ch === '#')
    ) {
      let j = i;
      while (j < n && code[j] !== '\n') j += 1;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }

    // Block comments (/* ... */ or <!-- ... -->)
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const j = end === -1 ? n : end + 2;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }
    if (normalizedLang === 'html' && code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const j = end === -1 ? n : end + 3;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }

    // HTML tags
    if (normalizedLang === 'html' && ch === '<') {
      const match = /^<\/?[a-zA-Z0-9-]+/.exec(code.slice(i));
      if (match) {
        push('keyword', match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Strings ('...', "...", `...`)
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j += 1;
          break;
        }
        if (quote !== '`' && code[j] === '\n') break;
        j += 1;
      }
      push('string', code.slice(i, j));
      i = j;
      continue;
    }

    // Preprocessor directives (#include, #define, @media, etc.)
    if (
      (ch === '#' && (normalizedLang === 'c' || normalizedLang === 'cpp')) ||
      (ch === '@' && normalizedLang === 'css')
    ) {
      const match = /^[#@][a-zA-Z_][a-zA-Z0-9_-]*/.exec(code.slice(i));
      if (match) {
        push('keyword', match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      const match = /^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
        code.slice(i)
      );
      if (match) {
        push('number', match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Identifiers / Keywords / Types / Function calls
    if (/[a-zA-Z_]/.test(ch)) {
      const match = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(code.slice(i));
      if (match) {
        const word = match[0];
        const nextChar = code[i + word.length];
        if (keywords.has(word)) {
          push('keyword', word);
        } else if (TYPE_WORDS.has(word)) {
          push('type', word);
        } else if (nextChar === '(') {
          push('func', word);
        } else {
          push('plain', word);
        }
        i += word.length;
        continue;
      }
    }

    push('plain', ch);
    i += 1;
  }

  return tokens;
}
