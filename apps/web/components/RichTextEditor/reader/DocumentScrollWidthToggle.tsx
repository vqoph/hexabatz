import { useTranslations } from '@/i18n/hooks';
import { RectangleHorizontal, RectangleVertical } from 'lucide-react';
import type { DocumentScrollWidth } from '@/lib/document-display/document-scroll-width';
import {
  editorModeToggleBtnClassName,
  editorModeToggleClassName,
  editorModeToggleIconClassName,
} from '../helpers/editorModeToggleClasses';

export function DocumentScrollWidthToggle({
  scrollWidth,
  onChange,
}: {
  scrollWidth: DocumentScrollWidth;
  onChange: (width: DocumentScrollWidth) => void;
}) {
  const t = useTranslations();

  return (
    <div
      className={editorModeToggleClassName}
      role="group"
      aria-label={t('documents.scrollWidthLabel')}
      data-testid="document-scroll-width-toggle"
    >
      <button
        type="button"
        data-testid="document-scroll-width-comfort"
        aria-pressed={scrollWidth === 'comfort'}
        aria-label={t('documents.scrollWidthComfort')}
        title={t('documents.scrollWidthComfort')}
        onClick={() => onChange('comfort')}
        className={editorModeToggleBtnClassName}
      >
        <RectangleHorizontal className={editorModeToggleIconClassName} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="document-scroll-width-page"
        aria-pressed={scrollWidth === 'page'}
        aria-label={t('documents.scrollWidthPage')}
        title={t('documents.scrollWidthPage')}
        onClick={() => onChange('page')}
        className={editorModeToggleBtnClassName}
      >
        <RectangleVertical className={editorModeToggleIconClassName} aria-hidden />
      </button>
    </div>
  );
}
