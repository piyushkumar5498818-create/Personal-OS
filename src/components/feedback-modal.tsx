'use client';

import { useState } from 'react';
import { Check, Copy, MessageSquarePlus, Star, X } from 'lucide-react';
import { apiUrl } from '@/lib/api/base-url';
import { useAnimatedPresence } from '@/lib/ui/use-animated-presence';

interface FeedbackModalProps {
  open: boolean;
  userEmail?: string | null;
  onClose: () => void;
}

const LOCAL_FEEDBACK_KEY = 'knowted:tester-feedback-v1';

export function FeedbackModal({
  open,
  userEmail,
  onClose,
}: FeedbackModalProps) {
  const { mounted, closing } = useAnimatedPresence(open, 300);
  const [testerName, setTesterName] = useState('');
  const [platform, setPlatform] = useState<'Web' | 'macOS .dmg' | 'Android .apk'>('Web');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!mounted) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    const payload = {
      testerName: testerName.trim() || 'Tester',
      email: userEmail ?? '',
      platform,
      rating,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      const existingRaw = window.localStorage.getItem(LOCAL_FEEDBACK_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      window.localStorage.setItem(
        LOCAL_FEEDBACK_KEY,
        JSON.stringify([payload, ...existing].slice(0, 50))
      );
    } catch {
      // ignore storage errors
    }

    try {
      const res = await fetch(apiUrl('/api/feedback'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        stored?: string;
        error?: string;
      };
      if (!res.ok || data.error) {
        setError(data.error ?? 'Could not submit feedback.');
        return;
      }
      setSubmittedNote(
        data.stored === 'supabase'
          ? 'Thank you! Feedback saved to Knowted cloud database.'
          : 'Feedback saved! Use Copy Report below if you want to share it directly.'
      );
      setMessage('');
    } catch {
      setSubmittedNote('Feedback saved locally. Use Copy Report below to share it.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyReport() {
    const report = `[Knowted Tester Feedback]\nTester: ${testerName || 'Anonymous'}\nEmail: ${userEmail || 'N/A'}\nPlatform: ${platform}\nRating: ${rating}/5\nFeedback: ${message || '(submitted)'}`;
    void navigator.clipboard.writeText(report);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send Tester Feedback"
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1B1815]/75 px-4 ${
        closing ? 'pos-backdrop-out' : 'pos-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] ${
          closing ? 'pos-pop-out' : 'pos-pop-in'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-4 w-4 stroke-[1.5] text-[var(--accent-peach)]" />
            <h2 className="font-serif text-base font-medium text-[var(--ink-primary)]">
              Tester Feedback
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={testerName}
              onChange={(e) => setTesterName(e.target.value)}
              placeholder="Your name"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            <select
              value={platform}
              onChange={(e) =>
                setPlatform(e.target.value as 'Web' | 'macOS .dmg' | 'Android .apk')
              }
              aria-label="Platform"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
            >
              <option value="Web">Web</option>
              <option value="macOS .dmg">macOS .dmg</option>
              <option value="Android .apk">Android .apk</option>
            </select>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3 py-2">
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              Experience Rating
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`Rate ${n} out of 5`}
                  className="p-0.5"
                >
                  <Star
                    className={`h-4 w-4 ${
                      n <= rating
                        ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What worked well? Any bugs, lag, or confusing UI?"
            className="w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
          />

          {submittedNote ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--accent-sage)]/50 bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] text-[var(--accent-sage)]">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{submittedNote}</span>
            </div>
          ) : null}

          {error ? (
            <p className="font-mono text-[11px] text-[var(--accent-terracotta)]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-peach)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy Report'}</span>
            </button>

            <button
              type="submit"
              disabled={submitting || !message.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent-sage)] px-4 font-mono text-[11px] font-medium text-[var(--on-accent)] hover:opacity-90 disabled:opacity-40"
            >
              <span>{submitting ? 'Sending...' : 'Submit Feedback'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
