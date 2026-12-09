import { createContext, useContext, useState, ReactNode } from 'react';
import { Toast, ToastType } from '@/components/ui/Toast';
import clsx from 'clsx';

interface ToastContextType {
  showToast: (type: ToastType, message?: string) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toast, setToast] = useState<{
    type: ToastType;
    message?: string;
  } | null>(null);

  const showToast = (type: ToastType, message?: string) => {
    setToast({ type, message });
  };

  const hideToast = () => {
    setToast(null);
  };

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      {toast && (
        <div
          className={clsx([
            // Position
            'fixed bottom-4 left-4',
            // Z-index
            'z-50',
            // Animation
            'animate-in slide-in-from-bottom-2 fade-in',
          ])}
        >
          <Toast type={toast.type} message={toast.message} onClose={hideToast} />
        </div>
      )}
    </ToastContext.Provider>
  );
}
