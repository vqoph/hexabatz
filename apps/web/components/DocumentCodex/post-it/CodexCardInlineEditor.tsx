import { useCallback } from 'react';
import clsx from 'clsx';
import { Circle, Trash2, X, type LucideIcon } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import {
  codexCardColorAfterLayerChange,
  codexCardColorPalette,
  resolveCodexCardColor,
  type CodexCard,
  type CodexLayer,
} from 'ts-shared';
import { NoteBodyEditor } from '@/components/DocumentNotes/NoteBodyEditor';
import { CodexTagCombobox } from '@/components/DocumentCodex/tags/CodexTagCombobox';
import {
  CodexLayerSticker,
  codexLayerLucideIcon,
} from '@/components/DocumentCodex/post-it/CodexCardPostIt';
import { CodexSelectionPostItMenu } from '@/components/DocumentCodex/post-it/CodexSelectionPostItMenu';
import { codexPostItShellStyle } from '@/components/DocumentCodex/post-it/CodexPostItCard';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import './codex-post-it.css';

export type CodexCardInlineEditorProps = {
  documentId: string;
  card: CodexCard;
  isReadOnly: boolean;
  editorMode: 'visual' | 'source';
  cardCount: number;
  onUpdate: (patch: Partial<CodexCard>) => void;
  onCreateCards: (
    drafts: Array<{
      title?: string;
      body?: string;
      position?: { x: number; y: number };
    }>,
    options?: { expand?: boolean },
  ) => string[];
  onDelete?: () => void;
  onClose?: () => void;
  className?: string;
};

const LAYER_OPTIONS: {
  value: CodexLayer | '';
  labelKey: 'codex.layerUnset' | 'codex.layerFabula' | 'codex.layerSjuzhet';
  descriptionKey:
    | 'codex.layerUnsetDescription'
    | 'codex.layerFabulaDescription'
    | 'codex.layerSjuzhetDescription';
  Icon: LucideIcon;
}[] = [
  {
    value: '',
    labelKey: 'codex.layerUnset',
    descriptionKey: 'codex.layerUnsetDescription',
    Icon: Circle,
  },
  {
    value: 'fabula',
    labelKey: 'codex.layerFabula',
    descriptionKey: 'codex.layerFabulaDescription',
    Icon: codexLayerLucideIcon('fabula'),
  },
  {
    value: 'sjuzhet',
    labelKey: 'codex.layerSjuzhet',
    descriptionKey: 'codex.layerSjuzhetDescription',
    Icon: codexLayerLucideIcon('sjuzhet'),
  },
];

export function CodexCardInlineEditor({
  documentId,
  card,
  isReadOnly,
  editorMode,
  cardCount,
  onUpdate,
  onCreateCards,
  onDelete,
  onClose,
  className,
}: CodexCardInlineEditorProps) {
  const t = useTranslations();
  const resolvedColor = resolveCodexCardColor(card.color);

  const renderSelectionMenu = useCallback(
    (editor: Editor) => (
      <CodexSelectionPostItMenu
        editor={editor}
        cardCount={cardCount}
        onCreateCards={onCreateCards}
      />
    ),
    [cardCount, onCreateCards],
  );

  return (
    <div className={className} data-testid="document-codex-card-editor">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border-default">
        <input
          type="text"
          value={card.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          disabled={isReadOnly}
          placeholder={t('codex.cardTitlePlaceholder')}
          className="flex-1 min-w-0 text-sm font-medium bg-transparent outline-none"
        />
        {!isReadOnly && onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex cursor-pointer items-center justify-center p-1.5 rounded-md text-red-500 hover:bg-surface-hover"
            title={t('codex.deleteCard')}
            aria-label={t('codex.deleteCard')}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : null}
        {onClose ? (
          <IconButton
            onClick={onClose}
            title={t('common.close')}
            aria-label={t('common.close')}
            data-testid="document-codex-card-editor-close"
          >
            <X className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        ) : null}
      </div>
      <div className="px-3 py-2 border-b border-border-default space-y-2">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-text-secondary mb-1">
            {t('codex.tagsLabel')}
          </p>
          <CodexTagCombobox
            documentId={documentId}
            selected={card.tags ?? []}
            currentCard={card}
            isReadOnly={isReadOnly}
            onChange={(tags) => onUpdate({ tags, kind: undefined })}
          />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-text-secondary mb-1">
            {t('codex.layerLabel')}
          </p>
          {!isReadOnly ? (
            <div
              className="grid grid-cols-3 gap-1.5"
              role="radiogroup"
              aria-label={t('codex.layerLabel')}
            >
              {LAYER_OPTIONS.map(({ value, labelKey, descriptionKey, Icon }) => {
                const selected = (card.layer ?? '') === value;
                const label = t(labelKey);
                const description = t(descriptionKey);
                return (
                  <button
                    key={value || 'unset'}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`${label}. ${description}`}
                    className={clsx(
                      'min-w-0 cursor-pointer rounded-md border px-2 py-2 text-left transition-colors',
                      'hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
                      selected
                        ? 'border-accent/60 bg-accent-soft/40 ring-1 ring-accent/40'
                        : 'border-border-default bg-surface',
                    )}
                    onClick={() => {
                      const layer: CodexLayer | undefined =
                        value === 'fabula' || value === 'sjuzhet' ? value : undefined;
                      onUpdate({
                        layer,
                        color: codexCardColorAfterLayerChange(card.color, layer),
                      });
                    }}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">
                      {description}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <CodexLayerSticker layer={card.layer} className="codex-layer-sticker--inline" />
          )}
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-text-secondary mb-1">
            {t('codex.cardColorLabel')}
          </p>
          {!isReadOnly ? (
            <div
              className="flex flex-wrap gap-1.5"
              role="radiogroup"
              aria-label={t('codex.cardColorLabel')}
            >
              {codexCardColorPalette(card.layer).map((token) => {
                const selected = resolvedColor === token;
                return (
                  <button
                    key={token}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={token}
                    title={token}
                    data-color={token}
                    style={codexPostItShellStyle(token)}
                    className={clsx(
                      'codex-color-swatch h-7 w-7 cursor-pointer rounded-full border-2 transition-shadow',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
                      selected
                        ? 'ring-2 ring-accent/50 ring-offset-1 ring-offset-surface'
                        : 'hover:ring-1 hover:ring-border-default',
                    )}
                    onClick={() => onUpdate({ color: token })}
                  />
                );
              })}
            </div>
          ) : (
            <div
              className="codex-color-swatch h-7 w-7 rounded-full border-2"
              data-color={resolvedColor}
              style={codexPostItShellStyle(resolvedColor)}
              title={resolvedColor}
              aria-label={resolvedColor}
            />
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 py-2">
        <NoteBodyEditor
          key={card.id}
          markdown={card.body}
          onChange={(body) => onUpdate({ body })}
          editable={!isReadOnly}
          mode={editorMode}
          renderSelectionMenu={isReadOnly ? undefined : renderSelectionMenu}
        />
      </div>
    </div>
  );
}
