import { memo } from 'react';
import clsx from 'clsx';
import type { NodeProps } from '@xyflow/react';
import { Handle, Position } from '@xyflow/react';
import type { CodexCardColor } from 'ts-shared';
import {
  CodexPostItCardFace,
  codexPostItDisplayFromCard,
  codexPostItShellClassName,
  codexPostItShellDataColor,
  codexPostItShellStyle,
  type CodexPostItCardDisplay,
} from '@/components/DocumentCodex/post-it/CodexPostItCard';
import { CodexPostItHoverDeleteButton } from '@/components/DocumentCodex/post-it/CodexPostItHoverDeleteButton';

export type CodexPostItNodeData = CodexPostItCardDisplay & {
  onDelete?: () => void;
};

function CodexPostItFlowNodeComponent({ id, data }: NodeProps) {
  const nodeData = data as CodexPostItNodeData;

  return (
    <div
      className={clsx(codexPostItShellClassName('a'), 'codex-post-it-hover-root')}
      data-color={codexPostItShellDataColor(nodeData.color)}
      style={codexPostItShellStyle(nodeData.color)}
    >
      <Handle type="target" position={Position.Top} className="codex-post-it-handle" />
      <CodexPostItCardFace
        title={nodeData.title}
        tags={nodeData.tags}
        layer={nodeData.layer}
        excerpt={nodeData.excerpt}
      />
      {nodeData.onDelete ? (
        <CodexPostItHoverDeleteButton
          onDelete={nodeData.onDelete}
          testId={`codex-card-delete-${id}`}
        />
      ) : null}
      <Handle type="source" position={Position.Bottom} className="codex-post-it-handle" />
    </div>
  );
}

export const CodexPostItFlowNode = memo(CodexPostItFlowNodeComponent);

export function codexPostItNodeDataFromCard(card: {
  title: string;
  body: string;
  tags?: string[];
  kind?: string;
  layer?: 'fabula' | 'sjuzhet';
  color?: CodexCardColor;
}): CodexPostItCardDisplay {
  return codexPostItDisplayFromCard(card);
}
