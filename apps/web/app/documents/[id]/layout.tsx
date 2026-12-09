'use client';

import { DocumentSidebarContainer } from '@/features/document-editor/ui/DocumentSidebarContainer';
import { DocumentProvider } from './_provider';
import { DocumentEditorView } from '@/features/document-editor/ui/DocumentEditorView';
import { useParams } from 'next/navigation';

export default function DocumentLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const documentId = params.id as string;

  return (
    <DocumentProvider>
      <div className="flex h-screen overflow-hidden">
        <DocumentSidebarContainer documentId={documentId} />
        <main className="flex-1 min-h-0 overflow-hidden relative">
          <DocumentEditorView />
          {/* Keep the active segment mounted for routing; UI is owned by DocumentEditorView. */}
          <div hidden aria-hidden>
            {children}
          </div>
        </main>
      </div>
    </DocumentProvider>
  );
}
