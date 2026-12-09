import clsx from 'clsx';
import {
  BookPlus,
  BookType,
  ChevronsDownUp,
  ChevronsUpDown,
  Link as LinkIcon,
  Sigma,
  StickyNote,
} from 'lucide-react';
import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from '@/i18n/hooks';
import { sanitizeEditorLinkHref } from '@/lib/editor/safe-editor-link';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import {
  type DocumentEditorAddons,
  type DocumentType,
  DEFAULT_DOCUMENT_EDITOR_ADDONS,
  canDocumentHaveHeadings,
  canDocumentHaveLinks,
  canDocumentHaveBlockquotes,
  canDocumentHaveChapters,
  canDocumentHaveNotes,
} from 'ts-shared';
import { applyMathInsert } from '../helpers/applyMathInsert';
import {
  formatToolbarClassName,
  formatToolbarIconClassName,
} from '../helpers/formatToolbarClasses';
import { CitationInsertModal } from './CitationInsertModal';
import { FormatHeadingMenu } from './FormatHeadingMenu';
import { FormatToolbarButton } from './FormatToolbarButton';
import { FormatToolbarGroup } from './FormatToolbarGroup';
import { MathInsertModal, type MathInsertMode } from './MathInsertModal';
import { EditorToggleToolbarButton } from './toolbar/EditorToggleToolbarButton';
import {
  BLOCKQUOTE_TOGGLE_SPEC,
  STYLE_TOGGLE_SPECS,
  STRUCTURE_TOGGLE_SPECS,
  type FormatToggleSpec,
} from './toolbar/formatToggleSpecs';

type EditorToolbarProps = {
  editor: Editor | null;
  mode: EditorMode;
  disabled?: boolean;
  documentType?: DocumentType;
  editorAddons?: DocumentEditorAddons;
  onInsertChapter?: () => void;
  onInsertNote?: () => void;
  /** Scroll-mode only: fold / unfold every chapter endnotes group. */
  onFoldAllNotes?: () => void;
  allNotesCollapsed?: boolean;
  /** Collapse format groups behind chevrons (narrow editor pane / mobile layout). */
  collapseGroups?: boolean;
};

export function EditorToolbar({
  editor,
  mode,
  disabled = false,
  documentType = 'publication',
  editorAddons = DEFAULT_DOCUMENT_EDITOR_ADDONS,
  onInsertChapter,
  onInsertNote,
  onFoldAllNotes,
  allNotesCollapsed = false,
  collapseGroups = false,
}: EditorToolbarProps) {
  const t = useTranslations();
  const [citationModalOpen, setCitationModalOpen] = useState(false);
  const [mathModalOpen, setMathModalOpen] = useState(false);
  const [mathModalMode, setMathModalMode] = useState<MathInsertMode>('inline');
  const [mathModalLatex, setMathModalLatex] = useState('');
  const [mathModalEditing, setMathModalEditing] = useState(false);
  const formatDisabled = disabled || mode !== 'visual' || !editor;
  const mathEnabled = editorAddons.math;

  const showHeadings = canDocumentHaveHeadings(documentType);
  const showLinks = canDocumentHaveLinks(documentType);
  const showBlockquotes = canDocumentHaveBlockquotes(documentType);
  const showChapter = canDocumentHaveChapters(documentType) && onInsertChapter;
  const showNote = canDocumentHaveNotes(documentType) && onInsertNote;

  const expandLabel = t('documents.formatToolbarExpandGroup');
  const collapseLabel = t('documents.formatToolbarCollapseGroup');

  const promptLink = () => {
    if (!editor || formatDisabled) return;
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt(t('documents.formatLinkPrompt'), previous ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const href = sanitizeEditorLinkHref(url);
    if (!href) {
      window.alert(t('documents.formatLinkInvalid'));
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
  };

  const openMathModal = (preferredMode: MathInsertMode) => {
    if (!editor || formatDisabled) return;
    if (editor.isActive('mathInline')) {
      const latex = (editor.getAttributes('mathInline').latex as string | undefined) ?? '';
      setMathModalLatex(latex);
      setMathModalMode('inline');
      setMathModalEditing(true);
    } else if (editor.isActive('mathBlock')) {
      const latex = (editor.getAttributes('mathBlock').latex as string | undefined) ?? '';
      setMathModalLatex(latex);
      setMathModalMode('display');
      setMathModalEditing(true);
    } else {
      setMathModalLatex('');
      setMathModalMode(preferredMode);
      setMathModalEditing(false);
    }
    setMathModalOpen(true);
  };

  const confirmMath = (latex: string, nextMode: MathInsertMode) => {
    if (!editor) return;
    applyMathInsert(editor, latex, nextMode);
    setMathModalOpen(false);
  };

  const openCitationModal = () => {
    if (!editor || formatDisabled) return;
    setCitationModalOpen(true);
  };

  const confirmCitation = (key: string, locator: string) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertCitation(key, locator || null)
      .run();
    setCitationModalOpen(false);
  };

  const foldLabel = allNotesCollapsed ? t('documents.unfoldAllNotes') : t('documents.foldAllNotes');

  const renderToggle = (spec: FormatToggleSpec) => (
    <EditorToggleToolbarButton
      key={spec.key}
      editor={editor}
      disabled={formatDisabled}
      label={t(spec.labelKey)}
      testId={spec.testId}
      activeName={spec.activeName}
      run={spec.run}
      icon={spec.icon}
    />
  );

  const styleActions = STYLE_TOGGLE_SPECS.map(renderToggle);

  const structureActions = [
    showHeadings ? (
      <FormatHeadingMenu key="heading-menu" editor={editor} disabled={formatDisabled} />
    ) : null,
    ...STRUCTURE_TOGGLE_SPECS.map(renderToggle),
    ...(showBlockquotes ? [renderToggle(BLOCKQUOTE_TOGGLE_SPEC)] : []),
  ];

  const insertActions = [
    showLinks ? (
      <FormatToolbarButton
        key="link"
        label={t('documents.formatLink')}
        active={editor?.isActive('link')}
        disabled={formatDisabled}
        testId="format-link"
        onClick={promptLink}
      >
        <LinkIcon className={formatToolbarIconClassName} />
      </FormatToolbarButton>
    ) : null,
    showNote ? (
      <FormatToolbarButton
        key="insert-note"
        label={t('documents.insertNote')}
        disabled={disabled}
        testId="insert-note"
        onClick={onInsertNote!}
      >
        <StickyNote className={formatToolbarIconClassName} />
      </FormatToolbarButton>
    ) : null,
    showChapter ? (
      <FormatToolbarButton
        key="insert-chapter"
        label={t('documents.insertChapter')}
        disabled={disabled}
        testId="insert-chapter"
        onClick={onInsertChapter!}
      >
        <BookPlus className={formatToolbarIconClassName} />
      </FormatToolbarButton>
    ) : null,
    onFoldAllNotes ? (
      <FormatToolbarButton
        key="fold-notes"
        label={foldLabel}
        disabled={disabled}
        testId="document-fold-all-notes"
        onClick={onFoldAllNotes}
      >
        {allNotesCollapsed ? (
          <ChevronsUpDown className={formatToolbarIconClassName} />
        ) : (
          <ChevronsDownUp className={formatToolbarIconClassName} />
        )}
      </FormatToolbarButton>
    ) : null,
    <FormatToolbarButton
      key="citation"
      label={t('documents.formatCitation')}
      active={editor?.isActive('citation')}
      disabled={formatDisabled}
      testId="format-citation"
      onClick={openCitationModal}
    >
      <BookType className={formatToolbarIconClassName} />
    </FormatToolbarButton>,
  ];

  const mathActions = mathEnabled
    ? [
        <FormatToolbarButton
          key="math-inline"
          label={t('documents.formatMathInline')}
          active={editor?.isActive('mathInline')}
          disabled={formatDisabled}
          testId="format-math-inline"
          onClick={() => openMathModal('inline')}
        >
          <Sigma className={formatToolbarIconClassName} />
        </FormatToolbarButton>,
        <FormatToolbarButton
          key="math-block"
          label={t('documents.formatMathBlock')}
          active={editor?.isActive('mathBlock')}
          disabled={formatDisabled}
          testId="format-math-block"
          onClick={() => openMathModal('display')}
        >
          <Sigma className={formatToolbarIconClassName} strokeWidth={2.5} />
        </FormatToolbarButton>,
      ]
    : [];

  const hasStructureGroup = structureActions.some(Boolean);
  const hasInsertGroup = insertActions.some(Boolean);

  return (
    <>
      <div
        className={clsx('document-format-toolbar', formatToolbarClassName)}
        role="toolbar"
        aria-label={t('documents.formatToolbar')}
        data-testid="document-format-toolbar"
      >
        <FormatToolbarGroup
          groupId="style"
          groupLabel={t('documents.formatToolbarGroupStyle')}
          expandLabel={expandLabel}
          collapseLabel={collapseLabel}
          collapseEnabled={collapseGroups}
          showSeparatorAfter={hasStructureGroup}
          actions={styleActions}
        />
        {hasStructureGroup ? (
          <FormatToolbarGroup
            groupId="structure"
            groupLabel={t('documents.formatToolbarGroupStructure')}
            expandLabel={expandLabel}
            collapseLabel={collapseLabel}
            collapseEnabled={collapseGroups}
            showSeparatorAfter={hasInsertGroup}
            actions={structureActions}
          />
        ) : null}
        {hasInsertGroup ? (
          <FormatToolbarGroup
            groupId="insert"
            groupLabel={t('documents.formatToolbarGroupInsert')}
            expandLabel={expandLabel}
            collapseLabel={collapseLabel}
            collapseEnabled={collapseGroups}
            showSeparatorAfter={mathEnabled}
            actions={insertActions}
          />
        ) : null}
        {mathEnabled ? (
          <FormatToolbarGroup
            groupId="math"
            groupLabel={t('documents.formatToolbarGroupMath')}
            expandLabel={expandLabel}
            collapseLabel={collapseLabel}
            collapseEnabled={collapseGroups}
            actions={mathActions}
          />
        ) : null}
      </div>
      <CitationInsertModal
        isOpen={citationModalOpen}
        onClose={() => setCitationModalOpen(false)}
        onConfirm={confirmCitation}
      />
      <MathInsertModal
        isOpen={mathModalOpen}
        onClose={() => setMathModalOpen(false)}
        onConfirm={confirmMath}
        initialLatex={mathModalLatex}
        initialMode={mathModalMode}
        isEditing={mathModalEditing}
      />
    </>
  );
}
