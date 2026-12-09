import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { useTranslations } from '@/i18n/hooks';
import {
  useDisableDocumentPublicShareMutation,
  useEnableDocumentPublicShareMutation,
  useGetDocumentPublicShareQuery,
  useRotateDocumentPublicShareMutation,
} from '@/store/store';

type DocumentPublicSharePanelProps = {
  documentId: string;
  canManage: boolean;
};

export function DocumentPublicSharePanel({ documentId, canManage }: DocumentPublicSharePanelProps) {
  const t = useTranslations();
  const { data, isLoading, isError } = useGetDocumentPublicShareQuery(documentId, {
    skip: !canManage,
  });
  const [enableShare, { isLoading: isEnabling }] = useEnableDocumentPublicShareMutation();
  const [disableShare, { isLoading: isDisabling }] = useDisableDocumentPublicShareMutation();
  const [rotateShare, { isLoading: isRotating }] = useRotateDocumentPublicShareMutation();
  const [copied, setCopied] = useState(false);
  const busy = isEnabling || isDisabling || isRotating;

  if (!canManage) {
    return null;
  }

  if (isLoading) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>;
  }

  if (isError || !data) {
    return (
      <p className="text-sm text-amber-800 dark:text-amber-200">
        {t('documents.publicShareLoadFailed')}
      </p>
    );
  }

  const handleCopy = async () => {
    if (!data.url) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleOpenNewTab = () => {
    if (!data.url) return;
    window.open(data.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-3" data-testid="document-public-share">
      <div>
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          {t('documents.publicShareTitle')}
        </h3>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t('documents.publicShareHint')}
        </p>
      </div>

      {data.enabled && data.url ? (
        <>
          <FormField label={t('documents.publicShareUrlLabel')}>
            <Input value={data.url} readOnly data-testid="document-public-share-url" />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleCopy()}
              data-testid="document-public-share-copy"
            >
              {copied ? t('documents.publicShareCopied') : t('documents.publicShareCopy')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleOpenNewTab}
              data-testid="document-public-share-open"
            >
              {t('documents.publicShareOpenNewTab')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void rotateShare(documentId)}
              data-testid="document-public-share-rotate"
            >
              {t('documents.publicShareRotate')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void disableShare(documentId)}
              data-testid="document-public-share-disable"
            >
              {t('documents.publicShareDisable')}
            </Button>
          </div>
        </>
      ) : (
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => void enableShare(documentId)}
          data-testid="document-public-share-enable"
        >
          {t('documents.publicShareEnable')}
        </Button>
      )}
    </div>
  );
}
