import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';
import { useToast } from '@/providers/ToastProvider';
import {
  useCreateInvitationMutation,
  useListInvitationsQuery,
  useRevokeInvitationMutation,
} from '@/store/store';
import type { InvitationResponseDto } from '@/store/api/generated';

export function AdminInvitationsSection() {
  const t = useTranslations();
  const { showToast } = useToast();

  const {
    data: invitations = [],
    isLoading: invitationsLoading,
    isError: invitationsError,
  } = useListInvitationsQuery();
  const [createInvitation, { isLoading: isCreating }] = useCreateInvitationMutation();
  const [revokeInvitation, { isLoading: isRevokingInvite }] = useRevokeInvitationMutation();

  /** Raw invite URLs are returned only on create — keep them for copy while this section is open. */
  const [inviteUrlsById, setInviteUrlsById] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);

  const inviteActionBusy = isCreating || isRevokingInvite;

  const copyInviteUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000);
      showToast('saved', t('admin.linkCopied'));
    } catch {
      showToast('error', t('admin.copyFailed'));
    }
  };

  const handleGenerate = async () => {
    try {
      const created = await createInvitation({}).unwrap();
      setInviteUrlsById((prev) => ({ ...prev, [created.id]: created.inviteUrl }));
      await copyInviteUrl(created.id, created.inviteUrl);
    } catch {
      showToast('error', t('admin.generateFailed'));
    }
  };

  const handleRevokeInvite = async (invitation: InvitationResponseDto) => {
    if (!confirm(t('admin.revokeInviteConfirm'))) return;
    setBusyInviteId(invitation.id);
    try {
      await revokeInvitation(invitation.id).unwrap();
      setInviteUrlsById((prev) => {
        const next = { ...prev };
        delete next[invitation.id];
        return next;
      });
      showToast('saved', t('admin.inviteRevoked'));
    } catch {
      showToast('error', t('admin.revokeInviteFailed'));
    } finally {
      setBusyInviteId(null);
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="admin-invitations-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="admin-invitations-heading" className="text-lg font-semibold text-text-primary">
            {t('admin.invitationsTitle')}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{t('admin.invitationsHint')}</p>
        </div>
        <Button type="button" disabled={inviteActionBusy} onClick={() => void handleGenerate()}>
          {isCreating ? t('admin.generating') : t('admin.generateLink')}
        </Button>
      </div>

      {invitationsLoading ? (
        <p className="text-sm text-text-secondary">{t('common.loading')}</p>
      ) : invitationsError ? (
        <p className="text-sm text-danger">{t('admin.invitationsLoadFailed')}</p>
      ) : invitations.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.noInvitations')}</p>
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-lg border border-border-default">
          {invitations.map((invitation) => {
            const inviteUrl = inviteUrlsById[invitation.id];
            const canRevoke = invitation.status === 'pending';
            const rowBusy = busyInviteId === invitation.id;

            return (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-surface-solid px-4 py-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-text-primary">
                    {t(`admin.inviteStatus.${invitation.status}`)}
                  </p>
                  <p className="truncate text-xs text-text-secondary">
                    {t('admin.expiresAt', {
                      date: new Date(invitation.expiresAt).toLocaleString(),
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inviteUrl ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={inviteActionBusy}
                      onClick={() => void copyInviteUrl(invitation.id, inviteUrl)}
                    >
                      {copiedId === invitation.id ? t('admin.linkCopied') : t('admin.copyLink')}
                    </Button>
                  ) : null}
                  {canRevoke ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={inviteActionBusy || rowBusy}
                      onClick={() => void handleRevokeInvite(invitation)}
                    >
                      {rowBusy ? t('admin.revoking') : t('admin.revokeInvite')}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
