import {
  DocumentCodexPanel,
  type DocumentCodexPanelProps,
} from '@/components/DocumentCodex/DocumentCodexPanel';
import { useMobileViewport } from '@/hooks/useMobileViewport';
import { useDocumentCodexContext } from '@/features/codex/context/codex';
import { useDocumentIdentity } from '@/features/document-editor/context/session';
import { useCodexPanelFlow } from './useCodexPanelFlow';

type DocumentCodexPanelContainerProps = Pick<
  DocumentCodexPanelProps,
  'isPanelExpanded' | 'forceExpanded'
>;

export function DocumentCodexPanelContainer({
  isPanelExpanded,
  forceExpanded = false,
}: DocumentCodexPanelContainerProps) {
  const isMobileViewport = useMobileViewport();
  const codexContext = useDocumentCodexContext();
  const { documentId, isReadOnly: isDocumentReadOnly } = useDocumentIdentity();

  const flow = useCodexPanelFlow({
    isPanelExpanded,
    forceExpanded,
    isMobileViewport,
  });

  return (
    <DocumentCodexPanel
      isPanelExpanded={isPanelExpanded}
      forceExpanded={forceExpanded}
      isMobileViewport={isMobileViewport}
      documentId={documentId}
      isDocumentReadOnly={isDocumentReadOnly}
      codexContext={codexContext}
      flow={flow}
    />
  );
}
