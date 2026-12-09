import { useRouter } from 'next/navigation';
import { useCreateDocumentMutation } from '@/store/store';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardHeader } from '@/components/ui/Card';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

export function NewDocumentForm() {
  const t = useTranslations();

  const documentSchema = z.object({
    title: z.string().min(1, t('validation.titleRequired')),
    author: z.string().optional(),
    language: z.string().min(1, t('validation.languageRequired')),
    documentType: z.enum(['plain', 'publication', 'poem']),
  });

  type DocumentFormData = z.infer<typeof documentSchema>;

  const router = useRouter();
  const [createDocument, { isLoading }] = useCreateDocumentMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DocumentFormData>({
    resolver: zodResolver(documentSchema),
    defaultValues: {
      title: '',
      author: '',
      language: 'fr',
      documentType: 'publication',
    },
  });

  const onSubmit = async (data: DocumentFormData) => {
    try {
      const result = await createDocument(data).unwrap();
      // Access cookie updated via Set-Cookie (membership JWT refresh)
      router.push(`/documents/${result.document.id}`);
    } catch (err) {
      console.error('Failed to create document:', err);
    }
  };

  return (
    <div
      className={clsx([
        // Sizing
        'min-h-screen',
        // Spacing
        'py-8',
      ])}
    >
      <div
        className={clsx([
          // Sizing
          'max-w-2xl',
          // Spacing
          'mx-auto px-4 sm:px-6 lg:px-8',
        ])}
      >
        <Card>
          <CardHeader title={t('documents.createNewDocument')} />
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <FormField label={t('documentForm.titleLabel')} error={errors.title?.message}>
              <Input {...register('title')} placeholder={t('documentForm.titlePlaceholder')} />
            </FormField>

            <FormField label={t('documentForm.authorLabel')} error={errors.author?.message}>
              <Input {...register('author')} placeholder={t('documentForm.authorPlaceholder')} />
            </FormField>

            <FormField label={t('documentForm.languageLabel')} error={errors.language?.message}>
              <Input
                {...register('language')}
                placeholder={t('documentForm.languagePlaceholder')}
                maxLength={10}
              />
            </FormField>

            <FormField label="Document Type" error={errors.documentType?.message}>
              <Select {...register('documentType')}>
                <option value="publication">
                  Publication — Full features (chapters, notes, headings)
                </option>
                <option value="plain">Plain — Basic markdown only (no notes, no chapters)</option>
                <option value="poem">Poem — Verse-focused (no headings, links, blockquotes)</option>
              </Select>
            </FormField>

            <div className="flex gap-3 justify-end">
              <Button type="button" variant="secondary" onClick={() => router.back()}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? t('documents.creating') : t('documents.createDocument')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
