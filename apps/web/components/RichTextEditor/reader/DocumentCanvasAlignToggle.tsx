import { useTranslations } from '@/i18n/hooks';
import { AlignCenter, AlignLeft } from 'lucide-react';
import type { DocumentCanvasAlign } from '@/lib/document-display/document-canvas-align';
import {
  editorModeToggleBtnClassName,
  editorModeToggleClassName,
  editorModeToggleIconClassName,
} from '../helpers/editorModeToggleClasses';

export function CanvasAlignToggle({
  canvasAlign,
  onChange,
}: {
  canvasAlign: DocumentCanvasAlign;
  onChange: (align: DocumentCanvasAlign) => void;
}) {
  const t = useTranslations();
  return (
    <div
      className={editorModeToggleClassName}
      role="group"
      aria-label={t('documents.canvasAlignLabel')}
      data-testid="document-canvas-align-toggle"
    >
      <button
        type="button"
        data-testid="document-canvas-align-center"
        aria-pressed={canvasAlign === 'center'}
        aria-label={t('documents.canvasAlignCenter')}
        title={t('documents.canvasAlignCenter')}
        onClick={() => onChange('center')}
        className={editorModeToggleBtnClassName}
      >
        <AlignCenter className={editorModeToggleIconClassName} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="document-canvas-align-left"
        aria-pressed={canvasAlign === 'left'}
        aria-label={t('documents.canvasAlignLeft')}
        title={t('documents.canvasAlignLeft')}
        onClick={() => onChange('left')}
        className={editorModeToggleBtnClassName}
      >
        <AlignLeft className={editorModeToggleIconClassName} aria-hidden />
      </button>
    </div>
  );
}
