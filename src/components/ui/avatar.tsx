'use client';

const AVATAR_PALETTE = [
  ['#566947', '#F6F2E9'],
  ['#9E522B', '#F6F2E9'],
  ['#3B5266', '#F2EFE9'],
  ['#6B4E71', '#F2EFE9'],
  ['#7D6333', '#F6F2E9'],
  ['#3F6A5E', '#F2EFE9'],
] as const;

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface AvatarProps {
  seed: string;
  label?: string;
  size?: number;
  className?: string;
}

export function Avatar({
  seed,
  label = 'User',
  size = 28,
  className = '',
}: AvatarProps) {
  const hash = hashSeed(seed || label);
  const [bg, fg] = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  const initials = label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'K';

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, backgroundColor: bg, color: fg }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] font-mono text-[11px] font-semibold ${className}`}
    >
      {initials}
    </span>
  );
}
