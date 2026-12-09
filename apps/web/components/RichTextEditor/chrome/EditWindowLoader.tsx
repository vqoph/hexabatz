import { useTranslations } from '@/i18n/hooks';
import type { EditWindowLoader as EditWindowLoaderKind } from '../editWindow/types';

type EdgeProps = {
  kind: 'edge';
  direction: Exclude<EditWindowLoaderKind, 'navigate' | null>;
};

type NavigateProps = {
  kind: 'navigate';
};

export type EditWindowLoaderProps = EdgeProps | NavigateProps;

/**
 * Shared edge / navigate loading chrome for source pane and page canvas.
 * Copy uses `common.loading` so both modes stay in sync with i18n.
 * Parent should key navigate instances with the loader epoch so the overlay remounts.
 */
export function EditWindowLoader(props: EditWindowLoaderProps) {
  const t = useTranslations();
  const message = t('common.loading');

  if (props.kind === 'navigate') {
    return (
      <div
        className="document-edit-window-loader document-edit-window-loader--navigate"
        data-testid="edit-window-loader"
        role="status"
      >
        <div className="document-edit-window-loader__backdrop" aria-hidden />
        <div className="document-edit-window-loader__content">
          <span className="document-edit-window-loader__spinner" aria-hidden />
          <span className="document-edit-window-loader__message">{message}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="document-edit-window-loader document-edit-window-loader--edge"
      data-testid="edit-window-loader"
      data-direction={props.direction}
      role="status"
    >
      <span className="document-edit-window-loader__spinner" aria-hidden />
      <span className="document-edit-window-loader__message">{message}</span>
    </div>
  );
}
