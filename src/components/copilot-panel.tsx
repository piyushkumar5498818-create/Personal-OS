'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Copy, Loader2, Send, Sparkles, X } from 'lucide-react';
import { Button, IconButton, Tabs } from '@/components/ui';
import { apiUrl } from '@/lib/api/base-url';
import { computeLineDiff } from '@/lib/ai/line-diff';

export type AiTargetScope = 'selection' | 'code-block' | 'whole-note';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedBody?: string;
  errorType?: 'auth' | 'busy' | 'quota' | 'generic';
  retryPrompt?: string;
}

interface CopilotPanelProps {
  noteId: string;
  noteTitle: string;
  languageLabel: string;
  targetScope: AiTargetScope;
  hasSelection: boolean;
  hasCodeBlock: boolean;
  targetText: string;
  onChangeScope: (scope: AiTargetScope) => void;
  onApplyProposed: (proposedBody: string) => void;
  onClose: () => void;
}

export const CopilotPanel = memo(function CopilotPanel({
  noteId,
  noteTitle,
  languageLabel,
  targetScope,
  hasSelection,
  hasCodeBlock,
  targetText,
  onChangeScope,
  onApplyProposed,
  onClose,
}: CopilotPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingProposed, setPendingProposed] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const lineCount = useMemo(
    () => (targetText ? targetText.split(/\r?\n/).length : 0),
    [targetText]
  );

  const diffResult = useMemo(() => {
    if (pendingProposed === null) return null;
    return computeLineDiff(targetText, pendingProposed);
  }, [pendingProposed, targetText]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, pendingProposed]);

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setPendingProposed(null);
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/ai/copilot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          targetScope,
          activeNote: {
            id: noteId,
            title: noteTitle || 'Untitled',
            body: targetText,
            language: languageLabel,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        proposedBody?: string;
        error?: string;
      };

      if (!res.ok) {
        const errorType: ChatMessage['errorType'] =
          res.status === 401
            ? 'auth'
            : res.status === 429 &&
                (data.error ?? '').toLowerCase().includes('quota')
              ? 'quota'
              : res.status === 429
                ? 'busy'
                : 'generic';

        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'AI request failed.',
            errorType,
            retryPrompt: trimmed,
          },
        ]);
        return;
      }

      const replyText = data.reply?.trim() || 'Done.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          proposedBody: data.proposedBody,
        },
      ]);

      if (data.proposedBody) {
        setPendingProposed(data.proposedBody);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Network error reaching AI.',
          errorType: 'busy',
          retryPrompt: trimmed,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const scopeLabel =
    targetScope === 'selection'
      ? 'selection'
      : targetScope === 'code-block'
        ? 'code block'
        : 'whole note';

  return (
    <aside
      aria-label="Ask AI panel"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      className="flex h-full min-h-0 flex-col border-l border-[var(--border)] bg-[var(--bg-surface)]"
    >
      {/* One-line header + scope selector */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2">
        <div className="flex items-center gap-1.5 font-mono text-[12px] text-[var(--text)]">
          <Sparkles className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent)]" />
          <span>Ask AI</span>
        </div>
        <IconButton
          aria-label="Close Ask AI panel"
          title="Close (Esc)"
          onClick={onClose}
        >
          <X className="h-3.5 w-3.5 stroke-[1.5]" />
        </IconButton>
      </div>

      {/* Scope segmented control + 1-line context disclosure */}
      <div className="space-y-1.5 border-b border-[var(--border)] px-3 py-2">
        <Tabs
          aria-label="AI target scope"
          value={targetScope}
          onChange={(next) => {
            if (next === 'selection' && !hasSelection) return;
            if (next === 'code-block' && !hasCodeBlock) return;
            onChangeScope(next);
          }}
          options={[
            { id: 'selection', label: hasSelection ? 'Selection' : 'Selection (none)' },
            { id: 'code-block', label: hasCodeBlock ? 'Code block' : 'Block (none)' },
            { id: 'whole-note', label: 'Whole note' },
          ]}
          className="w-full"
        />
        <p className="font-mono text-[11px] leading-relaxed text-[var(--text-muted)]">
          Sending: {scopeLabel}, {lineCount} lines · {languageLabel}. Your note text is sent to Google Gemini.
        </p>
      </div>

      {/* 3 Quick Action Buttons */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] px-3 py-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => void sendPrompt('Explain this clearly and concisely.')}
        >
          Explain
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() =>
            void sendPrompt('Fix any bugs or errors and return the corrected code.')
          }
        >
          Fix errors
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() =>
            void sendPrompt('Add concise, helpful comments to this code.')
          }
        >
          Add comments
        </Button>
      </div>

      {/* Message List (Polite Live Region) */}
      <div
        ref={scrollRef}
        aria-live="polite"
        className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3"
      >
        {messages.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">
            Ask a question or pick an action above. Edits always show a diff before applying.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-[var(--radius-sm)] border p-2.5 text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-4 border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text)]'
                  : msg.errorType
                    ? 'mr-2 border-[var(--danger)]/50 bg-[var(--bg-canvas)] text-[var(--danger)]'
                    : 'mr-2 border-[var(--border)] bg-[var(--bg-raised)] text-[var(--text)]'
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              {msg.errorType === 'auth' ? (
                <div className="mt-2">
                  <Link
                    href="/login"
                    className="inline-flex min-h-[28px] items-center rounded-[var(--radius-sm)] border border-[var(--accent)] px-2.5 font-mono text-[11px] text-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  >
                    Sign in
                  </Link>
                </div>
              ) : null}
              {msg.errorType === 'busy' && msg.retryPrompt ? (
                <div className="mt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void sendPrompt(msg.retryPrompt!)}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}

        {loading ? (
          <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
            <span>Thinking...</span>
          </div>
        ) : null}

        {/* Safe Diff Preview */}
        {pendingProposed !== null && diffResult ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/60 bg-[var(--bg-canvas)] p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-[var(--text)]">
                Proposed changes (+{diffResult.addedCount} / -
                {diffResult.removedCount})
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPendingProposed(null)}
                >
                  Discard
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onApplyProposed(pendingProposed);
                    setPendingProposed(null);
                  }}
                >
                  Apply
                </Button>
              </div>
            </div>

            {diffResult.tooLarge ? (
              <div className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-2.5 text-[12px] text-[var(--text-muted)]">
                <p>Large change: apply the full body or copy the text.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void navigator.clipboard.writeText(pendingProposed)
                  }
                >
                  <Copy className="h-3 w-3 stroke-[1.5]" />
                  <span>Copy proposed text</span>
                </Button>
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] font-mono text-[11px]">
                {diffResult.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-2 px-2 py-0.5 ${
                      line.type === 'add'
                        ? 'bg-[var(--success)]/10 text-[var(--success)]'
                        : line.type === 'remove'
                          ? 'bg-[var(--danger)]/10 text-[var(--danger)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="sr-only">
                      {line.type === 'add'
                        ? 'Added'
                        : line.type === 'remove'
                          ? 'Removed'
                          : 'Context'}
                    </span>
                    <span aria-hidden="true" className="w-3 shrink-0 select-none">
                      {line.type === 'add'
                        ? '+'
                        : line.type === 'remove'
                          ? '-'
                          : ' '}
                    </span>
                    <span className="whitespace-pre-wrap break-all">
                      {line.text || ' '}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Single Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t border-[var(--border)] p-2.5"
      >
        <div className="flex items-end gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] p-1.5 focus-within:border-[var(--accent)]">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder="Ask AI... (⌘/Ctrl+Enter)"
            aria-label="Ask AI prompt"
            className="min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <IconButton
            type="submit"
            variant="primary"
            size="sm"
            disabled={loading || !input.trim()}
            aria-label="Send AI prompt"
            title="Send (Cmd/Ctrl+Enter)"
          >
            <Send className="h-3.5 w-3.5 stroke-[1.5]" />
          </IconButton>
        </div>
      </form>
    </aside>
  );
});
