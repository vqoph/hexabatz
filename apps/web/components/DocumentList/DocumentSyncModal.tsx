import type { GoogleSyncDirection } from '@/store/store';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { GoogleSyncDirectionPicker } from '@/components/GoogleSyncDirectionPicker';
import { useTranslations } from '@/i18n/hooks';

export interface SyncDialogState {
  documentId: string;
  title: string;
  direction: GoogleSyncDirection;
}

interface DocumentSyncModalProps {
  syncDialog: SyncDialogState | null;
  isSyncing: boolean;
  onClose: () => void;
  onDirectionChange: (direction: GoogleSyncDirection) => void;
  onConfirm: (documentId: string, direction: GoogleSyncDirection) => void;
}

export function DocumentSyncModal({
  syncDialog,
  isSyncing,
  onClose,
  onDirectionChange,
  onConfirm,
}: DocumentSyncModalProps) {
  const t = useTranslations();

  return (
    <Modal
      isOpen={syncDialog !== null}
      onClose={() => {
        if (!isSyncing) onClose();
      }}
      title={t('googleDocs.syncWithGoogle')}
      backdropClassName="bg-black/10"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={isSyncing} onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            disabled={!syncDialog || isSyncing}
            onClick={() => {
              if (!syncDialog) return;
              onConfirm(syncDialog.documentId, syncDialog.direction);
            }}
          >
            {isSyncing ? t('googleDocs.syncing') : t('googleDocs.sync')}
          </Button>
        </>
      }
    >
      {syncDialog && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">{syncDialog.title}</p>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t('googleDocs.directionDescription')}
          </p>
          <GoogleSyncDirectionPicker
            value={syncDialog.direction}
            onChange={onDirectionChange}
            disabled={isSyncing}
          />
        </div>
      )}
    </Modal>
  );
}
