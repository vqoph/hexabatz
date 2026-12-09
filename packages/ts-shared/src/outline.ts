export type OutlineNodeType = 'heading' | 'section';

export type OutlineHeading = {
  type: OutlineNodeType;
  level: number;
  title: string;
  /** 1-based line number in the source markdown. */
  line: number;
};

export type DocumentOutline = {
  headings: OutlineHeading[];
};

/** Editor node a markdown line renders as; mirrors core `OutlineLineTarget`. */
export type OutlineLineTarget =
  | { kind: 'chapterMarker'; index: number }
  | { kind: 'noteLink'; noteId: string }
  | { kind: 'heading'; index: number };
