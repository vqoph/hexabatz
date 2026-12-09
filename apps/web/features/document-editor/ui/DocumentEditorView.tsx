import { useEffect } from 'react';
import { DocumentRichTextEditor } from '@/features/document-editor/ui/DocumentRichTextEditor';
import { DocumentCodexPanelContainer } from '@/features/codex/ui/DocumentCodexPanelContainer';
import { HorizontalSplitPane } from '@/components/ui/HorizontalSplitPane';
import { useMobileViewport } from '@/hooks/useMobileViewport';
import { useTranslations } from '@/i18n/hooks';
import { useDocumentCodexContext } from '@/features/codex/context/codex';
import { useEditorBridgeContext } from '@/features/document-editor/context/editor-bridge';

/**
 * Manuscript + Codex layout. Rendered from the document layout so soft-nav
 * between `/documents/[id]` and `/documents/[id]/codex` does not remount the editor.
 */
export function DocumentEditorView() {
  const t = useTranslations();
  const isMobileViewport = useMobileViewport();
  const { registerEditorApi } = useEditorBridgeContext();
  const { codexOpen, fullspace, canHaveCodex, openFullspace, setCodexOpen } =
    useDocumentCodexContext();

  const showCodex = canHaveCodex && codexOpen;
  const isPanelExpanded = fullspace || (isMobileViewport && showCodex);
  const forceExpanded = isMobileViewport && showCodex;

  useEffect(() => {
    if (isMobileViewport && codexOpen && !fullspace) {
      openFullspace();
    }
  }, [codexOpen, fullspace, isMobileViewport, openFullspace]);

  const manuscript = (
    <div className="flex flex-col min-h-0 h-full min-w-0">
      <DocumentRichTextEditor
        placeholder={t('documents.contentPlaceholder')}
        onEditorApiReady={registerEditorApi}
      />
    </div>
  );

  return (
    <div data-testid="document-editor" className="h-full flex flex-col min-h-0 bg-surface">
      <div className="flex-1 flex min-h-0 min-w-0">
        {showCodex && isPanelExpanded ? (
          <DocumentCodexPanelContainer isPanelExpanded forceExpanded={forceExpanded} />
        ) : showCodex ? (
          <HorizontalSplitPane
            storageKey="hexabatz:document-codex-column-split"
            defaultRatio={0.5}
            minFirstPx={320}
            minSecondPx={300}
            dividerTestId="document-codex-column-split-divider"
            onSecondPaneAtMax={openFullspace}
            onSecondPaneAtMin={() => setCodexOpen(false)}
            first={manuscript}
            second={<DocumentCodexPanelContainer isPanelExpanded={false} />}
          />
        ) : (
          <div className="flex-1 flex flex-col min-h-0 min-w-0">{manuscript}</div>
        )}
      </div>
    </div>
  );
}
