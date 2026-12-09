import type { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  MessageSquare,
  Quote,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Underline as UnderlineIcon,
  ALargeSmall,
  type LucideIcon,
} from 'lucide-react';

export type FormatToggleSpec = {
  key: string;
  testId: string;
  activeName: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  /** i18n key under the root messages object (e.g. documents.formatBold). */
  labelKey:
    | 'documents.formatBold'
    | 'documents.formatItalic'
    | 'documents.formatUnderline'
    | 'documents.formatStrike'
    | 'documents.formatSuperscript'
    | 'documents.formatSubscript'
    | 'documents.formatSmallCaps'
    | 'documents.formatBulletList'
    | 'documents.formatOrderedList'
    | 'documents.formatDialogue'
    | 'documents.formatBlockquote';
};

export const STYLE_TOGGLE_SPECS: FormatToggleSpec[] = [
  {
    key: 'bold',
    testId: 'format-bold',
    activeName: 'bold',
    icon: Bold,
    labelKey: 'documents.formatBold',
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    key: 'italic',
    testId: 'format-italic',
    activeName: 'italic',
    icon: Italic,
    labelKey: 'documents.formatItalic',
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    key: 'underline',
    testId: 'format-underline',
    activeName: 'underline',
    icon: UnderlineIcon,
    labelKey: 'documents.formatUnderline',
    run: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    key: 'strike',
    testId: 'format-strike',
    activeName: 'strike',
    icon: Strikethrough,
    labelKey: 'documents.formatStrike',
    run: (editor) => editor.chain().focus().toggleStrike().run(),
  },
  {
    key: 'superscript',
    testId: 'format-superscript',
    activeName: 'superscript',
    icon: SuperscriptIcon,
    labelKey: 'documents.formatSuperscript',
    run: (editor) => editor.chain().focus().toggleSuperscript().run(),
  },
  {
    key: 'subscript',
    testId: 'format-subscript',
    activeName: 'subscript',
    icon: SubscriptIcon,
    labelKey: 'documents.formatSubscript',
    run: (editor) => editor.chain().focus().toggleSubscript().run(),
  },
  {
    key: 'smallcaps',
    testId: 'format-smallcaps',
    activeName: 'smallcaps',
    icon: ALargeSmall,
    labelKey: 'documents.formatSmallCaps',
    run: (editor) => editor.chain().focus().toggleSmallcaps().run(),
  },
];

export const STRUCTURE_TOGGLE_SPECS: FormatToggleSpec[] = [
  {
    key: 'bullet-list',
    testId: 'format-bullet-list',
    activeName: 'bulletList',
    icon: List,
    labelKey: 'documents.formatBulletList',
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    key: 'ordered-list',
    testId: 'format-ordered-list',
    activeName: 'orderedList',
    icon: ListOrdered,
    labelKey: 'documents.formatOrderedList',
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    key: 'dialogue',
    testId: 'format-dialogue',
    activeName: 'dialogue',
    icon: MessageSquare,
    labelKey: 'documents.formatDialogue',
    run: (editor) => editor.chain().focus().toggleDialogue().run(),
  },
];

export const BLOCKQUOTE_TOGGLE_SPEC: FormatToggleSpec = {
  key: 'blockquote',
  testId: 'format-blockquote',
  activeName: 'blockquote',
  icon: Quote,
  labelKey: 'documents.formatBlockquote',
  run: (editor) => editor.chain().focus().toggleBlockquote().run(),
};
