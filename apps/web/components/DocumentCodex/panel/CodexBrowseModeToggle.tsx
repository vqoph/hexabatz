import type { CodexBrowseMode } from '@/components/DocumentCodex/types';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import { BookOpen, Drama, LayoutList, type LucideIcon } from 'lucide-react';

const BROWSE_MODES: {
  id: CodexBrowseMode;
  Icon: LucideIcon;
  labelKey: 'codex.browseAllCards' | 'codex.fabulaNarration' | 'codex.sjuzhetView';
}[] = [
  { id: 'all', Icon: LayoutList, labelKey: 'codex.browseAllCards' },
  { id: 'fabulaNarration', Icon: BookOpen, labelKey: 'codex.fabulaNarration' },
  { id: 'sjuzhet', Icon: Drama, labelKey: 'codex.sjuzhetView' },
];

export type CodexBrowseModeToggleProps = {
  browseMode: CodexBrowseMode;
  onBrowseModeChange: (mode: CodexBrowseMode) => void;
};

export function CodexBrowseModeToggle({
  browseMode,
  onBrowseModeChange,
}: CodexBrowseModeToggleProps) {
  const t = useTranslations();

  return (
    <div
      className="inline-flex items-center gap-1"
      role="group"
      aria-label={t('codex.browseMode')}
      data-testid="codex-browse-mode-toggle"
    >
      {BROWSE_MODES.map(({ id, Icon, labelKey }) => {
        const label = t(labelKey);
        return (
          <IconButton
            key={id}
            onClick={() => onBrowseModeChange(id)}
            aria-pressed={browseMode === id}
            title={label}
            aria-label={label}
            data-testid={`codex-browse-mode-${id}`}
          >
            <Icon className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        );
      })}
    </div>
  );
}
