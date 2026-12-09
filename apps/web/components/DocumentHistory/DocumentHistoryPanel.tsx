import clsx from 'clsx';
import { useMemo } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Collapse } from '@/components/ui/Collapse';
import { useTranslations } from '@/i18n/hooks';
import {
  collapseUnchangedLines,
  codexFileToDiffText,
  diffLines,
  summarizeDiff,
  type CodexFile,
  type DiffDisplayLine,
  type DiffSummary,
} from 'ts-shared';
import type { DocumentCodexDto, DocumentRevisionCheckpointDto } from '@/store/api/generated';
import { codexFromDto } from '@/lib/codex/codex-mappers';

export interface DocumentHistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  checkpoints: DocumentRevisionCheckpointDto[];
  selectedRevision: number | null;
  /** Pass `null` to collapse the open version. */
  onSelectRevision: (revision: number | null) => void;
  selectedBody: string | null;
  currentBody: string;
  /** Snapshot Codex DTO when present; `undefined` while loading or on legacy envelopes. */
  selectedCodex?: DocumentCodexDto;
  currentCodex: CodexFile;
  /** When false, the Codex diff section is hidden (document type has no Codex). */
  showCodexDiff?: boolean;
  isLoadingList?: boolean;
  isLoadingSnapshot?: boolean;
  isRestoring?: boolean;
  isReadOnly?: boolean;
  onRestore: () => void;
}

function formatTimestamp(iso: string, locale: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function useLineDiff(before: string | null, after: string) {
  const diff = useMemo(() => {
    if (before === null) return null;
    return diffLines(before, after);
  }, [after, before]);

  const summary = diff ? summarizeDiff(diff) : null;
  const displayDiff = useMemo(() => (diff === null ? null : collapseUnchangedLines(diff)), [diff]);
  return { diff, summary, displayDiff };
}

export function DocumentHistoryPanel({
  isOpen,
  onClose,
  checkpoints,
  selectedRevision,
  onSelectRevision,
  selectedBody,
  currentBody,
  selectedCodex,
  currentCodex,
  showCodexDiff = true,
  isLoadingList = false,
  isLoadingSnapshot = false,
  isRestoring = false,
  isReadOnly = false,
  onRestore,
}: DocumentHistoryPanelProps) {
  const t = useTranslations();
  const locale = typeof document !== 'undefined' ? document.documentElement.lang || 'en' : 'en';

  const bodyDiff = useLineDiff(selectedBody, currentBody);

  const selectedCodexText = useMemo(() => {
    if (selectedBody === null) return null;
    // Legacy snapshots omit `codex` — treat as empty for a sensible line diff.
    return codexFileToDiffText(selectedCodex !== undefined ? codexFromDto(selectedCodex) : null);
  }, [selectedBody, selectedCodex]);

  const currentCodexText = useMemo(() => codexFileToDiffText(currentCodex), [currentCodex]);
  const codexDiff = useLineDiff(selectedCodexText, currentCodexText);

  const labelFor = (kind: DocumentRevisionCheckpointDto['kind']) => {
    if (kind === 'manual') return t('documents.historyKindManual');
    if (kind === 'restore') return t('documents.historyKindRestore');
    return t('documents.historyKindAuto');
  };

  return (
    <Panel isOpen={isOpen} onClose={onClose} title={t('documents.historyTitle')}>
      <div className="space-y-6" data-testid="document-history-panel">
        <p className="text-sm text-text-muted">{t('documents.historyHint')}</p>

        {isLoadingList ? (
          <p className="text-sm text-text-muted">{t('common.loading')}</p>
        ) : checkpoints.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <History className="h-8 w-8 text-text-muted/40" />
            <p className="text-sm text-text-muted">{t('documents.historyEmpty')}</p>
          </div>
        ) : (
          <ul className="space-y-2" data-testid="document-history-list">
            {checkpoints.map((checkpoint) => {
              const selected = checkpoint.revision === selectedRevision;
              return (
                <li key={checkpoint.id}>
                  <Collapse
                    title={labelFor(checkpoint.kind)}
                    subtitle={formatTimestamp(checkpoint.createdAt, locale)}
                    trailing={`r${checkpoint.revision}`}
                    open={selected}
                    onOpenChange={(next) => onSelectRevision(next ? checkpoint.revision : null)}
                    testId={`document-history-item-${checkpoint.revision}`}
                  >
                    <div className="space-y-5">
                      <HistoryDiffSection
                        testId="document-history-diff"
                        title={t('documents.historyDiff')}
                        hint={t('documents.historyDiffHint')}
                        collapsedLabel={(count) => t('documents.historyDiffCollapsed', { count })}
                        noDiffLabel={t('documents.historyNoDiff')}
                        loadingLabel={t('common.loading')}
                        isLoading={isLoadingSnapshot}
                        summary={bodyDiff.summary}
                        displayDiff={bodyDiff.displayDiff}
                      />
                      {showCodexDiff ? (
                        <HistoryDiffSection
                          testId="document-history-codex-diff"
                          title={t('documents.historyCodexDiff')}
                          hint={
                            selectedCodex === undefined && selectedBody !== null
                              ? t('documents.historyCodexLegacy')
                              : t('documents.historyCodexDiffHint')
                          }
                          collapsedLabel={(count) => t('documents.historyDiffCollapsed', { count })}
                          noDiffLabel={t('documents.historyCodexNoDiff')}
                          loadingLabel={t('common.loading')}
                          isLoading={isLoadingSnapshot}
                          summary={codexDiff.summary}
                          displayDiff={codexDiff.displayDiff}
                        />
                      ) : null}
                      {!isReadOnly ? (
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            onClick={onRestore}
                            disabled={isRestoring || isLoadingSnapshot}
                            data-testid="document-history-restore"
                          >
                            <RotateCcw className="mr-1.5 inline-block h-4 w-4" />
                            {isRestoring
                              ? t('documents.historyRestoring')
                              : t('documents.historyRestore')}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </Collapse>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function HistoryDiffSection({
  testId,
  title,
  hint,
  collapsedLabel,
  noDiffLabel,
  loadingLabel,
  isLoading,
  summary,
  displayDiff,
}: {
  testId: string;
  title: string;
  hint: string;
  collapsedLabel: (count: number) => string;
  noDiffLabel: string;
  loadingLabel: string;
  isLoading: boolean;
  summary: DiffSummary | null;
  displayDiff: DiffDisplayLine[] | null;
}) {
  return (
    <section className="space-y-3" data-testid={testId} aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        {summary ? (
          <span className="text-xs tabular-nums text-text-muted">
            <span className="text-emerald-600 dark:text-emerald-400">+{summary.additions}</span>
            {' / '}
            <span className="text-rose-600 dark:text-rose-400">−{summary.deletions}</span>
          </span>
        ) : null}
      </div>
      <p className="text-xs text-text-muted">{hint}</p>
      {isLoading ? (
        <p className="text-sm text-text-muted">{loadingLabel}</p>
      ) : displayDiff === null ? null : summary &&
        summary.additions === 0 &&
        summary.deletions === 0 ? (
        <p className="text-sm text-text-muted">{noDiffLabel}</p>
      ) : (
        <pre
          className={clsx(
            'max-h-64 overflow-auto rounded-md border',
            'border-border-default',
            'bg-surface-solid',
            'p-3 text-xs leading-5 font-mono',
          )}
        >
          {displayDiff.map((line, index) =>
            line.kind === 'collapse' ? (
              <div
                key={`collapse-${index}-${line.omittedCount}`}
                className="select-none py-1 text-center italic text-text-muted"
                data-testid={`${testId}-collapse`}
              >
                {collapsedLabel(line.omittedCount)}
              </div>
            ) : (
              <div
                // Stable enough for preview; lines are ephemeral.
                key={`${line.kind}-${index}-${line.leftLine ?? ''}-${line.rightLine ?? ''}`}
                className={clsx(
                  'whitespace-pre-wrap break-words',
                  line.kind === 'add' &&
                    'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
                  line.kind === 'remove' &&
                    'bg-rose-100/80 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200',
                  line.kind === 'equal' && 'text-text-muted',
                )}
              >
                <span className="mr-2 select-none opacity-60">
                  {line.kind === 'add' ? '+' : line.kind === 'remove' ? '−' : ' '}
                </span>
                {line.text || ' '}
              </div>
            ),
          )}
        </pre>
      )}
    </section>
  );
}
