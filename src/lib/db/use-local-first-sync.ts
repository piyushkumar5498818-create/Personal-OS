'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { apiUrl } from '@/lib/api/base-url';
import {
  clearCachedCalendarEvents,
  listActiveFolders,
  listActiveItems,
} from '@/lib/db/indexeddb';
import {
  clearSyncCursors,
  pushPendingItems,
  subscribeToRemoteItems,
  syncWithSupabase,
  type SyncConnectionState,
} from '@/lib/db/sync';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import type { Folder, Item } from '@/lib/types/item';

interface UseLocalFirstSyncResult {
  user: User | null;
  authReady: boolean;
  syncState: SyncConnectionState;
  syncError: string | null;
  triggerPush: () => void;
  syncNow: (fullResync?: boolean) => void;
  signOut: () => Promise<void>;
}

export function useLocalFirstSync(
  onDataHydrated: (items: Item[], folders: Folder[]) => void
): UseLocalFirstSyncResult {
  const envConfigured = hasSupabaseEnv();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!envConfigured);
  const [syncState, setSyncState] = useState<SyncConnectionState>('offline');
  const [syncError, setSyncError] = useState<string | null>(null);

  const userIdRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);
  const rerunRef = useRef(false);

  const reloadFromIndexedDb = useCallback(
    async (uid: string | null) => {
      const [activeItems, activeFolders] = await Promise.all([
        listActiveItems(uid),
        listActiveFolders(uid),
      ]);
      onDataHydrated(activeItems, activeFolders);
    },
    [onDataHydrated]
  );

  const executeFullSync = useCallback(
    async (uid: string) => {
      if (!envConfigured) {
        setSyncState('offline');
        setSyncError(null);
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncState('offline');
        setSyncError(null);
        return;
      }

      if (inFlightRef.current) {
        rerunRef.current = true;
        return;
      }

      inFlightRef.current = true;
      setSyncState('syncing');

      try {
        let targetUid: string | null = uid;
        while (targetUid) {
          rerunRef.current = false;
          const result = await syncWithSupabase(targetUid);
          setSyncState(result.state);
          setSyncError(result.errorMessage);
          await reloadFromIndexedDb(targetUid);
          targetUid = rerunRef.current ? userIdRef.current : null;
        }
      } catch (err) {
        setSyncState('error');
        setSyncError(err instanceof Error ? err.message : 'Sync failed.');
      } finally {
        inFlightRef.current = false;
      }
    },
    [envConfigured, reloadFromIndexedDb]
  );

  const triggerPush = useCallback(() => {
    const uid = userIdRef.current;
    if (!uid || !envConfigured) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncState('offline');
      setSyncError(null);
      return;
    }

    if (inFlightRef.current) {
      rerunRef.current = true;
      return;
    }

    inFlightRef.current = true;
    setSyncState('syncing');

    void pushPendingItems(uid)
      .then(async (res) => {
        setSyncState(
          res.ok ? 'synced' : res.errorMessage ? 'error' : 'offline'
        );
        setSyncError(res.errorMessage ?? null);
        await reloadFromIndexedDb(uid);
      })
      .catch((err) => {
        setSyncState('error');
        setSyncError(err instanceof Error ? err.message : 'Push failed.');
      })
      .finally(() => {
        inFlightRef.current = false;
        if (rerunRef.current) {
          rerunRef.current = false;
          const nextUid = userIdRef.current;
          if (nextUid) {
            void executeFullSync(nextUid);
          }
        }
      });
  }, [envConfigured, executeFullSync, reloadFromIndexedDb]);

  const syncNow = useCallback(
    (fullResync = false) => {
      const uid = userIdRef.current;
      if (!uid) return;
      if (fullResync) {
        clearSyncCursors(uid);
      }
      void executeFullSync(uid);
    },
    [executeFullSync]
  );

  useEffect(() => {
    if (!envConfigured) {
      void reloadFromIndexedDb(null);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      userIdRef.current = sessionUser?.id ?? null;
      setUser(sessionUser);
      setAuthReady(true);
      void reloadFromIndexedDb(sessionUser?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      userIdRef.current = nextUser?.id ?? null;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSyncState('offline');
        setSyncError(null);
      }
      void reloadFromIndexedDb(nextUser?.id ?? null);
    });

    function processOAuthUrl(rawUrl: string) {
      void (async () => {
        try {
          const parsed = new URL(rawUrl);
          const code = parsed.searchParams.get('code');
          const tokenHash = parsed.searchParams.get('token_hash');
          const type = parsed.searchParams.get('type');

          if (code) {
            await supabase.auth.exchangeCodeForSession(code);
          } else if (tokenHash && type) {
            await supabase.auth.verifyOtp({
              type: type as 'email' | 'magiclink' | 'recovery' | 'invite' | 'email_change',
              token_hash: tokenHash,
            });
          }
        } catch (err) {
          setSyncState('error');
          setSyncError(
            err instanceof Error ? err.message : 'Unable to complete sign-in.'
          );
        }
      })();
    }

    function handleOAuthCallback(event: Event) {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      if (detail?.url) {
        processOAuthUrl(detail.url);
      }
    }

    const pendingWin = window as unknown as {
      __pendingOAuthCallbackUrl?: string;
    };
    if (pendingWin.__pendingOAuthCallbackUrl) {
      const pendingUrl = pendingWin.__pendingOAuthCallbackUrl;
      delete pendingWin.__pendingOAuthCallbackUrl;
      processOAuthUrl(pendingUrl);
    }

    window.addEventListener('personalos-oauth-callback', handleOAuthCallback);

    return () => {
      mounted = false;
      window.removeEventListener('personalos-oauth-callback', handleOAuthCallback);
      subscription.unsubscribe();
    };
  }, [envConfigured, reloadFromIndexedDb]);

  useEffect(() => {
    const uid = user?.id ?? null;
    if (!uid || !envConfigured) {
      return;
    }

    const initialSyncTimer = window.setTimeout(() => {
      void executeFullSync(uid);
    }, 0);

    const unsubscribeRealtime = subscribeToRemoteItems(uid, {
      onMergedChange: () => {
        void reloadFromIndexedDb(uid);
      },
      onStatusChange: (nextState) => {
        setSyncState((prev) =>
          prev === 'syncing' || prev === 'error' ? prev : nextState
        );
      },
    });

    function handleOnline() {
      if (!uid) return;
      void executeFullSync(uid);
    }

    function handleOffline() {
      setSyncState('offline');
      setSyncError(null);
    }

    function handleVisibility() {
      if (uid && document.visibilityState === 'visible' && navigator.onLine) {
        void executeFullSync(uid);
      }
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearTimeout(initialSyncTimer);
      unsubscribeRealtime();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user?.id, envConfigured, executeFullSync, reloadFromIndexedDb]);

  const signOut = useCallback(async () => {
    if (!envConfigured) return;
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    await fetch(apiUrl('/api/gcal/events?clearSession=1'), {
      method: 'DELETE',
    }).catch(() => undefined);
    await clearCachedCalendarEvents();
    userIdRef.current = null;
    setUser(null);
    setSyncState('offline');
    setSyncError(null);
  }, [envConfigured]);

  return {
    user,
    authReady,
    syncState: user && envConfigured ? syncState : 'offline',
    syncError: user && envConfigured ? syncError : null,
    triggerPush,
    syncNow,
    signOut,
  };
}
