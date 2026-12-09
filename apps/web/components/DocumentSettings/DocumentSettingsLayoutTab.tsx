import { FormField, Input, Select } from '@/components/ui/FormField';
import { useTranslations } from '@/i18n/hooks';
import {
  DOCUMENT_TYPOGRAPHY_OPTIONS,
  categoryLabel,
  resolveDocumentTypography,
  type DocumentTypographyId,
} from '@/lib/document-metadata/document-typography';
import {
  requireHexabatzCoreWasm,
  PAGE_BODY_SIZE_PT_MIN,
  PAGE_BODY_SIZE_PT_MAX,
  type DocumentPageFormatPreset,
  type DocumentPageLayout,
} from 'ts-shared';

function sanitizePageLayout(raw: unknown): DocumentPageLayout {
  return requireHexabatzCoreWasm().resolveDocumentPageLayout(raw);
}

export type DocumentSettingsLayoutTabProps = {
  typography: DocumentTypographyId;
  onTypographyChange: (value: DocumentTypographyId) => void;
  pageLayout: DocumentPageLayout;
  onPageLayoutChange: (value: DocumentPageLayout) => void;
  disabled: boolean;
};

export function DocumentSettingsLayoutTab({
  typography,
  onTypographyChange,
  pageLayout,
  onPageLayoutChange,
  disabled,
}: DocumentSettingsLayoutTabProps) {
  const t = useTranslations();
  const previewFamily = resolveDocumentTypography(typography).fontFamily;
  const bodySizePt = requireHexabatzCoreWasm().resolvePageTypography(pageLayout).bodySizePt;

  return (
    <>
      <FormField label={t('documents.typographyLabel')}>
        <Select
          value={typography}
          onChange={(e) => onTypographyChange(e.target.value as DocumentTypographyId)}
          disabled={disabled}
          data-testid="document-settings-typography"
        >
          {DOCUMENT_TYPOGRAPHY_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.displayName} · {categoryLabel(option.category)}
            </option>
          ))}
        </Select>
        <p
          className="mt-3 text-[17px] leading-relaxed text-gray-600 dark:text-gray-300"
          style={{ fontFamily: previewFamily }}
          data-testid="document-settings-typography-preview"
        >
          {t('documents.typographyPreview')}
        </p>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t('documents.typographyHint')}
        </p>
      </FormField>

      <FormField label={t('documents.pageFormatLabel')}>
        <Select
          value={pageLayout.preset}
          onChange={(e) =>
            onPageLayoutChange(
              sanitizePageLayout({
                preset: e.target.value as DocumentPageFormatPreset,
                bodySizePt: pageLayout.bodySizePt,
              }),
            )
          }
          disabled={disabled}
          data-testid="document-settings-page-format"
        >
          <option value="pocket">{t('documents.pageFormatPocket')}</option>
          <option value="a4">{t('documents.pageFormatA4')}</option>
          <option value="custom">{t('documents.pageFormatCustom')}</option>
        </Select>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t('documents.pageFormatHint')}
        </p>
      </FormField>

      <FormField label={t('documents.bodySizePtLabel')}>
        <Input
          type="number"
          min={PAGE_BODY_SIZE_PT_MIN}
          max={PAGE_BODY_SIZE_PT_MAX}
          step={0.5}
          value={bodySizePt}
          onChange={(e) => {
            const next = Number.parseFloat(e.target.value);
            onPageLayoutChange(
              sanitizePageLayout({
                ...pageLayout,
                bodySizePt: Number.isFinite(next) ? next : undefined,
              }),
            );
          }}
          disabled={disabled}
          data-testid="document-settings-body-size-pt"
        />
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t('documents.bodySizePtHint')}
        </p>
      </FormField>

      {pageLayout.preset === 'custom' && (
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('documents.pageFormatWidthMm')}>
            <Input
              type="number"
              min={80}
              max={400}
              value={pageLayout.widthMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  widthMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-width"
            />
          </FormField>
          <FormField label={t('documents.pageFormatHeightMm')}>
            <Input
              type="number"
              min={80}
              max={400}
              value={pageLayout.heightMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  heightMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-height"
            />
          </FormField>
          <FormField label={t('documents.pageFormatMarginTopMm')}>
            <Input
              type="number"
              min={0}
              max={200}
              value={pageLayout.marginTopMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  marginTopMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-margin-top"
            />
          </FormField>
          <FormField label={t('documents.pageFormatMarginBottomMm')}>
            <Input
              type="number"
              min={0}
              max={200}
              value={pageLayout.marginBottomMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  marginBottomMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-margin-bottom"
            />
          </FormField>
          <FormField label={t('documents.pageFormatMarginLeftMm')}>
            <Input
              type="number"
              min={0}
              max={200}
              value={pageLayout.marginLeftMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  marginLeftMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-margin-left"
            />
          </FormField>
          <FormField label={t('documents.pageFormatMarginRightMm')}>
            <Input
              type="number"
              min={0}
              max={200}
              value={pageLayout.marginRightMm ?? ''}
              onChange={(e) =>
                onPageLayoutChange({
                  ...pageLayout,
                  marginRightMm: Number(e.target.value) || undefined,
                })
              }
              disabled={disabled}
              data-testid="document-settings-page-margin-right"
            />
          </FormField>
        </div>
      )}
    </>
  );
}
