import { createContext, useContext, type ReactNode } from 'react';

type RequiredProviderProps<T> = {
  value: T;
  children: ReactNode;
};

/**
 * Context whose consumers must sit under a provider: reading it outside throws instead of
 * returning `undefined`, so hooks never need a null check.
 * Returns a Provider component + consumer hook; the Context object stays private.
 */
export function createRequiredContext<T>(hookName: string) {
  const Context = createContext<T | undefined>(undefined);

  function Provider({ value, children }: RequiredProviderProps<T>) {
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useRequiredContext(): T {
    const value = useContext(Context);
    if (value === undefined) {
      throw new Error(`${hookName} must be used within its Provider`);
    }
    return value;
  }

  return [Provider, useRequiredContext] as const;
}
