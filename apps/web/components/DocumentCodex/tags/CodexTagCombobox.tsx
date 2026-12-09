import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, ChevronsUpDown } from 'lucide-react';
import {
  canCreateCodexTagLabel,
  filterSuggestedTags,
  normalizeTagLabel,
  orderSuggestedCodexTags,
  tagKey,
  type CodexCard,
} from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';
import { CodexComboboxTagFitRow } from '@/components/DocumentCodex/tags/CodexComboboxTagFitRow';
import { CodexSelectedTagsRow } from '@/components/DocumentCodex/tags/CodexSelectedTagsRow';
import { CodexTagChip } from '@/components/DocumentCodex/tags/CodexTagChip';
import { useSuggestDocumentCodexTagsMutation } from '@/store/api/generated';

const PAGE_SIZE = 20;
const SUGGEST_DEBOUNCE_MS = 300;

export type CodexTagComboboxProps = {
  documentId: string;
  selected: string[];
  currentCard: Pick<CodexCard, 'id' | 'title' | 'body' | 'tags' | 'kind'>;
  isReadOnly: boolean;
  onChange: (tags: string[]) => void;
};

export function CodexTagCombobox({
  documentId,
  selected,
  currentCard,
  isReadOnly,
  onChange,
}: CodexTagComboboxProps) {
  const t = useTranslations();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [fetchSuggestions, { data, isLoading: isFetching }] = useSuggestDocumentCodexTagsMutation();

  const draftKey = useMemo(
    () =>
      JSON.stringify({
        cardId: currentCard.id,
        title: currentCard.title,
        body: currentCard.body,
        kind: currentCard.kind,
        tags: selected,
      }),
    [currentCard.id, currentCard.title, currentCard.body, currentCard.kind, selected],
  );

  useEffect(() => {
    if (isReadOnly || !documentId) return;
    const timer = setTimeout(() => {
      void fetchSuggestions({
        id: documentId,
        suggestCodexTagsBodyDto: {
          cardId: currentCard.id,
          title: currentCard.title,
          body: currentCard.body,
          tags: selected,
          kind: currentCard.kind,
        },
      });
    }, SUGGEST_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [documentId, draftKey, isReadOnly, fetchSuggestions, currentCard, selected]);

  const suggestions = useMemo(() => data?.suggestions ?? [], [data?.suggestions]);

  const selectedKeys = useMemo(() => new Set(selected.map(tagKey)), [selected]);

  const filtered = useMemo(() => {
    const ranked = orderSuggestedCodexTags(filterSuggestedTags(suggestions, query));
    return ranked.filter((s) => !selectedKeys.has(tagKey(s.label)));
  }, [suggestions, query, selectedKeys]);

  const { canCreate, label: createLabel } = useMemo(
    () => canCreateCodexTagLabel(query, selected, suggestions),
    [query, selected, suggestions],
  );

  const visible = filtered.slice(0, visibleCount);

  const resetVisibleCount = () => setVisibleCount(PAGE_SIZE);

  const addCreatedTag = () => {
    onChange([...selected, createLabel]);
    setQuery('');
    resetVisibleCount();
  };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const toggleTag = (label: string) => {
    const key = tagKey(label);
    if (selectedKeys.has(key)) {
      onChange(selected.filter((s) => tagKey(s) !== key));
    } else {
      onChange([...selected, normalizeTagLabel(label)]);
    }
  };

  if (isReadOnly) {
    return (
      <div data-testid="codex-tag-readonly">
        {selected.length === 0 ? (
          <span className="text-xs text-text-secondary">—</span>
        ) : (
          <CodexComboboxTagFitRow selected={selected} variant="readonly" />
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative" data-testid="codex-tag-combobox">
      <button
        type="button"
        onClick={() => {
          if (!open) resetVisibleCount();
          setOpen((v) => !v);
        }}
        className="w-full flex items-center justify-between gap-2 min-h-9 rounded-md border border-border-default bg-transparent px-2 py-1.5 text-left hover:bg-surface-hover"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="min-w-0 flex-1">
          {selected.length === 0 ? (
            <span className="text-xs text-text-secondary">{t('codex.tagPlaceholder')}</span>
          ) : (
            <CodexComboboxTagFitRow selected={selected} variant="trigger" />
          )}
        </span>
        <ChevronsUpDown className="w-3.5 h-3.5 shrink-0 text-text-secondary" aria-hidden />
      </button>
      {open ? (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-border-default bg-surface shadow-md overflow-hidden">
          <div className="p-1.5 border-b border-border-default">
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetVisibleCount();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canCreate) {
                  e.preventDefault();
                  addCreatedTag();
                }
              }}
              placeholder={t('codex.tagSearchPlaceholder')}
              className="w-full text-xs rounded-md border border-border-default bg-transparent px-2 py-1 outline-none focus:ring-1 focus:ring-accent"
              autoFocus
              data-testid="codex-tag-search"
            />
          </div>
          <div
            role="listbox"
            className="max-h-52 overflow-y-auto p-2"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
                setVisibleCount((n) =>
                  Math.min(n + PAGE_SIZE, filtered.length + (canCreate ? 1 : 0)),
                );
              }
            }}
            data-testid="codex-tag-list"
          >
            {canCreate ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="codex-tag codex-tag--create inline-flex items-center gap-1 cursor-pointer max-w-full"
                  onClick={addCreatedTag}
                  data-testid="codex-tag-create"
                >
                  <Plus className="w-3 h-3 shrink-0" aria-hidden />
                  <span className="truncate">{t('codex.tagCreate', { tag: createLabel })}</span>
                </button>
              </div>
            ) : null}
            {selected.length > 0 ? (
              <div className="mb-2">
                <p className="px-0.5 pb-1 text-[10px] uppercase tracking-wide text-text-secondary">
                  {t('codex.tagsSelected')}
                </p>
                <CodexSelectedTagsRow tags={selected} onChange={onChange} onToggle={toggleTag} />
              </div>
            ) : null}
            <div>
              <p className="px-0.5 pb-1 text-[10px] uppercase tracking-wide text-text-secondary">
                {t('codex.tagSuggestions')}
                {isFetching ? '…' : null}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {visible.map((item) => (
                  <CodexTagChip
                    key={item.label}
                    label={item.label}
                    selected={false}
                    hint={item}
                    onToggle={() => toggleTag(item.label)}
                  />
                ))}
                {visible.length === 0 && !canCreate && !isFetching ? (
                  <span className="text-xs text-text-secondary px-0.5 py-1">
                    {t('codex.tagNoSuggestions')}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
