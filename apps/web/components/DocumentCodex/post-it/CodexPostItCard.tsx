import type { CSSProperties } from 'react';
import clsx from 'clsx';
import { resolveCodexCardColor, type CodexCardColor } from 'ts-shared';
import {
  CodexLayerSticker,
  CodexTagsPreview,
  codexCardExcerpt,
} from '@/components/DocumentCodex/post-it/CodexCardPostIt';
import { resolveCodexCardColorStyle } from '@/lib/codex/codex-card-colors';
import './codex-post-it.css';

export type CodexPostItCardDisplay = {
  title: string;
  tags?: string[];
  layer?: 'fabula' | 'sjuzhet';
  color?: CodexCardColor;
  excerpt?: string;
};

export function codexPostItDisplayFromCard(card: {
  title: string;
  body: string;
  tags?: string[];
  kind?: string;
  layer?: 'fabula' | 'sjuzhet';
  color?: CodexCardColor;
}): CodexPostItCardDisplay {
  const tags = [...(card.tags ?? []), ...(card.kind?.trim() ? [card.kind] : [])];
  const hasTitle = Boolean(card.title?.trim());
  return {
    title: card.title,
    tags: tags.length > 0 ? tags : undefined,
    layer: card.layer,
    color: card.color,
    excerpt: codexCardExcerpt(card, hasTitle ? 100 : 220),
  };
}

export function codexPostItShellClassName(tiltVariant: 'a' | 'b' = 'a', extra?: string): string {
  return clsx(
    'codex-post-it codex-post-it-node',
    tiltVariant === 'a' ? 'codex-post-it--tilt-a' : 'codex-post-it--tilt-b',
    extra,
  );
}

/** `data-color` for `.codex-post-it` shells; missing/unknown → yellow. */
export function codexPostItShellDataColor(color?: CodexCardColor | null): CodexCardColor {
  return resolveCodexCardColor(color);
}

/**
 * Paper/ink CSS vars from `shared-assets/codex/colors.json`. CSS mixes against surface;
 * no per-token hex in `codex-post-it.css`.
 */
export function codexPostItShellStyle(color?: CodexCardColor | null): CSSProperties {
  const light = resolveCodexCardColorStyle(color, 'light');
  const dark = resolveCodexCardColorStyle(color, 'dark');
  return {
    '--codex-post-it-paper': light.bg,
    '--codex-post-it-ink': light.border,
    '--codex-post-it-paper-dark': dark.bg,
    '--codex-post-it-ink-dark': dark.border,
  } as CSSProperties;
}

export type CodexPostItCardFaceProps = CodexPostItCardDisplay & {
  /** When false, skip the corner layer sticker (e.g. fabula mode with reorder grip). */
  showLayerSticker?: boolean;
};

export function CodexPostItCardFace({
  title,
  tags,
  layer,
  excerpt,
  showLayerSticker = true,
}: CodexPostItCardFaceProps) {
  const hasTitle = Boolean(title?.trim());
  const excerptText = excerpt ?? '';

  return (
    <div className={clsx('codex-post-it__face', !hasTitle && 'codex-post-it--no-title')}>
      {showLayerSticker && layer ? <CodexLayerSticker layer={layer} /> : null}
      {tags && tags.length > 0 ? (
        <div className="codex-post-it__meta mb-1.5">
          <CodexTagsPreview tags={tags} />
        </div>
      ) : null}
      {hasTitle ? (
        <p className="font-semibold text-text-primary line-clamp-2">{title.trim()}</p>
      ) : null}
      {excerptText ? (
        <p
          className={clsx(
            'text-text-secondary',
            hasTitle ? 'text-sm mt-1.5 line-clamp-3' : 'codex-post-it__excerpt--large',
          )}
        >
          {excerptText}
        </p>
      ) : null}
    </div>
  );
}
