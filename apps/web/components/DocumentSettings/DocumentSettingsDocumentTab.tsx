import clsx from 'clsx';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { useTranslations } from '@/i18n/hooks';
import type { DocumentEditorAddons, DocumentType } from 'ts-shared';

export type DocumentSettingsDocumentTabProps = {
  title: string;
  onTitleChange: (value: string) => void;
  author: string;
  onAuthorChange: (value: string) => void;
  language: string;
  onLanguageChange: (value: string) => void;
  documentType: DocumentType;
  onDocumentTypeChange: (value: DocumentType) => void;
  typeWarnings: string[];
  editorAddons: DocumentEditorAddons;
  onEditorAddonsChange: (value: DocumentEditorAddons) => void;
  showMathAddonDisableWarning: boolean;
  disabled: boolean;
};

export function DocumentSettingsDocumentTab({
  title,
  onTitleChange,
  author,
  onAuthorChange,
  language,
  onLanguageChange,
  documentType,
  onDocumentTypeChange,
  typeWarnings,
  editorAddons,
  onEditorAddonsChange,
  showMathAddonDisableWarning,
  disabled,
}: DocumentSettingsDocumentTabProps) {
  const t = useTranslations();

  return (
    <>
      <FormField label={t('documentForm.titleLabel')} error={undefined}>
        <Input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={t('documentForm.titlePlaceholder')}
          disabled={disabled}
          data-testid="document-settings-title"
        />
      </FormField>

      <FormField label={t('documentForm.authorLabel')}>
        <Input
          value={author}
          onChange={(e) => onAuthorChange(e.target.value)}
          placeholder={t('documentForm.authorPlaceholder')}
          disabled={disabled}
          data-testid="document-settings-author"
        />
      </FormField>

      <FormField label={t('documentForm.languageLabel')}>
        <Input
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          placeholder={t('documentForm.languagePlaceholder')}
          maxLength={10}
          disabled={disabled}
          data-testid="document-settings-language"
        />
      </FormField>

      <FormField label="Document Type">
        <Select
          value={documentType}
          onChange={(e) => onDocumentTypeChange(e.target.value as DocumentType)}
          disabled={disabled}
          data-testid="document-settings-document-type"
        >
          <option value="publication">
            Publication — Full features (chapters, notes, headings)
          </option>
          <option value="plain">Plain — Basic markdown only (no notes, no chapters)</option>
          <option value="poem">Poem — Verse-focused (no headings, links, blockquotes)</option>
        </Select>
        {typeWarnings.length > 0 && (
          <div className="mt-2 space-y-1">
            {typeWarnings.map((warning, i) => (
              <p key={i} className="text-sm text-amber-800 dark:text-amber-200">
                ⚠ {warning}
              </p>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          Controls which markdown features and notes are available. Existing content remains intact
          but may be hidden.
        </p>
      </FormField>

      <FormField label={t('documents.editorAddonsSection')}>
        <label
          className={clsx(
            'flex cursor-pointer items-start gap-3 rounded-lg border border-border-default p-3',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <input
            type="checkbox"
            className="mt-1 size-4 shrink-0 accent-accent"
            checked={editorAddons.math}
            disabled={disabled}
            data-testid="document-settings-editor-addon-math"
            onChange={(e) => onEditorAddonsChange({ ...editorAddons, math: e.target.checked })}
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-text-primary">
              {t('documents.editorAddonMath')}
            </span>
            <span className="mt-1 block text-xs text-text-secondary">
              {t('documents.editorAddonMathHint')}
            </span>
          </span>
        </label>
        {showMathAddonDisableWarning ? (
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
            ⚠ {t('documents.editorAddonMathDisableWarning')}
          </p>
        ) : null}
      </FormField>
    </>
  );
}
