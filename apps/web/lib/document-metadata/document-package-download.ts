import {
  DOCUMENT_PACKAGE_EXTENSION,
  buildDocumentPackage,
  documentPackageFileStem,
  serializeDocumentPackage,
  type DocumentPackageDocumentV1,
} from 'ts-shared';

/** Trigger a browser download of a Hexabatz document package (`.hexabatz`). */
export function downloadDocumentPackage(document: DocumentPackageDocumentV1): void {
  const pkg = buildDocumentPackage(document);
  const blob = new Blob([serializeDocumentPackage(pkg)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = `${documentPackageFileStem(document.title)}${DOCUMENT_PACKAGE_EXTENSION}`;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
