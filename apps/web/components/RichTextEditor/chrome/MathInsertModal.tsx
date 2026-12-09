import clsx from 'clsx';
import { FormEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Textarea } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { useTranslations } from '@/i18n/hooks';
import { renderLatexHtml } from '../markdown/mathRender';

export type MathInsertMode = 'inline' | 'display';

type MathInsertModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (latex: string, mode: MathInsertMode) => void;
  /** Prefill when editing an existing math node. */
  initialLatex?: string;
  initialMode?: MathInsertMode;
  isEditing?: boolean;
};

/** Remounts form state whenever the dialog opens so fields reset without an effect. */
export function MathInsertModal({
  isOpen,
  onClose,
  onConfirm,
  initialLatex = '',
  initialMode = 'inline',
  isEditing = false,
}: MathInsertModalProps) {
  if (!isOpen) return null;

  return (
    <MathInsertModalForm
      onClose={onClose}
      onConfirm={onConfirm}
      initialLatex={initialLatex}
      initialMode={initialMode}
      isEditing={isEditing}
    />
  );
}

type MathInsertModalFormProps = {
  onClose: () => void;
  onConfirm: (latex: string, mode: MathInsertMode) => void;
  initialLatex: string;
  initialMode: MathInsertMode;
  isEditing: boolean;
};

function MathInsertModalForm({
  onClose,
  onConfirm,
  initialLatex,
  initialMode,
  isEditing,
}: MathInsertModalFormProps) {
  const t = useTranslations();
  const latexId = useId();
  const modeGroupId = useId();
  const [latex, setLatex] = useState(initialLatex);
  const [mode, setMode] = useState<MathInsertMode>(initialMode);

  const trimmed = latex.trim();
  const canSubmit = trimmed.length > 0;
  const previewHtml = trimmed ? renderLatexHtml(trimmed, mode === 'display') : '';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    onConfirm(trimmed, mode);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEditing ? t('documents.formatMathEditTitle') : t('documents.formatMathTitle')}
      backdropClassName="bg-black/10"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="math-insert-form" disabled={!canSubmit}>
            {isEditing ? t('documents.formatMathUpdate') : t('documents.formatMathInsert')}
          </Button>
        </>
      }
    >
      <form id="math-insert-form" className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <p id={modeGroupId} className="mb-1.5 text-sm font-medium text-text-primary">
            {t('documents.formatMathModeLabel')}
          </p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby={modeGroupId}>
            {(
              [
                {
                  value: 'inline' as const,
                  label: t('documents.formatMathInline'),
                  hint: t('documents.formatMathInlineHint'),
                },
                {
                  value: 'display' as const,
                  label: t('documents.formatMathBlock'),
                  hint: t('documents.formatMathBlockHint'),
                },
              ] as const
            ).map(({ value, label, hint }) => {
              const selected = mode === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`math-mode-${value}`}
                  className={clsx(
                    'cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors',
                    'hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
                    selected
                      ? 'border-accent/60 bg-accent-soft/40 ring-1 ring-accent/40'
                      : 'border-border-default bg-surface',
                  )}
                  onClick={() => setMode(value)}
                >
                  <span className="block text-sm font-semibold text-text-primary">{label}</span>
                  <span className="mt-0.5 block font-mono text-xs text-text-secondary">{hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <FormField label={t('documents.formatMathLatexLabel')} htmlFor={latexId}>
          <Textarea
            id={latexId}
            name="mathLatex"
            value={latex}
            onChange={(event) => setLatex(event.target.value)}
            placeholder={
              mode === 'display'
                ? t('documents.formatMathLatexPlaceholderDisplay')
                : t('documents.formatMathLatexPlaceholder')
            }
            rows={3}
            autoFocus
            required
            spellCheck={false}
            data-testid="math-latex-input"
          />
        </FormField>

        <div>
          <p className="mb-1.5 text-sm font-medium text-text-primary">
            {t('documents.formatMathPreviewLabel')}
          </p>
          <div
            className={clsx(
              'min-h-14 rounded-lg border border-border-default bg-surface px-3 py-3',
              'overflow-x-auto text-text-primary',
              mode === 'display' && 'text-center',
            )}
            data-testid="math-preview"
          >
            {previewHtml ? (
              <span dangerouslySetInnerHTML={{ __html: previewHtml }} />
            ) : (
              <span className="text-sm text-text-secondary">
                {t('documents.formatMathPreviewEmpty')}
              </span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
