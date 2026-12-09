import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useTranslations } from '@/i18n/hooks';
import {
  resolveDocumentTypography,
  type DocumentTypographyId,
} from '@/lib/document-metadata/document-typography';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';
import { requireHexabatzCoreWasm, type DocumentPageLayout, type DocumentType } from 'ts-shared';
import { DocumentSettingsDocumentTab } from './DocumentSettingsDocumentTab';
import { DocumentSettingsLayoutTab } from './DocumentSettingsLayoutTab';
import { DocumentSettingsNotesTab } from './DocumentSettingsNotesTab';
import { computeDocumentTypeWarnings } from './documentTypeWarnings';
import { shouldWarnMathAddonDisabled } from './editorAddonsWarnings';
import { DEFAULT_DOCUMENT_EDITOR_ADDONS } from 'ts-shared';
import type {
  DocumentSettingsContentWarnings,
  DocumentSettingsTabId,
  DocumentSettingsValues,
} from './types';

export type { DocumentSettingsValues } from './types';

function sanitizePageLayout(raw: unknown): DocumentPageLayout {
  return requireHexabatzCoreWasm().resolveDocumentPageLayout(raw);
}

const SETTINGS_TAB_LABEL_KEYS = {
  document: 'documents.settingsTabDocument',
  layout: 'documents.settingsTabLayout',
  notes: 'documents.settingsTabNotes',
  sync: 'documents.settingsTabSync',
  sharing: 'documents.settingsTabSharing',
} as const satisfies Record<DocumentSettingsTabId, string>;

const BASE_SETTINGS_TAB_IDS: DocumentSettingsTabId[] = ['document', 'layout', 'notes'];

export interface DocumentSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  initial: DocumentSettingsValues;
  readOnly: boolean;
  isSaving: boolean;
  onSave: (values: DocumentSettingsValues) => Promise<void>;
  noteCitationStyle?: NoteCitationStyle;
  onNoteCitationStyleChange?: (style: NoteCitationStyle) => void;
  contentWarnings?: DocumentSettingsContentWarnings;
  /** When set, shows the Sync tab with this content (RTK panel injected by feature container). */
  syncTab?: ReactNode;
  /** When set, shows the Sharing tab with this content (RTK panel injected by feature container). */
  sharingTab?: ReactNode;
  initialSettingsTab?: DocumentSettingsTabId;
  onSettingsTabChange?: (tab: DocumentSettingsTabId) => void;
}

/** Resets form from `initial` when the panel opens (no setState-in-effect). */
export function DocumentSettingsPanel({
  isOpen,
  onClose,
  initial,
  readOnly,
  isSaving,
  onSave,
  noteCitationStyle = 'brackets',
  onNoteCitationStyleChange,
  contentWarnings,
  syncTab,
  sharingTab,
  initialSettingsTab,
  onSettingsTabChange,
}: DocumentSettingsPanelProps) {
  const t = useTranslations();
  const [title, setTitle] = useState(initial.title);
  const [author, setAuthor] = useState(initial.author);
  const [language, setLanguage] = useState(initial.language);
  const [typography, setTypography] = useState<DocumentTypographyId>(
    resolveDocumentTypography(initial.typography).id,
  );
  const [pageLayout, setPageLayout] = useState<DocumentPageLayout>(
    sanitizePageLayout(initial.pageLayout),
  );
  const [documentType, setDocumentType] = useState<DocumentType>(initial.documentType);
  const [editorAddons, setEditorAddons] = useState(
    initial.editorAddons ?? DEFAULT_DOCUMENT_EDITOR_ADDONS,
  );
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DocumentSettingsTabId>('document');
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setTitle(initial.title);
      setAuthor(initial.author);
      setLanguage(initial.language);
      setTypography(resolveDocumentTypography(initial.typography).id);
      setPageLayout(sanitizePageLayout(initial.pageLayout));
      setDocumentType(initial.documentType);
      setEditorAddons(initial.editorAddons ?? DEFAULT_DOCUMENT_EDITOR_ADDONS);
      setError(null);
      setActiveTab(initialSettingsTab ?? 'document');
    }
  }

  const settingsTabIds = useMemo((): DocumentSettingsTabId[] => {
    const ids: DocumentSettingsTabId[] = [...BASE_SETTINGS_TAB_IDS];
    if (syncTab !== undefined) ids.push('sync');
    if (sharingTab !== undefined) ids.push('sharing');
    return ids;
  }, [syncTab, sharingTab]);

  const handleTabChange = (tab: DocumentSettingsTabId) => {
    setActiveTab(tab);
    onSettingsTabChange?.(tab);
  };

  const handleClose = () => {
    if (!isSaving) onClose();
  };

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  const typeWarnings = useMemo(
    () => computeDocumentTypeWarnings(documentType, contentWarnings),
    [documentType, contentWarnings],
  );

  const showMathAddonDisableWarning = useMemo(
    () => shouldWarnMathAddonDisabled(editorAddons, contentWarnings),
    [editorAddons, contentWarnings],
  );

  const canSave = !readOnly && !isSaving && title.trim().length > 0 && language.trim().length > 0;
  const fieldsDisabled = readOnly || isSaving;

  const tabItems = useMemo(
    () =>
      settingsTabIds.map((id) => ({
        id,
        label: t(SETTINGS_TAB_LABEL_KEYS[id]),
      })),
    [t, settingsTabIds],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t('validation.titleRequired'));
      setActiveTab('document');
      return;
    }
    setError(null);
    try {
      await onSave({
        title: trimmedTitle,
        author: author.trim(),
        language: language.trim() || 'en',
        typography,
        pageLayout: sanitizePageLayout(pageLayout),
        documentType,
        editorAddons,
      });
      onClose();
    } catch {
      setError(t('errors.savingFailed'));
    }
  };

  return (
    <Panel
      isOpen={isOpen}
      onClose={handleClose}
      title={t('documents.documentSettings')}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={isSaving} onClick={handleClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="document-settings-form" disabled={!canSave}>
            {isSaving ? t('documents.updating') : t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id="document-settings-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5"
        data-testid="document-settings-form"
      >
        {readOnly && (
          <p className="text-sm text-amber-800 dark:text-amber-200">
            {t('documents.documentSettingsReadOnly')}
          </p>
        )}

        <Tabs
          items={tabItems}
          value={activeTab}
          onChange={handleTabChange}
          ariaLabel={t('documents.documentSettings')}
          idPrefix="document-settings"
          testId="document-settings-tabs"
          tabTestIdPrefix="document-settings-tab"
        >
          <TabPanel id="document">
            <DocumentSettingsDocumentTab
              title={title}
              onTitleChange={setTitle}
              author={author}
              onAuthorChange={setAuthor}
              language={language}
              onLanguageChange={setLanguage}
              documentType={documentType}
              onDocumentTypeChange={setDocumentType}
              typeWarnings={typeWarnings}
              editorAddons={editorAddons}
              onEditorAddonsChange={setEditorAddons}
              showMathAddonDisableWarning={showMathAddonDisableWarning}
              disabled={fieldsDisabled}
            />
          </TabPanel>

          <TabPanel id="layout">
            <DocumentSettingsLayoutTab
              typography={typography}
              onTypographyChange={setTypography}
              pageLayout={pageLayout}
              onPageLayoutChange={setPageLayout}
              disabled={fieldsDisabled}
            />
          </TabPanel>

          <TabPanel id="notes">
            <DocumentSettingsNotesTab
              noteCitationStyle={noteCitationStyle}
              onNoteCitationStyleChange={onNoteCitationStyleChange}
            />
          </TabPanel>

          {syncTab !== undefined ? <TabPanel id="sync">{syncTab}</TabPanel> : null}

          {sharingTab !== undefined ? <TabPanel id="sharing">{sharingTab}</TabPanel> : null}
        </Tabs>

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </form>
    </Panel>
  );
}

/** @deprecated Use DocumentSettingsPanel */
export const DocumentSettingsModal = DocumentSettingsPanel;
