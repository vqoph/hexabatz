import { FormEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { useTranslations } from '@/i18n/hooks';

type CitationInsertModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (key: string, locator: string) => void;
};

/** Remounts form state whenever the dialog opens so fields reset without an effect. */
export function CitationInsertModal({ isOpen, onClose, onConfirm }: CitationInsertModalProps) {
  if (!isOpen) return null;

  return <CitationInsertModalForm onClose={onClose} onConfirm={onConfirm} />;
}

type CitationInsertModalFormProps = {
  onClose: () => void;
  onConfirm: (key: string, locator: string) => void;
};

function CitationInsertModalForm({ onClose, onConfirm }: CitationInsertModalFormProps) {
  const t = useTranslations();
  const keyId = useId();
  const locatorId = useId();
  const [key, setKey] = useState('');
  const [locator, setLocator] = useState('');

  const trimmedKey = key.trim();
  const canSubmit = trimmedKey.length > 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    onConfirm(trimmedKey, locator.trim());
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t('documents.formatCitationTitle')}
      backdropClassName="bg-black/10"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="citation-insert-form" disabled={!canSubmit}>
            {t('documents.formatCitationInsert')}
          </Button>
        </>
      }
    >
      <form id="citation-insert-form" className="space-y-4" onSubmit={handleSubmit}>
        <FormField label={t('documents.formatCitationKeyLabel')} htmlFor={keyId}>
          <Input
            id={keyId}
            name="citationKey"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={t('documents.formatCitationKeyPlaceholder')}
            autoComplete="off"
            autoFocus
            required
            data-testid="citation-key-input"
          />
        </FormField>
        <FormField label={t('documents.formatCitationLocatorLabel')} htmlFor={locatorId}>
          <Input
            id={locatorId}
            name="citationLocator"
            value={locator}
            onChange={(event) => setLocator(event.target.value)}
            placeholder={t('documents.formatCitationLocatorPlaceholder')}
            autoComplete="off"
            data-testid="citation-locator-input"
          />
          <p className="mt-1 text-sm text-text-secondary">
            {t('documents.formatCitationLocatorHint')}
          </p>
        </FormField>
      </form>
    </Modal>
  );
}
