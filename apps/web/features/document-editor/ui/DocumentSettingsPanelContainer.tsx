import {
  DocumentSettingsPanel,
  type DocumentSettingsPanelProps,
} from '@/components/DocumentSettings/DocumentSettingsPanel';
import { DocumentGoogleSyncPanel } from './DocumentGoogleSyncPanel';
import { DocumentPublicSharePanel } from './DocumentPublicSharePanel';

type DocumentSettingsPanelContainerProps = Omit<
  DocumentSettingsPanelProps,
  'syncTab' | 'sharingTab'
> & {
  documentId: string;
  canManagePublicShare?: boolean;
};

/** Composes RTK sync/share panels into DocumentSettingsPanel slots. */
export function DocumentSettingsPanelContainer({
  documentId,
  canManagePublicShare = false,
  readOnly,
  ...panelProps
}: DocumentSettingsPanelContainerProps) {
  return (
    <DocumentSettingsPanel
      {...panelProps}
      readOnly={readOnly}
      syncTab={<DocumentGoogleSyncPanel documentId={documentId} readOnly={readOnly} />}
      sharingTab={
        <DocumentPublicSharePanel documentId={documentId} canManage={canManagePublicShare} />
      }
    />
  );
}
