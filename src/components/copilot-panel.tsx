'use client';

import { Fragment, memo, useMemo, useState } from 'react';
import { Check, CornerDownLeft, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { apiUrl } from '@/lib/api/base-url';
import {
  computeWorkspaceStats,
  detectNoteLanguage,
} from '@/lib/analytics/workspace-stats';
import type { Folder, Item } from '@/lib/types/item';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedBody?: string;
  targetNoteId?: string;
  applied?: boolean;
}

interface CopilotPanelProps {
  items: Item[];
  folders: Folder[];
  activeNote: Item | null;
  onApplyNoteBody: (noteId: string, nextBody: string) => void;
}

function renderInlineMarkdown(text: string) {
  // Clean up simple inline LaTeX wrappers like $O(N)$ or $10^5$ so raw $ signs don't clutter prose
  const cleaned = text.replace(/\$([^$\n]{1,40})\$/g, '`$1`');
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ink-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-peach)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function FormattedCopilotText({ text }: { text: string }) {
  // Split fenced code blocks first
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang =
            firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return (
            <div
              key={segIdx}
              className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              {lang ? (
                <div className="border-b border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {lang}
                </div>
              ) : null}
              <pre className="overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed text-[var(--ink-primary)]">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split(/\r?\n/);
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((rawLine, lineIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={lineIdx} className="h-1" />;

              const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
              if (headingMatch) {
                return (
                  <p
                    key={lineIdx}
                    className="pt-1 font-serif text-[13px] font-semibold text-[var(--accent-gold)]"
                  >
                    {renderInlineMarkdown(headingMatch[2])}
                  </p>
                );
              }

              const bulletMatch = line.match(/^[-*]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-sage)]" />
                    <span className="min-w-0 flex-1">
                      {renderInlineMarkdown(bulletMatch[1])}
                    </span>
                  </div>
                );
              }

              const numMatch = line.match(/^(\d+)\.\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="shrink-0 font-mono text-[11px] text-[var(--accent-peach)]">
                      {numMatch[1]}.
                    </span>
                    <span className="min-w-0 flex-1">
                      {renderInlineMarkdown(numMatch[2])}
                    </span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

const QUICK_PROMPTS = [
  { label: 'Explain Code', prompt: 'Explain what this code/note does step by step.' },
  { label: 'Fix Errors', prompt: 'Find and fix any syntax, compile, or logic errors in this note.' },
  { label: 'Add Comments', prompt: 'Add concise, helpful comments to the code in this note.' },
  { label: 'Summarize', prompt: 'Summarize the key takeaways from this note and my workspace.' },
] as const;

export const CopilotPanel = memo(function CopilotPanel({
  items,
  folders,
  activeNote,
  onApplyNoteBody,
}: CopilotPanelProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(
    () => computeWorkspaceStats(items, folders),
    [items, folders]
  );

  const activeNoteMeta = useMemo(() => {
    if (!activeNote) return null;
    const { key, codeLines } = detectNoteLanguage(activeNote);
    const totalLines = activeNote.body ? activeNote.body.split(/\r?\n/).length : 0;
    return {
      language: key,
      lines: codeLines || totalLines,
    };
  }, [activeNote]);

  const workspaceSummary = useMemo(() => {
    const topLangs = stats.languages
      .slice(0, 4)
      .map((l) => `${l.label}: ${l.count}`)
      .join(', ');
    return `${stats.totalNotes} notes, ${stats.totalFolders} folders, ${stats.totalLinesOfCode} lines of code (${topLangs || 'none'})`;
  }, [stats]);

  async function sendPrompt(rawPrompt: string) {
    const trimmed = rawPrompt.trim();
    if (!trimmed || loading) return;

    const userMsg: CopilotMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/ai/copilot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          activeNote: activeNote
            ? {
                id: activeNote.id,
                title: activeNote.title || 'Untitled note',
                body: activeNote.body,
                language: activeNoteMeta?.language ?? 'markdown',
              }
            : null,
          workspaceSummary,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        proposedBody?: string;
        error?: string;
      };

      if (!res.ok || data.error) {
        setError(data.error ?? `Copilot error (HTTP ${res.status}).`);
        return;
      }

      const assistantMsg: CopilotMessage = {
        id: `a-${crypto.randomUUID()}`,
        role: 'assistant',
        text: data.reply ?? 'Done.',
        proposedBody: data.proposedBody,
        targetNoteId: activeNote?.id,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Gemini Copilot.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApplyEdit(msg: CopilotMessage) {
    if (!msg.proposedBody || !msg.targetNoteId) return;
    onApplyNoteBody(msg.targetNoteId, msg.proposedBody);
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, applied: true } : m))
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]">
      {/* Live dynamic stats & active note context pill */}
      <div className="shrink-0 border-b border-[var(--border-hairline)] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-[var(--accent-gold)]" />
            <span className="font-serif text-sm font-medium text-[var(--ink-primary)]">
              Gemini AI
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">
              {stats.totalNotes} notes · {stats.totalLinesOfCode} LOC
            </span>
          </div>
          {messages.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
              title="Clear chat"
              aria-label="Clear Gemini AI chat"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <Trash2 className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          {activeNote ? (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[var(--ink-primary)]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-sage)]" />
              <span className="truncate">{activeNote.title || 'Untitled'}</span>
              <span className="shrink-0 text-[var(--ink-muted)]">
                {activeNoteMeta?.language} · {activeNoteMeta?.lines}L
              </span>
            </span>
          ) : (
            <span className="text-[var(--ink-muted)]">
              Open a note to explain, summarize, or edit code.
            </span>
          )}
          {stats.languages.slice(0, 2).map((l) => (
            <span
              key={l.key}
              className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--ink-muted)]"
            >
              {l.label} {l.count}
            </span>
          ))}
        </div>
      </div>

      {/* Quick action pills */}
      <div className="flex shrink-0 flex-wrap gap-1.5 px-3 py-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => void sendPrompt(q.prompt)}
            className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-2.5 py-1 font-mono text-[10px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Conversational stream */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {messages.length === 0 && !error ? (
          <div className="pt-4 text-center">
            <Sparkles className="mx-auto h-5 w-5 stroke-[1.5] text-[var(--accent-gold)] opacity-80" />
            <p className="mt-2 font-sans text-xs leading-relaxed text-[var(--ink-muted)]">
              Ask anything about the open note, fix compiler errors, or request a direct code rewrite.
            </p>
          </div>
        ) : null}

        {messages.map((msg) =>
          msg.role === 'user' ? (
            <div key={msg.id} className="pos-msg-in flex justify-end">
              <div className="max-w-[88%] rounded-sm bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)]">
                {msg.text}
              </div>
            </div>
          ) : (
            <div
              key={msg.id}
              className="pos-msg-in border-l-2 border-[var(--accent-gold)]/70 pl-3 text-xs text-[var(--ink-primary)]"
            >
              <FormattedCopilotText text={msg.text} />

              {msg.proposedBody ? (
                <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-[10px]">
                    <span className="text-[var(--accent-peach)]">
                      Suggested Edit
                    </span>
                    <button
                      type="button"
                      disabled={msg.applied}
                      onClick={() => handleApplyEdit(msg)}
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        msg.applied
                          ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                          : 'border-[var(--accent-sage)] text-[var(--accent-sage)] hover:bg-[var(--accent-sage)] hover:text-[var(--on-accent)]'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[1.5]" />
                      <span>{msg.applied ? 'Applied' : 'Apply to Note'}</span>
                    </button>
                  </div>
                  <pre className="max-h-44 overflow-auto p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre text-[var(--ink-primary)]">
                    {msg.proposedBody}
                  </pre>
                </div>
              ) : null}
            </div>
          )
        )}

        {loading ? (
          <div className="pos-msg-in flex items-center gap-2 border-l-2 border-[var(--accent-gold)]/50 pl-3 font-mono text-[11px] text-[var(--accent-gold)]">
            <RefreshCw className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
            <span>Thinking...</span>
          </div>
        ) : null}

        {error ? (
          <div className="border-l-2 border-[var(--accent-terracotta)] pl-3 font-mono text-[11px] text-[var(--accent-terracotta)]">
            {error}
          </div>
        ) : null}
      </div>

      {/* Prompt composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 p-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Gemini AI or request an edit..."
          aria-label="Ask Gemini AI"
          className="h-8 min-w-0 flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send to Gemini AI"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <CornerDownLeft className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
      </form>
    </div>
  );
});
