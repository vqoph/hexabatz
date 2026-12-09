import type { CodexCanvasMode } from '@/components/DocumentCodex/types';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import { LayoutGrid, Network, Rows3, type LucideIcon } from 'lucide-react';

const DESKTOP_MODES: {
  id: CodexCanvasMode;
  Icon: LucideIcon;
  labelKey: 'codex.modePostit' | 'codex.modeMindmap' | 'codex.modeWaterfall';
}[] = [
  { id: 'waterfall', Icon: Rows3, labelKey: 'codex.modeWaterfall' },
  { id: 'postit', Icon: LayoutGrid, labelKey: 'codex.modePostit' },
  { id: 'mindmap', Icon: Network, labelKey: 'codex.modeMindmap' },
];

const MOBILE_MODES = DESKTOP_MODES.filter((entry) => entry.id === 'waterfall');

export type CodexCanvasModeToggleProps = {
  mode: CodexCanvasMode;
  onSetMode: (mode: CodexCanvasMode) => void;
  mobileOnlyWaterfall: boolean;
};

export function CodexCanvasModeToggle({
  mode,
  onSetMode,
  mobileOnlyWaterfall,
}: CodexCanvasModeToggleProps) {
  const t = useTranslations();
  const modes = mobileOnlyWaterfall ? MOBILE_MODES : DESKTOP_MODES;

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={t('codex.title')}>
      {modes.map(({ id, Icon, labelKey }) => {
        const label = t(labelKey);
        return (
          <IconButton
            key={id}
            onClick={() => onSetMode(id)}
            aria-pressed={mode === id}
            title={label}
            aria-label={label}
          >
            <Icon className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        );
      })}
    </div>
  );
}
