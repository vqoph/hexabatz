import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import { BookOpen, Circle, Drama } from 'lucide-react';
import { useTranslations } from '@/i18n/hooks';

export type CodexGroupNodeData = {
  label: string;
  labelKey?: string;
  width: number;
  height: number;
};

function CodexGroupFlowNodeComponent({ data }: NodeProps) {
  const t = useTranslations();
  const nodeData = data as CodexGroupNodeData;
  const title = nodeData.labelKey
    ? t(nodeData.labelKey)
    : nodeData.label.trim()
      ? nodeData.label
      : t('codex.untaggedStack');

  return (
    <div
      className="box-border rounded-xl border border-dashed border-border-default/80 bg-surface/40"
      style={{ width: nodeData.width, height: nodeData.height }}
    >
      <div
        className="pointer-events-none flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary truncate"
        title={title}
      >
        {nodeData.labelKey === 'codex.layerFabula' ? (
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : null}
        {nodeData.labelKey === 'codex.layerSjuzhet' ? (
          <Drama className="h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : null}
        {nodeData.labelKey === 'codex.layerUnset' ? (
          <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : null}
        <span className="truncate">{title}</span>
      </div>
    </div>
  );
}

export const CodexGroupFlowNode = memo(CodexGroupFlowNodeComponent);
