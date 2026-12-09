import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';
import { useToast } from '@/providers/ToastProvider';
import {
  useApproveUserMutation,
  useListUsersQuery,
  useRejectUserMutation,
  useRevokeUserApprovalMutation,
} from '@/store/store';
import type { AdminUserResponseDto } from '@/store/api/generated';

export function AdminUsersSection() {
  const t = useTranslations();
  const { showToast } = useToast();

  const { data: users = [], isLoading: usersLoading, isError: usersError } = useListUsersQuery();
  const [approveUser, { isLoading: isApproving }] = useApproveUserMutation();
  const [revokeApproval, { isLoading: isRevokingApproval }] = useRevokeUserApprovalMutation();
  const [rejectUser, { isLoading: isRejecting }] = useRejectUserMutation();

  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const userActionBusy = isApproving || isRevokingApproval || isRejecting;

  const handleApprove = async (target: AdminUserResponseDto) => {
    setBusyUserId(target.id);
    try {
      await approveUser(target.id).unwrap();
      showToast('saved', t('admin.userApproved'));
    } catch {
      showToast('error', t('admin.approveFailed'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRevokeAccess = async (target: AdminUserResponseDto) => {
    if (!confirm(t('admin.revokeAccessConfirm'))) return;
    setBusyUserId(target.id);
    try {
      await revokeApproval(target.id).unwrap();
      showToast('saved', t('admin.accessRevoked'));
    } catch {
      showToast('error', t('admin.revokeAccessFailed'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleReject = async (target: AdminUserResponseDto) => {
    if (!confirm(t('admin.rejectConfirm'))) return;
    setBusyUserId(target.id);
    try {
      await rejectUser(target.id).unwrap();
      showToast('saved', t('admin.userRejected'));
    } catch {
      showToast('error', t('admin.rejectFailed'));
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="admin-users-heading">
      <div>
        <h2 id="admin-users-heading" className="text-lg font-semibold text-text-primary">
          {t('admin.usersTitle')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">{t('admin.usersHint')}</p>
      </div>

      {usersLoading ? (
        <p className="text-sm text-text-secondary">{t('common.loading')}</p>
      ) : usersError ? (
        <p className="text-sm text-danger">{t('admin.usersLoadFailed')}</p>
      ) : users.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.noUsers')}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border-default">
          <table className="min-w-full divide-y divide-border-default text-left text-sm">
            <thead className="bg-surface-hover text-text-secondary">
              <tr>
                <th className="px-4 py-2 font-medium">{t('admin.colEmail')}</th>
                <th className="px-4 py-2 font-medium">{t('admin.colApproved')}</th>
                <th className="px-4 py-2 font-medium">{t('admin.colSuperAdmin')}</th>
                <th className="px-4 py-2 font-medium">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default bg-surface-solid">
              {users.map((row) => {
                const rowBusy = busyUserId === row.id;
                const showApprove = !row.isApproved;
                const showRevoke = row.isApproved && !row.isSuperAdmin;
                const showReject = !row.isApproved;

                return (
                  <tr key={row.id}>
                    <td className="max-w-[240px] truncate px-4 py-2 text-text-primary">
                      {row.email}
                    </td>
                    <td className="px-4 py-2 text-text-secondary">
                      {row.isApproved ? t('admin.yes') : t('admin.no')}
                    </td>
                    <td className="px-4 py-2 text-text-secondary">
                      {row.isSuperAdmin ? t('admin.yes') : t('admin.no')}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-2">
                        {showApprove ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={userActionBusy || rowBusy}
                            onClick={() => void handleApprove(row)}
                          >
                            {rowBusy && isApproving ? t('admin.approving') : t('admin.approve')}
                          </Button>
                        ) : null}
                        {showRevoke ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={userActionBusy || rowBusy}
                            onClick={() => void handleRevokeAccess(row)}
                          >
                            {rowBusy && isRevokingApproval
                              ? t('admin.revoking')
                              : t('admin.revokeAccess')}
                          </Button>
                        ) : null}
                        {showReject ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            disabled={userActionBusy || rowBusy}
                            onClick={() => void handleReject(row)}
                          >
                            {rowBusy && isRejecting ? t('admin.rejecting') : t('admin.reject')}
                          </Button>
                        ) : null}
                        {row.isSuperAdmin ? (
                          <span className="text-xs text-text-secondary">
                            {t('admin.superAdminNoActions')}
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
