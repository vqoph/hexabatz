import { type HTMLAttributes } from 'react';
import clsx from 'clsx';
import { BookOpen, Drama, type LucideIcon } from 'lucide-react';
import type { CodexCard, CodexLayer } from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';
import { CodexTagOverflowBadge } from '@/components/DocumentCodex/tags/CodexTagOverflowBadge';
import { CODEX_POST_IT_TAG_MAX_LINES } from '@/lib/codex/codex-post-it-tags-fit';
import { useCodexTagLineFit } from '@/lib/codex/use-codex-tag-line-fit';
import {
  CodexPostItCardFace,
  codexPostItDisplayFromCard,
  codexPostItShellClassName,
  codexPostItShellDataColor,
  codexPostItShellStyle,
} from '@/components/DocumentCodex/post-it/CodexPostItCard';
import { CodexPostItHoverDeleteButton } from '@/components/DocumentCodex/post-it/CodexPostItHoverDeleteButton';
import './codex-post-it.css';

/** Lucide icon for a narrative layer (web + browse-mode parity). */
export function codexLayerLucideIcon(layer: CodexLayer): LucideIcon {
  return layer === 'fabula' ? BookOpen : Drama;
}

export function codexCardExcerpt(card: Pick<CodexCard, 'title' | 'body'>, maxLen = 100): string {
  const fromBody = card.body.replace(/\s+/g, ' ').trim();
  if (fromBody) return fromBody.slice(0, maxLen);
  const fromTitle = card.title.trim();
  return fromTitle.slice(0, maxLen);
}

type CodexTagsPreviewProps = {
  tags: string[] | undefined;
  className?: string;
};

const MEASURE_TAG_SELECTOR = '[data-codex-preview-tag]';
const MEASURE_OVERFLOW_SELECTOR = '[data-codex-preview-overflow]';

function CodexPreviewTagChip({ label, className }: { label: string; className?: string }) {
  return (
    <span data-codex-preview-tag className={clsx('codex-tag max-w-full', className)} title={label}>
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Tags in one flex-wrap row: fill up to two lines, then +N at the end of the second line. */
export function CodexTagsPreview({ tags, className }: CodexTagsPreviewProps) {
  const list = (tags ?? []).map((t) => t.trim()).filter(Boolean);
  const { visibleRef, measureRef, visibleCount } = useCodexTagLineFit(list, {
    tagSelector: MEASURE_TAG_SELECTOR,
    overflowSelector: MEASURE_OVERFLOW_SELECTOR,
    maxLines: CODEX_POST_IT_TAG_MAX_LINES,
  });

  if (list.length === 0) return null;

  const hidden = list.slice(visibleCount);
  const shown = list.slice(0, visibleCount);

  return (
    <div className="codex-post-it__meta-chips">
      <div ref={measureRef} className="codex-post-it__meta-chips-measure" aria-hidden>
        {list.map((tag) => (
          <CodexPreviewTagChip key={`measure-${tag}`} label={tag} className={className} />
        ))}
        <span
          data-codex-preview-overflow
          className={clsx('codex-tag codex-tag--overflow shrink-0', className)}
        >
          +0
        </span>
      </div>
      <div ref={visibleRef} className="codex-post-it__meta-chips-visible">
        {shown.map((tag) => (
          <CodexPreviewTagChip key={tag} label={tag} className={className} />
        ))}
        <CodexTagOverflowBadge hiddenTags={hidden} className={className} />
      </div>
    </div>
  );
}

type CodexLayerStickerProps = {
  layer: CodexCard['layer'];
  className?: string;
};

/** Corner sticker (gomette) for fabula/sjuzhet — not a tag chip. */
export function CodexLayerSticker({
  layer,
  className,
  ...rest
}: CodexLayerStickerProps & HTMLAttributes<HTMLSpanElement>) {
  const t = useTranslations();
  if (!layer) return null;
  const label = layer === 'fabula' ? t('codex.layerFabula') : t('codex.layerSjuzhet');
  return (
    <span
      className={clsx(
        'codex-layer-sticker',
        layer === 'fabula' ? 'codex-layer-sticker--fabula' : 'codex-layer-sticker--sjuzhet',
        className,
      )}
      title={label}
      aria-label={label}
      {...rest}
    >
      {layer === 'fabula' ? (
        <BookOpen className="codex-layer-sticker__icon" aria-hidden />
      ) : (
        <Drama className="codex-layer-sticker__icon" aria-hidden />
      )}
    </span>
  );
}

type CodexCardPostItButtonProps = {
  card: CodexCard;
  selected: boolean;
  tiltVariant: 'a' | 'b';
  onSelect: () => void;
  onDelete?: () => void;
  /** When false, hide the layer gomette (fabula reorder grip shares the top-left corner). */
  showLayerSticker?: boolean;
};

export function CodexCardPostItButton({
  card,
  selected,
  tiltVariant,
  onSelect,
  onDelete,
  showLayerSticker = true,
}: CodexCardPostItButtonProps) {
  const display = codexPostItDisplayFromCard(card);

  return (
    <div className="codex-post-it-hover-root w-full min-w-0">
      <button
        type="button"
        onClick={onSelect}
        className={clsx(
          codexPostItShellClassName(tiltVariant, 'codex-post-it-node--button text-left w-full'),
          'transition-[box-shadow,outline]',
          selected ? 'outline outline-offset-2 outline-accent/70' : 'hover:shadow-md',
        )}
        data-color={codexPostItShellDataColor(display.color)}
        style={codexPostItShellStyle(display.color)}
        data-testid={`codex-card-postit-${card.id}`}
      >
        <CodexPostItCardFace {...display} showLayerSticker={showLayerSticker} />
      </button>
      {onDelete ? (
        <CodexPostItHoverDeleteButton onDelete={onDelete} testId={`codex-card-delete-${card.id}`} />
      ) : null}
    </div>
  );
}
