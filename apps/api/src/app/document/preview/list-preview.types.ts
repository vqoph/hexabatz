/** Server-only shape for list thumbnail render (`buildListPreviewBlocks`). */
export type ListPreviewJson = {
  blocks: Array<{
    kind: string;
    level?: number;
    ordered?: boolean;
    spans: Array<{ text: string; bold?: boolean; italic?: boolean }>;
  }>;
};
