'use client';

import { createContext, useContext, type ReactNode } from 'react';

const AppVersionContext = createContext('');

type AppVersionProviderProps = {
  version: string;
  children: ReactNode;
};

export function AppVersionProvider({ version, children }: AppVersionProviderProps) {
  return <AppVersionContext.Provider value={version}>{children}</AppVersionContext.Provider>;
}

export function useAppVersion(): string {
  return useContext(AppVersionContext);
}
