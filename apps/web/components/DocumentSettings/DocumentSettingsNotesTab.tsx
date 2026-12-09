import { FormField, Select } from '@/components/ui/FormField';
import { useTranslations } from '@/i18n/hooks';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';

export type DocumentSettingsNotesTabProps = {
  noteCitationStyle: NoteCitationStyle;
  onNoteCitationStyleChange?: (style: NoteCitationStyle) => void;
};

export function DocumentSettingsNotesTab({
  noteCitationStyle,
  onNoteCitationStyleChange,
}: DocumentSettingsNotesTabProps) {
  const t = useTranslations();

  return (
    <FormField label={t('documents.noteCitationStyleLabel')}>
      <Select
        value={noteCitationStyle}
        onChange={(e) => onNoteCitationStyleChange?.(e.target.value as NoteCitationStyle)}
        data-testid="document-settings-note-citation-style"
      >
        <option value="brackets">{t('documents.noteCitationStyleBrackets')}</option>
        <option value="parentheses">{t('documents.noteCitationStyleParentheses')}</option>
      </Select>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {t('documents.noteCitationStyleHint')}
      </p>
    </FormField>
  );
}
