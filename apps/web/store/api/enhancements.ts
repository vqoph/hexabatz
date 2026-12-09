import type { Dispatch } from '@reduxjs/toolkit';
import type { FetchBaseQueryMeta } from '@reduxjs/toolkit/query';
import { revisionFromResponseHeaders } from '@/lib/document-metadata/document-revision';
import { setUser, clearUser } from '../slices/user.slice';
import type {
  DocumentCodexDto,
  LoginApiArg,
  LoginApiResponse,
  GetProfileApiResponse,
  UpdateProfileApiArg,
  UpdateProfileApiResponse,
} from './generated';
import { adminTags, documentTags, googleTags } from './tags';

/** PUT /codex returns revision in headers; fold it into the mutation payload. */
export type DocumentCodexPutResult = DocumentCodexDto & { revision?: number };

type QueryPromise<T> = Promise<{ data: T }>;

type QueryParams<TResponse> = {
  dispatch: Dispatch;
  queryFulfilled: QueryPromise<TResponse>;
};

export const endpointEnhancements = {
  endpoints: {
    login: {
      onQueryStarted: async (
        _arg: LoginApiArg,
        { dispatch, queryFulfilled }: QueryParams<LoginApiResponse>,
      ) => {
        try {
          const { data } = await queryFulfilled;
          if (data) dispatch(setUser(data.user));
        } catch {
          // Error handling is done by the component
        }
      },
    },
    getProfile: {
      onQueryStarted: async (
        _arg: undefined,
        { dispatch, queryFulfilled }: QueryParams<GetProfileApiResponse>,
      ) => {
        try {
          const { data } = await queryFulfilled;
          if (data) dispatch(setUser(data));
        } catch {
          // Cookie missing / expired — leave user null
        }
      },
    },
    updateProfile: {
      onQueryStarted: async (
        _arg: UpdateProfileApiArg,
        { dispatch, queryFulfilled }: QueryParams<UpdateProfileApiResponse>,
      ) => {
        try {
          const { data } = await queryFulfilled;
          if (data) dispatch(setUser(data));
        } catch (error: unknown) {
          if (error instanceof Error && error.message.includes('401')) {
            dispatch(clearUser());
          }
        }
      },
    },
    getAllDocuments: { providesTags: documentTags.providesAll },
    getDocument: { providesTags: documentTags.providesOne },
    getDocumentOutline: { providesTags: documentTags.providesOne },
    getDocumentCodex: { providesTags: documentTags.providesOne },
    putDocumentCodex: {
      invalidatesTags: documentTags.invalidatesOne,
      transformResponse: (
        response: DocumentCodexDto,
        meta: FetchBaseQueryMeta | undefined,
      ): DocumentCodexPutResult => {
        const revision = revisionFromResponseHeaders(meta?.response?.headers) ?? undefined;
        return { ...response, revision };
      },
    },
    listDocumentRevisions: { providesTags: documentTags.providesOne },
    createDocument: { invalidatesTags: documentTags.invalidatesAll },
    duplicateDocument: { invalidatesTags: documentTags.invalidatesAll },
    putDocument: { invalidatesTags: documentTags.invalidatesOne },
    patchDocument: { invalidatesTags: documentTags.invalidatesOne },
    restoreDocumentRevision: { invalidatesTags: documentTags.invalidatesOne },
    deleteDocument: { invalidatesTags: documentTags.invalidatesAll },
    getGoogleIntegrationStatus: {
      providesTags: googleTags.providesIntegration,
    },
    unlinkGoogleIntegration: {
      invalidatesTags: googleTags.invalidatesIntegration,
    },
    listGoogleDocs: { providesTags: googleTags.providesDocs },
    syncGoogleDocs: {
      invalidatesTags: googleTags.invalidatesDocsAndIntegration,
    },
    unlinkGoogleDocumentLink: {
      invalidatesTags: googleTags.invalidatesDocsAndIntegration,
    },
    regenerateAllThumbnails: { invalidatesTags: documentTags.invalidatesAll },
    getDocumentPublicShare: { providesTags: documentTags.providesOne },
    enableDocumentPublicShare: { invalidatesTags: documentTags.invalidatesOne },
    disableDocumentPublicShare: {
      invalidatesTags: documentTags.invalidatesOne,
    },
    rotateDocumentPublicShare: { invalidatesTags: documentTags.invalidatesOne },
    listUsers: { providesTags: adminTags.providesUsers },
    listPendingUsers: { providesTags: adminTags.providesUsers },
    approveUser: { invalidatesTags: adminTags.invalidatesUsers },
    revokeUserApproval: { invalidatesTags: adminTags.invalidatesUsers },
    rejectUser: { invalidatesTags: adminTags.invalidatesUsers },
    listInvitations: { providesTags: adminTags.providesInvitations },
    createInvitation: { invalidatesTags: adminTags.invalidatesInvitations },
    revokeInvitation: { invalidatesTags: adminTags.invalidatesInvitations },
  },
};
