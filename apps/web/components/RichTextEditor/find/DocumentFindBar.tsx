import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, ChevronRight, ChevronUp, Loader2, X } from 'lucide-react';
import { useLocale, useTranslations } from '@/i18n/hooks';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import {
  canApplyDocumentFindReplace,
  isFindMatchCapReached,
  isFindQueryActionable,
  MAX_FIND_MATCHES,
  MIN_FIND_QUERY_LENGTH,
  type DocumentFindState,
} from './documentFindCore';

type DocumentFindBarProps = {
  state: DocumentFindState;
  onQueryChange: (value: string) => void;
  onReplacementChange: (value: string) => void;
  onCaseSensitiveChange: (value: boolean) => void;
  onShowReplaceChange: (value: boolean) => void;
  onPrevious: () => void;
  onNext: () => void;
  onReplace: () => void;
  onReplaceAll: () => void;
  onClose: () => void;
  disabled?: boolean;
};

/**
 * Mount only while find is open (parent gates on `state.isOpen`) so draft
 * initializes from `state.query` without a syncing effect.
 */
export function DocumentFindBar({
  state,
  onQueryChange,
  onReplacementChange,
  onCaseSensitiveChange,
  onShowReplaceChange,
  onPrevious,
  onNext,
  onReplace,
  onReplaceAll,
  onClose,
  disabled = false,
}: DocumentFindBarProps) {
  const t = useTranslations();
  const locale = useLocale();
  const findInputRef = useRef<HTMLInputElement>(null);
  const previouslyFocusedRef = useRef<Element | null>(null);
  // Local draft so keystrokes paint immediately without waiting on parent setState
  // (find-decoration work must not share that commit).
  const [draftQuery, setDraftQuery] = useState(state.query);
  const [seedRevision, setSeedRevision] = useState(state.querySeedRevision);
  // Seed-from-selection while the bar stays mounted — never mirror state.query
  // (that races ahead-of-parent typing when a scan commits the prior keystroke).
  if (state.querySeedRevision !== seedRevision) {
    setSeedRevision(state.querySeedRevision);
    setDraftQuery(state.query);
  }

  useEffect(() => {
    previouslyFocusedRef.current = document.activeElement;
    findInputRef.current?.focus();
    findInputRef.current?.select();
    return () => {
      const previous = previouslyFocusedRef.current;
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus();
      }
    };
  }, []);

  const formatMatchTotal = (count: number): string | number => {
    if (!isFindMatchCapReached(count)) return count;
    return t('documents.findMatchTotalCapped', {
      cap: MAX_FIND_MATCHES.toLocaleString(locale),
    });
  };

  const searchingLabel = (() => {
    const base =
      state.searchPhase === 'full'
        ? t('documents.findSearchingFull')
        : t('documents.findSearchingVisible');
    if (state.matches.length > 0) {
      return `${base} · ${formatMatchTotal(state.matches.length)}`;
    }
    return base;
  })();

  const showMinLengthHint = draftQuery.trim().length > 0 && !isFindQueryActionable(draftQuery);

  const matchLabel = (() => {
    if (state.isSearching) {
      return searchingLabel;
    }
    if (showMinLengthHint) {
      return t('documents.findQueryMinLength', { min: MIN_FIND_QUERY_LENGTH });
    }
    if (state.matches.length === 0) {
      if (!isFindQueryActionable(draftQuery)) return '';
      return t('documents.findNoMatches');
    }
    return t('documents.findMatchCount', {
      current: state.activeIndex + 1,
      total: formatMatchTotal(state.matches.length),
    });
  })();

  const navDisabled = disabled || state.matches.length === 0;

  const replaceDisabled = disabled || !canApplyDocumentFindReplace(state);

  const findIconClassName = 'size-4';

  return (
    <div
      className={clsx(
        'flex flex-col gap-2 border-b border-border-default bg-surface px-4 py-[0.65rem]',
        'shadow-[var(--find-bar-shadow)]',
      )}
      data-testid="document-find-bar"
      role="search"
      aria-label={t('documents.findInDocument')}
      aria-busy={state.isSearching || undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {!disabled ? (
          <IconButton
            onClick={() => onShowReplaceChange(!state.showReplace)}
            aria-expanded={state.showReplace}
            aria-label={t('documents.findShowReplace')}
            data-testid="document-find-toggle-replace"
          >
            {state.showReplace ? (
              <ChevronDown className={findIconClassName} />
            ) : (
              <ChevronRight className={findIconClassName} />
            )}
          </IconButton>
        ) : null}
        <label className="sr-only" htmlFor="document-find-query">
          {t('documents.findPlaceholder')}
        </label>
        <Input
          ref={findInputRef}
          id="document-find-query"
          type="search"
          size="sm"
          value={draftQuery}
          onChange={(event) => {
            const value = event.target.value;
            // Paint the draft in this turn; defer scan scheduling so UniFFI /
            // debounce setup cannot block the find-input commit (source mode).
            setDraftQuery(value);
            setTimeout(() => onQueryChange(value), 0);
          }}
          placeholder={t('documents.findPlaceholder')}
          className="min-w-48 flex-1 basis-48 bg-surface"
          disabled={disabled}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (event.shiftKey) onPrevious();
              else onNext();
            }
          }}
        />
        {state.isSearching ? (
          <Loader2 className="size-4 shrink-0 animate-spin text-icon-muted" aria-hidden />
        ) : null}
        <span
          className={clsx(
            'min-w-[5.5rem] whitespace-nowrap text-[0.8125rem]',
            state.isSearching
              ? 'font-semibold text-text-secondary dark:text-text-primary'
              : 'text-icon-muted',
          )}
          aria-live="polite"
        >
          {matchLabel}
        </span>
        <div className="inline-flex items-center gap-1">
          <IconButton
            onClick={onPrevious}
            disabled={navDisabled}
            aria-label={t('documents.findPrevious')}
            className="disabled:cursor-not-allowed"
          >
            <ChevronUp className={findIconClassName} />
          </IconButton>
          <IconButton
            onClick={onNext}
            disabled={navDisabled}
            aria-label={t('documents.findNext')}
            className="disabled:cursor-not-allowed"
          >
            <ChevronDown className={findIconClassName} />
          </IconButton>
        </div>
        <label className="inline-flex items-center gap-[0.35rem] whitespace-nowrap text-[0.8125rem] text-text-secondary">
          <Checkbox
            checked={state.caseSensitive}
            onChange={(event) => onCaseSensitiveChange(event.target.checked)}
            disabled={disabled}
          />
          <span>{t('documents.findMatchCase')}</span>
        </label>
        <IconButton onClick={onClose} aria-label={t('documents.findClose')}>
          <X className={findIconClassName} />
        </IconButton>
      </div>

      {state.showReplace && (
        <div className="flex flex-wrap items-center gap-2 pt-[0.15rem]">
          <label className="sr-only" htmlFor="document-find-replacement">
            {t('documents.replacePlaceholder')}
          </label>
          <Input
            id="document-find-replacement"
            type="text"
            size="sm"
            value={state.replacement}
            onChange={(event) => onReplacementChange(event.target.value)}
            placeholder={t('documents.replacePlaceholder')}
            className="min-w-48 flex-1 basis-48 bg-surface"
            disabled={disabled}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (event.getModifierState('Alt')) onReplaceAll();
                else onReplace();
              }
            }}
          />
          <div className="inline-flex items-center gap-1">
            <Button
              type="button"
              variant="secondary"
              onClick={onReplace}
              disabled={replaceDisabled}
            >
              {t('documents.replace')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onReplaceAll}
              disabled={replaceDisabled}
            >
              {t('documents.replaceAll')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
