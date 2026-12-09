import { useState, type RefObject } from 'react';
import { RichTextEditor } from '@/components/RichTextEditor/RichTextEditor';
import { useEditorSettingsPanel } from '@/components/RichTextEditor/hooks/useEditorSettingsPanel';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';
import {
  readNoteCitationStyle,
  writeNoteCitationStyle,
  type NoteCitationStyle,
} from '@/lib/document-display/note-citation-style';
import { useDocumentRichTextEditorBindings } from './useDocumentRichTextEditorBindings';
import { EditorSettingsPanelHost } from './EditorSettingsPanelHost';

type DocumentRichTextEditorProps = {
  placeholder?: string;
  minHeight?: number;
  editorApiRef?: RefObject<DocumentEditorApi | null>;
  onEditorApiReady?: (api: DocumentEditorApi | null) => void;
};

/**
 * Feature container: binds document session + thin contexts to the agnostic RichTextEditor.
 * Mounts the settings host as a sibling (open state + citation pref owned here).
 */
export function DocumentRichTextEditor(props: DocumentRichTextEditorProps) {
  const { settings, ...rteBindings } = useDocumentRichTextEditorBindings();
  const { documentId, isReadOnly } = rteBindings.identity;
  const settingsPanel = useEditorSettingsPanel(documentId);
  const [noteCitationStyle, setNoteCitationStyle] =
    useState<NoteCitationStyle>(readNoteCitationStyle);

  const handleNoteCitationStyleChange = (style: NoteCitationStyle) => {
    setNoteCitationStyle(style);
    writeNoteCitationStyle(style);
  };

  return (
    <>
      <RichTextEditor
        {...props}
        {...rteBindings}
        onOpenSettings={settingsPanel.open}
        noteCitationStyle={noteCitationStyle}
      />
      <EditorSettingsPanelHost
        isOpen={settingsPanel.isOpen}
        onClose={settingsPanel.close}
        initialTab={settingsPanel.initialTab}
        noteCitationStyle={noteCitationStyle}
        onNoteCitationStyleChange={handleNoteCitationStyleChange}
        documentId={documentId}
        isReadOnly={isReadOnly}
        settings={settings}
      />
    </>
  );
}
