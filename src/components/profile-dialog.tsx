'use client';

import { useEffect, useState } from 'react';
import { Check, Download, Trash2 } from 'lucide-react';
import { Avatar, Button, Dialog } from '@/components/ui';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface UserProfile {
  id: string;
  handle: string;
  display_name: string | null;
  title: string | null;
  avatar_seed: string;
  is_public: boolean;
}

interface ProfileDialogProps {
  open: boolean;
  isSetup?: boolean;
  userId: string;
  profile: UserProfile | null;
  onSaved: (next: UserProfile) => void;
  onExportData?: () => void;
  onDeletedAccount?: () => void;
  onClose: () => void;
}

export function ProfileDialog({
  open,
  isSetup = false,
  userId,
  profile,
  onSaved,
  onExportData,
  onDeletedAccount,
  onClose,
}: ProfileDialogProps) {
  const [handle, setHandle] = useState(profile?.handle ?? '');
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [title, setTitle] = useState(profile?.title ?? '');
  const [isPublic, setIsPublic] = useState(profile?.is_public ?? false);
  const [avatarSeed] = useState(
    () => profile?.avatar_seed || userId.slice(0, 12)
  );
  const [handleStatus, setHandleStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const cleanHandle = handle.trim().toLowerCase();
  const isHandleInvalid =
    cleanHandle.length > 0 && !/^[a-z0-9_-]{2,32}$/.test(cleanHandle);

  useEffect(() => {
    if (!cleanHandle || isHandleInvalid) return;
    if (profile?.handle.toLowerCase() === cleanHandle) return;

    const timer = window.setTimeout(async () => {
      setHandleStatus('checking');
      try {
        const supabase = getSupabaseBrowserClient();
        const { data, error } = await supabase
          .from('profiles')
          .select('id')
          .ilike('handle', cleanHandle)
          .limit(1);
        if (error) {
          setHandleStatus('available');
          return;
        }
        const taken = Boolean(data && data.length > 0 && data[0].id !== userId);
        setHandleStatus(taken ? 'taken' : 'available');
      } catch {
        setHandleStatus('available');
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [cleanHandle, isHandleInvalid, profile?.handle, userId]);

  async function saveProfile(nextHandle: string) {
    setSaving(true);
    setErrorMsg(null);
    const cleanHandle = nextHandle.trim().toLowerCase();
    const nextProfile: UserProfile = {
      id: userId,
      handle: cleanHandle,
      display_name: displayName.trim() || null,
      title: title.trim() || null,
      avatar_seed: avatarSeed,
      is_public: isPublic,
    };

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from('profiles').upsert(nextProfile);
      if (error) {
        if (error.code === '23505') {
          setErrorMsg('That handle is already taken. Try another one.');
          setSaving(false);
          return;
        }
        // Fallback locally if profiles table isn't migrated yet
        window.localStorage.setItem(
          `knowted:profile:${userId}`,
          JSON.stringify(nextProfile)
        );
      } else {
        window.localStorage.setItem(
          `knowted:profile:${userId}`,
          JSON.stringify(nextProfile)
        );
      }
      onSaved(nextProfile);
      onClose();
    } catch {
      setErrorMsg('Could not save profile right now. Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(payload.error || 'Could not delete account.');
        setDeleting(false);
        return;
      }
      onDeletedAccount?.();
      onClose();
    } catch {
      setErrorMsg('Network error while deleting account.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isSetup ? 'Set up your profile' : 'Profile & Privacy'}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (handleStatus === 'taken' || isHandleInvalid) return;
          void saveProfile(handle || `knowted-${userId.slice(0, 6)}`);
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
          <Avatar
            seed={avatarSeed}
            label={displayName || handle || 'Knowted'}
            size={40}
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium text-[var(--text)]">
              {displayName.trim() || 'Private profile'}
            </p>
            <p className="truncate font-mono text-[12px] text-[var(--text-muted)]">
              @{handle.trim().toLowerCase() || `knowted-${userId.slice(0, 6)}`}
            </p>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[12px] text-[var(--text-muted)]">
            Handle (unique, lowercase)
          </span>
          <input
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder={`knowted-${userId.slice(0, 6)}`}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-[13px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
          {handleStatus === 'checking' ? (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              Checking availability...
            </span>
          ) : handleStatus === 'available' ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--success)]">
              <Check className="h-3 w-3" /> Available
            </span>
          ) : handleStatus === 'taken' ? (
            <span className="font-mono text-[11px] text-[var(--danger)]">
              Handle already taken
            </span>
          ) : isHandleInvalid ? (
            <span className="font-mono text-[11px] text-[var(--danger)]">
              Use 2-32 letters, numbers, _ or -
            </span>
          ) : null}
        </label>

        <label className="block space-y-1">
          <span className="font-mono text-[12px] text-[var(--text-muted)]">
            Display name (optional)
          </span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Piyush"
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
        </label>

        {!isSetup ? (
          <label className="block space-y-1">
            <span className="font-mono text-[12px] text-[var(--text-muted)]">
              Title (optional)
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="CS Student"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
        ) : null}

        <label className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
          <div>
            <p className="text-[13px] font-medium text-[var(--text)]">
              Public profile
            </p>
            <p className="text-[12px] text-[var(--text-muted)]">
              Private by default. Only handle, name, avatar, and title are shown.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-strong)]"
          />
        </label>

        {errorMsg ? (
          <p role="alert" className="font-mono text-[12px] text-[var(--danger)]">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {isSetup ? (
            <Button
              variant="ghost"
              size="md"
              onClick={() =>
                void saveProfile(`knowted-${userId.slice(0, 6)}`)
              }
              disabled={saving}
            >
              Skip for now
            </Button>
          ) : (
            <div />
          )}
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={saving || handleStatus === 'taken' || isHandleInvalid}
          >
            {saving ? 'Saving...' : 'Save profile'}
          </Button>
        </div>

        {!isSetup ? (
          <div className="space-y-2 border-t border-[var(--border)] pt-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Your Data
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {onExportData ? (
                <Button variant="secondary" size="sm" onClick={onExportData}>
                  <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Download my data (JSON)</span>
                </Button>
              ) : null}
              {!confirmDelete ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Delete my account</span>
                </Button>
              ) : (
                <div className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--danger)]/50 bg-[var(--bg-surface)] p-2.5">
                  <span className="text-[12px] text-[var(--danger)]">
                    Permanently delete profile, notes, and account?
                  </span>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={deleting}
                      onClick={() => void handleDeleteAccount()}
                    >
                      {deleting ? 'Deleting...' : 'Confirm delete'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}
