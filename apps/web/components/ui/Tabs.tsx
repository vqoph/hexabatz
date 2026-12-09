import { createContext, useContext, useId, type KeyboardEvent, type ReactNode } from 'react';
import clsx from 'clsx';

export type TabItem<T extends string = string> = {
  id: T;
  label: ReactNode;
};

type TabsContextValue = {
  value: string;
  onChange: (id: string) => void;
  idPrefix: string;
  items: TabItem[];
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(component: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <Tabs>`);
  }
  return ctx;
}

export type TabsProps<T extends string = string> = {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  children: ReactNode;
  /** Prefix for tab/panel element ids (`{idPrefix}-tab-{id}`). Defaults to a generated id. */
  idPrefix?: string;
  /** Root tablist test id. */
  testId?: string;
  /** Prefix for each tab button test id (`{tabTestIdPrefix}-{id}`). */
  tabTestIdPrefix?: string;
  className?: string;
};

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  children,
  idPrefix: idPrefixProp,
  testId,
  tabTestIdPrefix,
  className,
}: TabsProps<T>) {
  const generatedId = useId();
  const idPrefix = idPrefixProp ?? `tabs${generatedId.replace(/:/g, '')}`;

  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );

  const focusTabAt = (index: number) => {
    const next = items[index];
    if (!next) return;
    onChange(next.id);
    const el = document.getElementById(`${idPrefix}-tab-${next.id}`);
    el?.focus();
  };

  const onTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (items.length === 0) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (selectedIndex + 1) % items.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (selectedIndex - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    focusTabAt(nextIndex);
  };

  return (
    <TabsContext.Provider
      value={{
        value,
        onChange: (id) => onChange(id as T),
        idPrefix,
        items,
      }}
    >
      <div className={clsx('space-y-5', className)}>
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex gap-1 overflow-x-auto"
          data-testid={testId}
          onKeyDown={onTabListKeyDown}
        >
          {items.map((item) => {
            const selected = value === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`${idPrefix}-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`${idPrefix}-panel-${item.id}`}
                tabIndex={selected ? 0 : -1}
                data-testid={
                  tabTestIdPrefix
                    ? `${tabTestIdPrefix}-${item.id}`
                    : testId
                      ? `${testId}-${item.id}`
                      : undefined
                }
                onClick={() => onChange(item.id)}
                className={clsx(
                  'inline-flex shrink-0 cursor-pointer items-center whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                  selected
                    ? 'border-border-default bg-accent-soft text-accent-text dark:bg-surface-solid dark:text-text-primary'
                    : 'border-transparent bg-surface-solid-hover text-text-secondary hover:bg-surface-hover hover:text-text-primary dark:bg-transparent dark:text-text-muted dark:hover:bg-surface-hover dark:hover:text-text-primary',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export type TabPanelProps = {
  id: string;
  children: ReactNode;
  className?: string;
};

export function TabPanel({ id, children, className }: TabPanelProps) {
  const { value, idPrefix } = useTabsContext('TabPanel');
  const selected = value === id;

  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${id}`}
      aria-labelledby={`${idPrefix}-tab-${id}`}
      hidden={!selected}
      className={clsx('space-y-5 border-t border-border-default pt-5', className)}
    >
      {selected ? children : null}
    </div>
  );
}
