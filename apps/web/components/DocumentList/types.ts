export interface DocumentItemMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRequestSyncGoogle?: () => void;
  isSyncingGoogle?: boolean;
  isDuplicating?: boolean;
}
