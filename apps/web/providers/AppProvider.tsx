'use client';

import { ThemeProvider } from './ThemeProvider';
import { StoreProvider } from './StoreProvider';
import { I18nProvider } from './I18nProvider';
import { ToastProvider } from './ToastProvider';
import { CoreWasmProvider } from './CoreWasmProvider';
import { AppVersionProvider } from './AppVersionProvider';

interface AppProviderProps {
  children: React.ReactNode;
  appVersion?: string;
}

export function AppProvider({ children, appVersion = '' }: AppProviderProps) {
  return (
    <AppVersionProvider version={appVersion}>
      <CoreWasmProvider>
        <ThemeProvider>
          <StoreProvider>
            <I18nProvider>
              <ToastProvider>{children}</ToastProvider>
            </I18nProvider>
          </StoreProvider>
        </ThemeProvider>
      </CoreWasmProvider>
    </AppVersionProvider>
  );
}
