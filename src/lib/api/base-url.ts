const FALLBACK_CLOUD_ORIGIN = 'https://personal-os-ivory-alpha.vercel.app';

/**
 * Returns the base origin for API calls.
 * - On localhost / Vercel web, returns '' (same-origin relative paths).
 * - Inside Tauri / Capacitor static shells, returns NEXT_PUBLIC_API_BASE_URL or the Vercel production URL.
 */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    const isNativeShell =
      protocol === 'capacitor:' ||
      protocol === 'tauri:' ||
      protocol === 'file:' ||
      hostname === 'tauri.localhost';

    if (isNativeShell) {
      return FALLBACK_CLOUD_ORIGIN;
    }
  }

  return '';
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}
