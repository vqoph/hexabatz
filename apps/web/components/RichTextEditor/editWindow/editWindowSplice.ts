import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import {
  decideEditWindowPersist,
  shouldRejectAssembledBodyShrink,
} from './editWindowPersistPolicy';
import { centerSegmentOffsetFromContent } from './editWindowWasmSync';

export type SpliceLocalResult =
  | { kind: 'unchanged' }
  | { kind: 'applied'; fullContent: string; localMarkdown: string }
  | { kind: 'rejected' };

export function spliceLocalMarkdown(args: {
  win: WasmDocumentEditWindowHandle;
  localMarkdown: string;
  editorBaseline: string;
}): SpliceLocalResult {
  const { win, localMarkdown, editorBaseline } = args;

  const decision = decideEditWindowPersist({
    localMarkdown,
    mountedMarkdown: editorBaseline,
  });
  if (decision.action === 'ignore') {
    if (
      process.env.NODE_ENV === 'development' &&
      localMarkdown !== editorBaseline &&
      localMarkdown.trimEnd() !== editorBaseline.trimEnd()
    ) {
      console.debug('[edit-window] splice ignored by persist policy', {
        localLength: localMarkdown.length,
        baselineLength: editorBaseline.length,
        wasmMountedLength: win.mountedMarkdown.length,
      });
    }
    return { kind: 'unchanged' };
  }

  const previousFull = win.fullContent;
  const previousCenterIndex = win.centerIndex;
  win.splice(decision.localMarkdown);
  if (
    shouldRejectAssembledBodyShrink({
      previousFull,
      nextFull: win.fullContent,
    })
  ) {
    win.replaceFullContent(
      previousFull,
      centerSegmentOffsetFromContent(previousFull, previousCenterIndex),
    );
    return { kind: 'rejected' };
  }

  return {
    kind: 'applied',
    fullContent: win.fullContent,
    localMarkdown: decision.localMarkdown,
  };
}
