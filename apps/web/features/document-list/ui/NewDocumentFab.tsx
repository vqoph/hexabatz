import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useEffect, type ChangeEvent } from 'react';
import { useDispatch } from 'react-redux';
import { FileUp, Plus, X } from 'lucide-react';
import clsx from 'clsx';
import { DocumentPackageError, parseDocumentPackage } from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';
import { codexToDto } from '@/lib/codex/codex-mappers';
import { useToast } from '@/providers/ToastProvider';
import { baseApi } from '@/store/api/base';
import {
  DOCUMENT_IMPORT_ACCEPT,
  detectDocumentImportKind,
  importDocumentFile,
} from '@/store/api/document-exchange';
import { documentTags } from '@/store/api/tags';
import { useCreateDocumentMutation } from '@/store/store';

export function NewDocumentFab() {
  const t = useTranslations();
  const router = useRouter();
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [createDocument, { isLoading: isCreating }] = useCreateDocumentMutation();
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const isBusy = isCreating || isImporting;

  useEffect(() => {
    if (!open) return;
    // Defer so the opening click does not immediately close the dial.
    const timer = window.setTimeout(() => {
      const onPointerDown = (event: PointerEvent) => {
        if (!rootRef.current?.contains(event.target as Node)) {
          setOpen(false);
        }
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false);
      };
      window.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);
      cleanup = () => {
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
      };
    }, 0);

    let cleanup: (() => void) | undefined;
    return () => {
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, [open]);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const finishImport = (documentId: string) => {
    // Access cookie updated via Set-Cookie (membership JWT refresh)
    dispatch(baseApi.util.invalidateTags([...documentTags.invalidatesAll]));
    showToast('saved', t('documents.importSuccess'));
    router.push(`/documents/${documentId}`);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setOpen(false);
    if (!file || isBusy) return;

    const kind = detectDocumentImportKind(file);
    if (!kind) {
      showToast('error', t('documents.importUnsupportedFormat'));
      return;
    }

    setIsImporting(true);
    try {
      if (kind === 'hexabatz') {
        const text = await file.text();
        const pkg = parseDocumentPackage(text);
        const { document: doc } = pkg;
        const result = await createDocument({
          title: doc.title,
          author: doc.author,
          language: doc.language,
          typography: doc.typography,
          documentType: doc.documentType,
          pageLayout: doc.pageLayout,
          body: doc.body,
          notes: doc.notes,
          ...(doc.codex !== undefined ? { codex: codexToDto(doc.codex) } : {}),
        }).unwrap();
        finishImport(result.document.id);
        return;
      }

      const result = await importDocumentFile(file);
      finishImport(result.document.id);
    } catch (err) {
      if (err instanceof DocumentPackageError) {
        showToast('error', t('documents.importInvalidPackage'));
      } else {
        showToast('error', t('documents.importFailed'));
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3"
      data-testid="new-document-fab"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={DOCUMENT_IMPORT_ACCEPT}
        className="hidden"
        onChange={handleFileChange}
        data-testid="document-import-input"
      />

      {open ? (
        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleImportClick}
            disabled={isBusy}
            data-testid="document-import-action"
            className={clsx([
              'inline-flex items-center gap-2',
              'h-11 pl-4 pr-5',
              'rounded-full',
              'text-sm font-medium',
              'text-text-primary bg-surface',
              'border border-border-default shadow-md',
              'hover:bg-surface-hover',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              'disabled:opacity-60',
            ])}
          >
            <FileUp className="h-4 w-4" />
            {t('documents.importDocument')}
          </button>
          <Link
            href="/documents/new"
            onClick={() => setOpen(false)}
            data-testid="document-new-action"
            className={clsx([
              'inline-flex items-center gap-2',
              'h-11 pl-4 pr-5',
              'rounded-full',
              'text-sm font-medium',
              'text-text-primary bg-surface',
              'border border-border-default shadow-md',
              'hover:bg-surface-hover',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
            ])}
          >
            <Plus className="h-4 w-4" />
            {t('documents.newDocument')}
          </Link>
        </div>
      ) : null}

      <button
        type="button"
        aria-label={open ? t('common.close') : t('documents.newDocument')}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        disabled={isBusy}
        data-testid="new-document-fab-toggle"
        className={clsx([
          'flex items-center justify-center',
          'h-14 w-14',
          'rounded-full',
          'text-text-on-accent bg-accent',
          'shadow-[0_8px_16px_rgba(79,69,229,0.35)]',
          'transition-all duration-200',
          'hover:bg-accent-hover hover:scale-105',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-surface-solid',
          'disabled:opacity-60',
        ])}
      >
        {open ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
      </button>
    </div>
  );
}
