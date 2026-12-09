import clsx from 'clsx';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';
import { resolveApiUrl } from '@/lib/platform/api-url';

function withCacheBust(url: string, cacheKey: string | number): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}v=${encodeURIComponent(String(cacheKey))}`;
}

async function fetchAuthenticatedBlob(
  url: string,
  cacheKey: string | number,
  signal: AbortSignal,
): Promise<Blob> {
  const response = await fetch(withCacheBust(url, cacheKey), {
    credentials: 'include',
    cache: 'no-store',
    signal,
  });
  if (!response.ok) {
    throw new Error(`Thumbnail fetch failed (${response.status})`);
  }
  return response.blob();
}

export function DocumentThumbnail({
  lightUrl,
  darkUrl,
  cacheKey,
  fit = 'grid',
  className,
  onError,
}: {
  lightUrl: string;
  darkUrl: string;
  /** Bust browser cache when the document changes (e.g. revision). */
  cacheKey: string | number;
  /** Grid: fill the 2:3 book face; list: contain inside the mini page frame. */
  fit?: 'grid' | 'list';
  className?: string;
  onError?: () => void;
}) {
  const { resolvedTheme } = useTheme();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, []);

  const themeUrl = mounted && resolvedTheme === 'dark' ? darkUrl : lightUrl;

  useEffect(() => {
    if (!mounted) return;

    const controller = new AbortController();

    const revokeCurrent = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };

    void (async () => {
      try {
        const blob = await fetchAuthenticatedBlob(
          resolveApiUrl(themeUrl),
          cacheKey,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        revokeCurrent();
        const nextUrl = URL.createObjectURL(blob);
        objectUrlRef.current = nextUrl;
        setObjectUrl(nextUrl);
      } catch {
        if (controller.signal.aborted) return;
        revokeCurrent();
        setObjectUrl(null);
        onError?.();
      }
    })();

    return () => {
      controller.abort();
      revokeCurrent();
      setObjectUrl(null);
    };
  }, [mounted, themeUrl, cacheKey, onError]);

  if (!objectUrl) {
    return (
      <div
        className={clsx([
          'flex h-full flex-col',
          fit === 'list' ? 'gap-1 p-1.5 pt-2' : 'gap-2 p-4 pt-6',
          className,
        ])}
        aria-hidden
      >
        {(fit === 'list' ? [100, 85, 70, 92] : [100, 85, 92, 70, 88]).map((width, index) => (
          <div
            key={index}
            className={clsx([
              'rounded bg-gray-200 dark:bg-gray-700',
              fit === 'list' ? 'h-1' : 'h-2',
            ])}
            style={{ width: `${width}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={clsx(['group/thumbnail relative h-full w-full overflow-hidden', className])}>
      {/* eslint-disable-next-line @next/next/no-img-element -- blob URL from authenticated fetch */}
      <img
        src={objectUrl}
        alt=""
        className={clsx([
          'block transition-transform duration-300 ease-out',
          fit === 'grid'
            ? 'h-full w-full object-cover object-top'
            : 'h-full w-full object-contain object-top p-0.5',
          fit === 'list' && 'group-hover/thumbnail:scale-[1.02]',
        ])}
        draggable={false}
      />
    </div>
  );
}
