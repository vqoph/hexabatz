import type { Editor } from '@tiptap/react';
import { requireHexabatzCoreWasm, type WasmDocumentEditWindowHandle } from 'ts-shared';
import { DOCUMENT_PAGE_FLOW_REQUEST_EVENT } from '../extensions';
import { parseSegmentRanges } from '../find/documentFindCore';
import { recordEditWindowMount } from '../helpers/editorPerfCounters';

export function shouldUseEditWindow(contentUtf16Count: number): boolean {
  return requireHexabatzCoreWasm().shouldUseEditWindow(contentUtf16Count);
}

export function wireFromEditor(editor: Editor): string {
  return requireHexabatzCoreWasm().stripTypographyToWire(editor.getMarkdown());
}

/**
 * Start of the segment at `centerIndex` in `fullContent`. Prefer this over
 * {@link centerSegmentOffset} when the handle's body may already have changed
 * (e.g. rollback after splice) — pass the pre-edit snapshot instead.
 */
export function centerSegmentOffsetFromContent(
  fullContent: string,
  centerIndex: number,
  fallback = 0,
): number {
  return parseSegmentRanges(fullContent)[centerIndex]?.location ?? fallback;
}

/**
 * Start of the segment the window is centered on. The mounted range starts at the
 * *previous* slot, so using it as the preferred offset would recenter one segment back.
 */
export function centerSegmentOffset(handle: WasmDocumentEditWindowHandle): number {
  return centerSegmentOffsetFromContent(
    handle.fullContent,
    handle.centerIndex,
    handle.mountedAbsoluteRange.location,
  );
}

/**
 * Where the window should re-center for `nextMarkdown`. The old center offset is
 * expressed in the *previous* body: when a renumber grows a label before the center
 * segment, that offset lands in the preceding segment and the window slides back.
 * Same segment count means the structure is unchanged, so keep the center *index*.
 */
function preferredCenterOffset(handle: WasmDocumentEditWindowHandle, nextMarkdown: string): number {
  const nextRanges = parseSegmentRanges(nextMarkdown);
  const nextCenter = nextRanges[handle.centerIndex];
  if (nextRanges.length === handle.segmentCount && nextCenter !== undefined) {
    return nextCenter.location;
  }
  return centerSegmentOffset(handle);
}

export type SyncWindowFromFullResult = {
  handle: WasmDocumentEditWindowHandle | null;
  mountedMarkdown: string;
  remounted: boolean;
};

export function syncWindowFromFull(args: {
  nextMarkdown: string;
  currentHandle: WasmDocumentEditWindowHandle | null;
  preferredOffset?: number;
}): SyncWindowFromFullResult {
  const { nextMarkdown, currentHandle, preferredOffset } = args;

  if (!shouldUseEditWindow(nextMarkdown.length)) {
    return {
      handle: null,
      mountedMarkdown: nextMarkdown,
      remounted: false,
    };
  }

  if (currentHandle?.fullContent === nextMarkdown) {
    return {
      handle: currentHandle,
      mountedMarkdown: currentHandle.mountedMarkdown,
      remounted: false,
    };
  }

  const preferred =
    preferredOffset ?? (currentHandle ? preferredCenterOffset(currentHandle, nextMarkdown) : 0);

  const next = requireHexabatzCoreWasm().DocumentEditWindow.make(nextMarkdown, preferred);
  if (!next) {
    return {
      handle: currentHandle,
      mountedMarkdown: currentHandle?.mountedMarkdown ?? nextMarkdown,
      remounted: false,
    };
  }

  recordEditWindowMount();
  return {
    handle: next,
    mountedMarkdown: next.mountedMarkdown,
    remounted: true,
  };
}

/**
 * Applies a mounted markdown slice to TipTap.
 *
 * TipTap's React bridge may call `flushSync` during `setContent`. Do not invoke
 * this from a synchronous React lifecycle/effect path — callers that remount
 * from `useEffect` must defer (e.g. `queueMicrotask`). Event-driven remounts
 * (edge-scroll) may call it directly.
 */
export function remountEditorContent(args: { editor: Editor; mounted: string }): string {
  const { editor, mounted } = args;
  editor.commands.setContent(mounted, {
    contentType: 'markdown',
    emitUpdate: false,
  });
  let baseline = mounted;
  try {
    baseline = wireFromEditor(editor);
  } catch {
    baseline = mounted;
  }
  document.dispatchEvent(
    new CustomEvent(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, {
      bubbles: true,
      detail: { kind: 'remount' },
    }),
  );
  return baseline;
}
