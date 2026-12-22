'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { Button, Tabs } from '@/components/ui';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        router.replace('/');
      }
    });
  }, [router]);

  async function handleSubmit(mode: 'signin' | 'signup') {
    if (!email.trim()) {
      setErrorMsg('Enter your email address.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const supabase = getSupabaseBrowserClient();
      if (authTab === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg('Check your inbox for your sign-in link.');
        }
        return;
      }

      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }

      const { error } =
        mode === 'signup'
          ? await supabase.auth.signUp({ email: email.trim(), password })
          : await supabase.auth.signInWithPassword({
              email: email.trim(),
              password,
            });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSucceeded(true);
      window.setTimeout(() => {
        router.push('/');
      }, 320);
    } catch {
      setErrorMsg('Unable to reach authentication service.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) setErrorMsg(error.message);
    } catch {
      setErrorMsg('Could not start Google sign-in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text)]">
      <div className="kt-menu-enter w-full max-w-sm rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="font-serif text-[28px] font-medium leading-tight text-[var(--text)]">
              Knowted
            </h1>
            <p className="mt-1 text-[14px] text-[var(--text-muted)]">
              Sign in to sync across devices
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] px-2.5 font-mono text-[12px] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Back</span>
          </Link>
        </div>

        <Tabs
          aria-label="Sign in method"
          value={authTab}
          onChange={setAuthTab}
          options={[
            { id: 'password', label: 'Email & Password' },
            { id: 'magic', label: 'Magic Link' },
          ]}
          className="mb-4 w-full"
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit('signin');
          }}
          className="space-y-3"
        >
          <label className="block space-y-1">
            <span className="font-mono text-[12px] text-[var(--text-muted)]">
              Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-[14px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          {authTab === 'password' ? (
            <label className="block space-y-1">
              <span className="font-mono text-[12px] text-[var(--text-muted)]">
                Password
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-[14px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
          ) : null}

          {errorMsg ? (
            <p role="alert" className="font-mono text-[12px] text-[var(--danger)]">
              {errorMsg}
            </p>
          ) : null}
          {infoMsg ? (
            <p role="status" className="font-mono text-[12px] text-[var(--success)]">
              {infoMsg}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 pt-1">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading || succeeded}
              className="w-full"
            >
              {succeeded ? (
                <>
                  <Check className="h-4 w-4 stroke-[2]" />
                  <span>Signed in</span>
                </>
              ) : loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                  <span>Working...</span>
                </>
              ) : authTab === 'magic' ? (
                <span>Send magic link</span>
              ) : (
                <span>Sign in</span>
              )}
            </Button>

            {authTab === 'password' ? (
              <Button
                variant="secondary"
                size="md"
                disabled={loading || succeeded}
                onClick={() => void handleSubmit('signup')}
                className="w-full"
              >
                Create account
              </Button>
            ) : null}
          </div>
        </form>

        <div className="my-4 border-t border-[var(--border)]" />

        <Button
          variant="secondary"
          size="lg"
          disabled={loading || succeeded}
          onClick={() => void handleGoogleSignIn()}
          className="w-full"
        >
          Continue with Google
        </Button>

        <Button
          variant="ghost"
          size="md"
          onClick={() => {
            window.localStorage.setItem('knowted:local-mode', '1');
            router.push('/');
          }}
          className="mt-2 w-full"
        >
          Continue offline (Local only)
        </Button>
      </div>
    </main>
  );
}
