'use client';

import { useState } from 'react';
import { Check, Copy, Star } from 'lucide-react';
import { Button, Dialog } from '@/components/ui';
import { apiUrl } from '@/lib/api/base-url';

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
  const [testerName, setTesterName] = useState('');
  const [platform, setPlatform] = useState<'Web' | 'macOS .dmg' | 'Android .apk'>('Web');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <Dialog open={open} onClose={onClose} title="Tester Feedback">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={testerName}
            onChange={(e) => setTesterName(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <select
            value={platform}
            onChange={(e) =>
              setPlatform(e.target.value as 'Web' | 'macOS .dmg' | 'Android .apk')
            }
            aria-label="Platform"
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 font-mono text-[12px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="Web">Web</option>
            <option value="macOS .dmg">macOS .dmg</option>
            <option value="Android .apk">Android .apk</option>
          </select>
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
          <span className="font-mono text-[12px] text-[var(--text-muted)]">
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
                      ? 'fill-[var(--warning)] text-[var(--warning)]'
                      : 'text-[var(--text-muted)]'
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
          aria-label="Feedback message"
          className="w-full resize-none rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-3 text-[13px] leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />

        {submittedNote ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--success)]/50 bg-[var(--bg-surface)] px-3 py-2 font-mono text-[12px] text-[var(--success)]"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{submittedNote}</span>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="font-mono text-[12px] text-[var(--danger)]">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-1">
          <Button variant="secondary" size="md" onClick={handleCopyReport}>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Copy Report'}</span>
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || !message.trim()}
          >
            {submitting ? 'Sending...' : 'Submit Feedback'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
