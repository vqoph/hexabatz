import type { EditorView } from '@tiptap/pm/view';
import { DOCUMENT_INTERACTIVE_ATTR } from '../helpers/documentInteractive';
import type { ViewportAnchor } from './viewportAnchor';

function readCanvasPxVar(canvas: HTMLElement, name: string): number {
  const raw = getComputedStyle(canvas).getPropertyValue(name);
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : NaN;
}

function anchorAtPos(
  view: EditorView,
  canvas: HTMLElement,
  pos: number,
  clientY: number,
): ViewportAnchor | null {
  const rootRect = canvas.getBoundingClientRect();
  try {
    const coords = view.coordsAtPos(Math.max(0, Math.min(pos, view.state.doc.content.size)));
    return { pos, offsetFromTop: coords.top - rootRect.top };
  } catch {
    return { pos, offsetFromTop: Math.max(0, clientY - rootRect.top) };
  }
}

/**
 * Resolve a pages-preview click to a document pos + viewport offset.
 * Single-page: hit-test TipTap. Facing: map sheet geometry onto the hidden source.
 */
export function resolvePagesPreviewClick(
  view: EditorView,
  canvas: HTMLElement,
  clientX: number,
  clientY: number,
): ViewportAnchor | null {
  const viewMode = canvas.getAttribute('data-view-mode');
  if (viewMode !== 'pages') return null;

  const facing = canvas.getAttribute('data-pages-layout') === 'facing';
  if (!facing) {
    const hit = view.posAtCoords({ left: clientX, top: clientY });
    if (!hit) return null;
    return anchorAtPos(view, canvas, hit.pos, clientY);
  }

  const pagePitch =
    readCanvasPxVar(canvas, '--page-height') + readCanvasPxVar(canvas, '--page-gap');
  if (!(pagePitch > 0)) return null;

  const sheets = canvas.querySelectorAll<HTMLElement>(
    ':scope > .document-page-canvas__stack .document-page-sheet',
  );
  let pageIndex = -1;
  let yInPage = 0;
  for (const sheet of sheets) {
    const rect = sheet.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      continue;
    }
    const raw = sheet.dataset.pageIndex;
    pageIndex = raw !== undefined ? Number.parseInt(raw, 10) : -1;
    yInPage = clientY - rect.top;
    break;
  }
  if (!(pageIndex >= 0)) return null;

  const sourceShell = canvas.querySelector<HTMLElement>(
    ':scope > .document-tiptap-shell[data-facing-source="true"]',
  );
  if (!sourceShell) return null;
  const sourceRect = sourceShell.getBoundingClientRect();
  const inset = Math.min(48, Math.max(12, sourceRect.width * 0.08));
  const sourceContentY = pageIndex * pagePitch + yInPage;
  const hit = view.posAtCoords({
    left: sourceRect.left + Math.min(Math.max(inset, sourceRect.width / 2), sourceRect.width - 8),
    top: sourceRect.top + sourceContentY,
  });
  if (!hit) return null;
  return anchorAtPos(view, canvas, hit.pos, clientY);
}

export function isPagesPreviewInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest(`[${DOCUMENT_INTERACTIVE_ATTR}]`) !== null;
}
