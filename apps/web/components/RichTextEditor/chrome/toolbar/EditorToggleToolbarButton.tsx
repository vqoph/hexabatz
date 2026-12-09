import type { Editor } from '@tiptap/react';
import type { LucideIcon } from 'lucide-react';
import { FormatToolbarButton } from '../FormatToolbarButton';
import { formatToolbarIconClassName } from '../../helpers/formatToolbarClasses';

export type EditorToggleToolbarButtonProps = {
  editor: Editor | null;
  disabled: boolean;
  label: string;
  testId: string;
  /** Name passed to editor.isActive(...) */
  activeName: string;
  run: (editor: Editor) => void;
  icon: LucideIcon;
  iconProps?: { strokeWidth?: number };
};

export function EditorToggleToolbarButton({
  editor,
  disabled,
  label,
  testId,
  activeName,
  run,
  icon: Icon,
  iconProps,
}: EditorToggleToolbarButtonProps) {
  return (
    <FormatToolbarButton
      label={label}
      active={editor?.isActive(activeName)}
      disabled={disabled}
      testId={testId}
      onClick={() => {
        if (!editor) return;
        run(editor);
      }}
    >
      <Icon className={formatToolbarIconClassName} {...iconProps} />
    </FormatToolbarButton>
  );
}
