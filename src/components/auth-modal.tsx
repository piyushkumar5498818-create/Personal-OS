'use client';

import { useState } from 'react';
import { Calendar, Check, Mail, X } from 'lucide-react';
import { startGoogleCalendarOAuth } from '@/lib/gcal/oauth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface AuthModalProps {
  onClose: () => void;
}

export function AuthModal({ onClose }: AuthModalProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleMagicLinkSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setErrorMessage(null);
    setMagicLinkSent(false);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setMagicLinkSent(true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send magic link.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setOauthLoading(true);
    setErrorMessage(null);

    try {
      await startGoogleCalendarOAuth();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start Google sign-in.'
      );
      setOauthLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Personal OS"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1815]/75 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
          <div>
            <h2 className="font-serif text-base font-medium text-[var(--ink-primary)]">
              Sign in for Cloud Sync
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
              Single-user Supabase sync + offline queue
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="inline-flex h-8 w-8 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <form onSubmit={handleMagicLinkSubmit} className="space-y-2.5">
            <label
              htmlFor="magic-link-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Email Magic Link
            </label>
            <input
              id="magic-link-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-10 w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !email.trim()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
            >
              <Mail className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{submitting ? 'Sending link...' : 'Send Magic Link'}</span>
            </button>
          </form>

          {magicLinkSent ? (
            <div className="flex items-start gap-2 border border-[var(--accent-sage)]/50 bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-primary)]">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[var(--accent-sage)]" />
              <span>
                Magic link sent to{' '}
                <span className="font-mono">{email.trim()}</span>. Open it on
                this device to finish signing in.
              </span>
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-[var(--border-hairline)]" />
            <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              or
            </span>
            <div className="h-px flex-1 bg-[var(--border-hairline)]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={oauthLoading}
            className="inline-flex h-10 w-full items-center justify-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-sage)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <Calendar className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-peach)]" />
            <span>
              {oauthLoading
                ? 'Redirecting to Google...'
                : 'Continue with Google + Calendar'}
            </span>
          </button>

          <p className="font-mono text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Google sign-in requests{' '}
            <span className="text-[var(--ink-primary)]">calendar.events</span>{' '}
            offline access for Agenda sync.
          </p>

          {errorMessage ? (
            <div className="border border-[var(--accent-terracotta)]/60 bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)]">
              {errorMessage}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
