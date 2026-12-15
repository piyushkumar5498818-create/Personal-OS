'use client';

import { useEffect, useState } from 'react';
import { Image as ImageIcon, Maximize2, Trash2, X } from 'lucide-react';
import { loadAttachmentObjectUrl } from '@/lib/attachments/image-sync';
import type { NoteAttachment } from '@/lib/types/item';

interface NoteAttachmentsStripProps {
  attachments: NoteAttachment[];
  onRemove: (attachmentId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  return `${Math.round(bytes / 1024)}KB`;
}

function AttachmentThumb({
  attachment,
  onOpen,
  onRemove,
}: {
  attachment: NoteAttachment;
  onOpen: (url: string, attachment: NoteAttachment) => void;
  onRemove: (id: string) => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    void loadAttachmentObjectUrl(attachment).then((url) => {
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      if (url) {
        createdUrl = url;
        setObjectUrl(url);
        setFailed(false);
      } else {
        setFailed(true);
      }
    });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attachment]);

  return (
    <div className="group relative flex w-36 shrink-0 flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="relative flex h-24 items-center justify-center overflow-hidden bg-[var(--bg-canvas)]">
        {objectUrl ? (
          <button
            type="button"
            onClick={() => onOpen(objectUrl, attachment)}
            className="h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-sage)]"
            title="Click to enlarge"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={objectUrl}
              alt="Pasted note attachment"
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
            {failed ? 'Offline / pending' : 'Loading...'}
          </span>
        )}

        <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100">
          {objectUrl ? (
            <button
              type="button"
              onClick={() => onOpen(objectUrl, attachment)}
              aria-label="Enlarge attachment"
              className="inline-flex h-6 w-6 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 text-[var(--ink-primary)]"
            >
              <Maximize2 className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(attachment.id)}
            aria-label="Remove attachment"
            className="inline-flex h-6 w-6 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 text-[var(--ink-muted)] hover:text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-3 w-3 stroke-[1.5]" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between px-2 py-1 font-mono text-[10px] text-[var(--ink-muted)]">
        <span>
          {attachment.width}x{attachment.height}
        </span>
        <span>{formatBytes(attachment.size_bytes)}</span>
      </div>
    </div>
  );
}

export function NoteAttachmentsStrip({
  attachments,
  onRemove,
}: NoteAttachmentsStripProps) {
  const [lightbox, setLightbox] = useState<{
    url: string;
    attachment: NoteAttachment;
  } | null>(null);

  if (attachments.length === 0) return null;

  return (
    <>
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
          <ImageIcon className="h-3 w-3 stroke-[1.5] text-[var(--accent-peach)]" />
          <span>Attachments ({attachments.length}) · Cmd+V to paste more</span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {attachments.map((attachment) => (
            <AttachmentThumb
              key={attachment.id}
              attachment={attachment}
              onOpen={(url, att) => setLightbox({ url, attachment: att })}
              onRemove={onRemove}
            />
          ))}
        </div>
      </div>

      {lightbox ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image attachment preview"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1815]/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] max-w-4xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-2 font-mono text-[11px] text-[var(--ink-muted)]">
              <span>
                {lightbox.attachment.width}x{lightbox.attachment.height} ·{' '}
                {formatBytes(lightbox.attachment.size_bytes)}
              </span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close image preview"
                className="inline-flex h-7 w-7 items-center justify-center border border-transparent text-[var(--ink-primary)] hover:border-[var(--border-hairline)]"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.url}
              alt="Full size note attachment"
              className="max-h-[80dvh] w-auto object-contain p-2"
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
