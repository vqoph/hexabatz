import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from './api/base';
import userReducer, { initializeUser } from './slices/user.slice';
import localeReducer, { initLocale } from './slices/locale.slice';
import { enhancedApi } from './api/generated';
import { endpointEnhancements } from './api/enhancements';

// Apply endpoint enhancements
enhancedApi.enhanceEndpoints(endpointEnhancements);

export const makeStore = () => {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      user: userReducer,
      locale: localeReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });

  // Initialize user from localStorage on startup
  // Always call to set isLoading to false (SSR/client consistency)
  store.dispatch(initializeUser());

  // Initialize locale from localStorage
  store.dispatch(initLocale());

  // Cookie session may exist without a cached user profile — hydrate via getProfile
  if (typeof window !== 'undefined') {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      store.dispatch(enhancedApi.endpoints.getProfile.initiate(undefined));
    }
  }

  return store;
};

// Export hooks from generated API
export const {
  useLoginMutation,
  useAuthControllerLogoutMutation: useLogoutMutation,
  useRegisterMutation,
  useGetInvitationQuery,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useCreateDocumentMutation,
  useGetAllDocumentsQuery,
  useDuplicateDocumentMutation,
  useGetDocumentQuery,
  usePutDocumentMutation,
  usePatchDocumentMutation,
  useDeleteDocumentMutation,
  useGetDocumentOutlineQuery,
  useGetDocumentMembersQuery,
  useAddDocumentMemberMutation,
  useUpdateDocumentMemberMutation,
  useRemoveDocumentMemberMutation,
  useAcquireDocumentLockMutation,
  useTakeOverDocumentLockMutation,
  useRenewDocumentLockMutation,
  useReleaseDocumentLockMutation,
  useListDocumentRevisionsQuery,
  useGetDocumentRevisionQuery,
  useRestoreDocumentRevisionMutation,
  useGetGoogleIntegrationStatusQuery,
  useUnlinkGoogleIntegrationMutation,
  useListGoogleDocsQuery,
  useSyncGoogleDocsMutation,
  useUnlinkGoogleDocumentLinkMutation,
  useRegenerateAllThumbnailsMutation,
  useGetDocumentPublicShareQuery,
  useEnableDocumentPublicShareMutation,
  useDisableDocumentPublicShareMutation,
  useRotateDocumentPublicShareMutation,
  useGetPublicDocumentQuery,
  useListUsersQuery,
  useListPendingUsersQuery,
  useApproveUserMutation,
  useRevokeUserApprovalMutation,
  useRejectUserMutation,
  useCreateInvitationMutation,
  useListInvitationsQuery,
  useRevokeInvitationMutation,
} = enhancedApi;

export { getGoogleLinkUrl } from './api/google-integrations';
export type {
  GoogleSyncDirection,
  GoogleDocListItem,
  GoogleSyncItemResult,
  GoogleIntegrationStatus,
} from './api/google-integrations';

export type {
  PublicShareStatusDto as PublicShareStatus,
  PublicDocumentResponseDto as PublicDocument,
} from './api/generated';

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
