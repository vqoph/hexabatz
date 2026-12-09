import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useTranslations } from '@/i18n/hooks';
import { useToast } from '@/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import {
  getGoogleLinkUrl,
  useGetGoogleIntegrationStatusQuery,
  useUnlinkGoogleIntegrationMutation,
} from '@/store/store';
import type { RootState } from '@/store/store';

export function ProfileIntegrationsPanel() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useSelector((state: RootState) => state.user);
  const { showToast } = useToast();
  const didHandleLinkReturn = useRef(false);
  const {
    data: googleStatus,
    isLoading: googleStatusLoading,
    refetch: refetchGoogleStatus,
  } = useGetGoogleIntegrationStatusQuery(undefined, { skip: !user });
  const [unlinkGoogle, { isLoading: isUnlinking }] = useUnlinkGoogleIntegrationMutation();

  useEffect(() => {
    const linked = searchParams.get('linked');
    if (linked === null || didHandleLinkReturn.current) return;
    didHandleLinkReturn.current = true;

    if (linked === '1') {
      void refetchGoogleStatus();
      showToast('saved', t('googleDocs.linkSuccess'));
    } else {
      showToast('error', t('googleDocs.linkFailed'));
    }
    router.replace('/profile/integrations');
  }, [searchParams, router, refetchGoogleStatus, showToast, t]);

  const handleConnectGoogle = () => {
    try {
      window.location.href = getGoogleLinkUrl('/profile/integrations');
    } catch {
      showToast('error', t('googleDocs.notAuthenticated'));
    }
  };

  const handleUnlinkGoogle = async () => {
    if (!confirm(t('googleDocs.unlinkConfirm'))) return;
    try {
      await unlinkGoogle().unwrap();
      showToast('saved', t('googleDocs.unlinkSuccess'));
    } catch {
      showToast('error', t('googleDocs.unlinkFailed'));
    }
  };

  return (
    <div className="space-y-10" data-testid="profile-integrations-page">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t('profile.integrationsSection')}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t('profile.integrationsSubtitle')}
        </p>
      </div>

      <section className="max-w-2xl space-y-4">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Google</h3>

        {googleStatusLoading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
        ) : googleStatus?.linked ? (
          <div className="space-y-4">
            <p
              className="text-sm text-gray-600 dark:text-gray-300"
              data-testid="google-link-status"
            >
              {t('googleDocs.linkedAs', {
                email: googleStatus.email ?? '—',
              })}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/integrations/google" className="flex-1">
                <Button type="button" className="w-full">
                  {t('profile.importGoogleDocs')}
                </Button>
              </Link>
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={handleConnectGoogle}
              >
                {t('googleDocs.reconnect')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                disabled={isUnlinking}
                onClick={() => void handleUnlinkGoogle()}
              >
                {t('googleDocs.unlink')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t('googleDocs.connectDescription')}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="button" className="flex-1" onClick={handleConnectGoogle}>
                {t('googleDocs.connectGoogle')}
              </Button>
              <Link href="/integrations/google" className="flex-1">
                <Button type="button" variant="secondary" className="w-full">
                  {t('profile.importGoogleDocs')}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
