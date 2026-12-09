import { useTranslations } from '@/i18n/hooks';
import { ALargeSmall, CodeXml } from 'lucide-react';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import {
  editorModeToggleBtnClassName,
  editorModeToggleClassName,
  editorModeToggleIconClassName,
} from '../helpers/editorModeToggleClasses';
export function ModeToggle({
  mode,
  onChange,
  testId = 'editor-mode-toggle',
  visualTestId = 'editor-mode-visual',
  sourceTestId = 'editor-mode-source',
}: {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
  testId?: string;
  visualTestId?: string;
  sourceTestId?: string;
}) {
  const t = useTranslations();
  return (
    <div
      className={editorModeToggleClassName}
      role="group"
      aria-label={t('documents.editorMode')}
      data-testid={testId}
    >
      <button
        type="button"
        data-testid={visualTestId}
        aria-pressed={mode === 'visual'}
        aria-label={t('documents.editorModeVisual')}
        title={t('documents.editorModeVisual')}
        onClick={() => onChange('visual')}
        className={editorModeToggleBtnClassName}
      >
        <ALargeSmall className={editorModeToggleIconClassName} aria-hidden />
      </button>
      <button
        type="button"
        data-testid={sourceTestId}
        aria-pressed={mode === 'source'}
        aria-label={t('documents.editorModeSource')}
        title={t('documents.editorModeSource')}
        onClick={() => onChange('source')}
        className={editorModeToggleBtnClassName}
      >
        <CodeXml className={editorModeToggleIconClassName} aria-hidden />
      </button>
    </div>
  );
}
