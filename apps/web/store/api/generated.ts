import { baseApi as api } from './base';
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    register: build.mutation<RegisterApiResponse, RegisterApiArg>({
      query: (queryArg) => ({ url: `/api/auth/register`, method: 'POST', body: queryArg }),
    }),
    getInvitation: build.query<GetInvitationApiResponse, GetInvitationApiArg>({
      query: (queryArg) => ({ url: `/api/auth/invitations/${queryArg}` }),
    }),
    login: build.mutation<LoginApiResponse, LoginApiArg>({
      query: (queryArg) => ({ url: `/api/auth/login`, method: 'POST', body: queryArg }),
    }),
    googleAuth: build.query<GoogleAuthApiResponse, GoogleAuthApiArg>({
      query: (queryArg) => ({
        url: `/api/auth/google`,
        params: {
          invite: queryArg.invite,
          client: queryArg.client,
        },
      }),
    }),
    googleLink: build.query<GoogleLinkApiResponse, GoogleLinkApiArg>({
      query: (queryArg) => ({
        url: `/api/auth/google/link`,
        params: {
          returnPath: queryArg.returnPath,
          accessToken: queryArg.accessToken,
          client: queryArg.client,
        },
      }),
    }),
    googleAuthCallback: build.query<GoogleAuthCallbackApiResponse, GoogleAuthCallbackApiArg>({
      query: () => ({ url: `/api/auth/google/callback` }),
    }),
    refresh: build.mutation<RefreshApiResponse, RefreshApiArg>({
      query: (queryArg) => ({ url: `/api/auth/refresh`, method: 'POST', body: queryArg }),
    }),
    authControllerLogout: build.mutation<
      AuthControllerLogoutApiResponse,
      AuthControllerLogoutApiArg
    >({
      query: () => ({ url: `/api/auth/logout`, method: 'POST' }),
    }),
    getProfile: build.query<GetProfileApiResponse, GetProfileApiArg>({
      query: () => ({ url: `/api/profile/me` }),
    }),
    updateProfile: build.mutation<UpdateProfileApiResponse, UpdateProfileApiArg>({
      query: (queryArg) => ({ url: `/api/profile`, method: 'PATCH', body: queryArg }),
    }),
    listPendingUsers: build.query<ListPendingUsersApiResponse, ListPendingUsersApiArg>({
      query: () => ({ url: `/api/admin/users/pending` }),
    }),
    listUsers: build.query<ListUsersApiResponse, ListUsersApiArg>({
      query: () => ({ url: `/api/admin/users` }),
    }),
    approveUser: build.mutation<ApproveUserApiResponse, ApproveUserApiArg>({
      query: (queryArg) => ({ url: `/api/admin/users/${queryArg}/approve`, method: 'POST' }),
    }),
    revokeUserApproval: build.mutation<RevokeUserApprovalApiResponse, RevokeUserApprovalApiArg>({
      query: (queryArg) => ({
        url: `/api/admin/users/${queryArg}/revoke-approval`,
        method: 'POST',
      }),
    }),
    rejectUser: build.mutation<RejectUserApiResponse, RejectUserApiArg>({
      query: (queryArg) => ({ url: `/api/admin/users/${queryArg}/reject`, method: 'POST' }),
    }),
    createInvitation: build.mutation<CreateInvitationApiResponse, CreateInvitationApiArg>({
      query: (queryArg) => ({ url: `/api/admin/invitations`, method: 'POST', body: queryArg }),
    }),
    listInvitations: build.query<ListInvitationsApiResponse, ListInvitationsApiArg>({
      query: () => ({ url: `/api/admin/invitations` }),
    }),
    revokeInvitation: build.mutation<RevokeInvitationApiResponse, RevokeInvitationApiArg>({
      query: (queryArg) => ({ url: `/api/admin/invitations/${queryArg}/revoke`, method: 'POST' }),
    }),
    regenerateAllThumbnails: build.mutation<
      RegenerateAllThumbnailsApiResponse,
      RegenerateAllThumbnailsApiArg
    >({
      query: () => ({ url: `/api/admin/thumbnails/regenerate-all`, method: 'POST' }),
    }),
    createDocument: build.mutation<CreateDocumentApiResponse, CreateDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/documents`, method: 'POST', body: queryArg }),
    }),
    getAllDocuments: build.query<GetAllDocumentsApiResponse, GetAllDocumentsApiArg>({
      query: (queryArg) => ({
        url: `/api/documents`,
        params: {
          q: queryArg.q,
          since: queryArg.since,
        },
      }),
    }),
    paginateDocument: build.mutation<PaginateDocumentApiResponse, PaginateDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/documents/paginate`, method: 'POST', body: queryArg }),
    }),
    duplicateDocument: build.mutation<DuplicateDocumentApiResponse, DuplicateDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/duplicate`, method: 'POST' }),
    }),
    getDocumentRaw: build.query<GetDocumentRawApiResponse, GetDocumentRawApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/raw` }),
    }),
    getDocumentThumbnailLight: build.query<
      GetDocumentThumbnailLightApiResponse,
      GetDocumentThumbnailLightApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/thumbnail/light` }),
    }),
    getDocumentThumbnailDark: build.query<
      GetDocumentThumbnailDarkApiResponse,
      GetDocumentThumbnailDarkApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/thumbnail/dark` }),
    }),
    getDocument: build.query<GetDocumentApiResponse, GetDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}` }),
    }),
    putDocument: build.mutation<PutDocumentApiResponse, PutDocumentApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}`,
        method: 'PUT',
        body: queryArg.putDocumentDto,
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
          'If-Match': queryArg['If-Match'],
        },
      }),
    }),
    patchDocument: build.mutation<PatchDocumentApiResponse, PatchDocumentApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}`,
        method: 'PATCH',
        body: queryArg.patchDocumentDto,
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
        },
      }),
    }),
    deleteDocument: build.mutation<DeleteDocumentApiResponse, DeleteDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}`, method: 'DELETE' }),
    }),
    getDocumentOutline: build.query<GetDocumentOutlineApiResponse, GetDocumentOutlineApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/outline` }),
    }),
    exportDocument: build.query<ExportDocumentApiResponse, ExportDocumentApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/export`,
        params: {
          format: queryArg.format,
        },
      }),
    }),
    importDocument: build.mutation<ImportDocumentApiResponse, ImportDocumentApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/import`,
        method: 'POST',
        body: queryArg.body,
        params: {
          format: queryArg.format,
          title: queryArg.title,
        },
      }),
    }),
    listDocumentRevisions: build.query<
      ListDocumentRevisionsApiResponse,
      ListDocumentRevisionsApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/revisions` }),
    }),
    getDocumentRevision: build.query<GetDocumentRevisionApiResponse, GetDocumentRevisionApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/revisions/${queryArg.revision}`,
      }),
    }),
    restoreDocumentRevision: build.mutation<
      RestoreDocumentRevisionApiResponse,
      RestoreDocumentRevisionApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/revisions/${queryArg.revision}/restore`,
        method: 'POST',
        headers: {
          'If-Match': queryArg['If-Match'],
        },
      }),
    }),
    acquireDocumentLock: build.mutation<AcquireDocumentLockApiResponse, AcquireDocumentLockApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/lock`,
        method: 'POST',
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
        },
      }),
    }),
    releaseDocumentLock: build.mutation<ReleaseDocumentLockApiResponse, ReleaseDocumentLockApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/lock`,
        method: 'DELETE',
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
        },
      }),
    }),
    takeOverDocumentLock: build.mutation<
      TakeOverDocumentLockApiResponse,
      TakeOverDocumentLockApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/lock/take-over`,
        method: 'POST',
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
        },
      }),
    }),
    renewDocumentLock: build.mutation<RenewDocumentLockApiResponse, RenewDocumentLockApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/lock/renew`,
        method: 'POST',
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
        },
      }),
    }),
    streamDocumentEvents: build.query<StreamDocumentEventsApiResponse, StreamDocumentEventsApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/events` }),
    }),
    getDocumentMembers: build.query<GetDocumentMembersApiResponse, GetDocumentMembersApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/members` }),
    }),
    addDocumentMember: build.mutation<AddDocumentMemberApiResponse, AddDocumentMemberApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/members`,
        method: 'POST',
        body: queryArg.createDocumentMemberDto,
      }),
    }),
    updateDocumentMember: build.mutation<
      UpdateDocumentMemberApiResponse,
      UpdateDocumentMemberApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/members/${queryArg.memberId}`,
        method: 'PATCH',
        body: queryArg.updateDocumentMemberDto,
      }),
    }),
    removeDocumentMember: build.mutation<
      RemoveDocumentMemberApiResponse,
      RemoveDocumentMemberApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/members/${queryArg.memberId}`,
        method: 'DELETE',
      }),
    }),
    getDocumentPublicShare: build.query<
      GetDocumentPublicShareApiResponse,
      GetDocumentPublicShareApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/public-share` }),
    }),
    enableDocumentPublicShare: build.mutation<
      EnableDocumentPublicShareApiResponse,
      EnableDocumentPublicShareApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/public-share`, method: 'POST' }),
    }),
    disableDocumentPublicShare: build.mutation<
      DisableDocumentPublicShareApiResponse,
      DisableDocumentPublicShareApiArg
    >({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/public-share`, method: 'DELETE' }),
    }),
    rotateDocumentPublicShare: build.mutation<
      RotateDocumentPublicShareApiResponse,
      RotateDocumentPublicShareApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg}/public-share/rotate`,
        method: 'POST',
      }),
    }),
    getDocumentCodex: build.query<GetDocumentCodexApiResponse, GetDocumentCodexApiArg>({
      query: (queryArg) => ({ url: `/api/documents/${queryArg}/codex` }),
    }),
    putDocumentCodex: build.mutation<PutDocumentCodexApiResponse, PutDocumentCodexApiArg>({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/codex`,
        method: 'PUT',
        body: queryArg.putDocumentCodexDto,
        headers: {
          'X-Client-Id': queryArg['X-Client-Id'],
          'If-Match': queryArg['If-Match'],
        },
      }),
    }),
    suggestDocumentCodexTags: build.mutation<
      SuggestDocumentCodexTagsApiResponse,
      SuggestDocumentCodexTagsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/documents/${queryArg.id}/codex/suggest-tags`,
        method: 'POST',
        body: queryArg.suggestCodexTagsBodyDto,
      }),
    }),
    getPublicDocument: build.query<GetPublicDocumentApiResponse, GetPublicDocumentApiArg>({
      query: (queryArg) => ({ url: `/api/public/documents/${queryArg}` }),
    }),
    getPublicDocumentThumbnailLight: build.query<
      GetPublicDocumentThumbnailLightApiResponse,
      GetPublicDocumentThumbnailLightApiArg
    >({
      query: (queryArg) => ({ url: `/api/public/documents/${queryArg}/thumbnail/light` }),
    }),
    getPublicDocumentThumbnailDark: build.query<
      GetPublicDocumentThumbnailDarkApiResponse,
      GetPublicDocumentThumbnailDarkApiArg
    >({
      query: (queryArg) => ({ url: `/api/public/documents/${queryArg}/thumbnail/dark` }),
    }),
    getGoogleIntegrationStatus: build.query<
      GetGoogleIntegrationStatusApiResponse,
      GetGoogleIntegrationStatusApiArg
    >({
      query: () => ({ url: `/api/integrations/google/status` }),
    }),
    unlinkGoogleIntegration: build.mutation<
      UnlinkGoogleIntegrationApiResponse,
      UnlinkGoogleIntegrationApiArg
    >({
      query: () => ({ url: `/api/integrations/google`, method: 'DELETE' }),
    }),
    listGoogleDocs: build.query<ListGoogleDocsApiResponse, ListGoogleDocsApiArg>({
      query: () => ({ url: `/api/integrations/google/docs` }),
    }),
    syncGoogleDocs: build.mutation<SyncGoogleDocsApiResponse, SyncGoogleDocsApiArg>({
      query: (queryArg) => ({
        url: `/api/integrations/google/sync`,
        method: 'POST',
        body: queryArg,
      }),
    }),
    unlinkGoogleDocumentLink: build.mutation<
      UnlinkGoogleDocumentLinkApiResponse,
      UnlinkGoogleDocumentLinkApiArg
    >({
      query: (queryArg) => ({
        url: `/api/integrations/google/links/by-document/${queryArg}`,
        method: 'DELETE',
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as enhancedApi };
export type RegisterApiResponse = /** status 201  */ UserResponseDto;
export type RegisterApiArg = RegisterDto;
export type GetInvitationApiResponse = /** status 200  */ InvitationPublicResponseDto;
export type GetInvitationApiArg = /** Raw invitation token from the invite link */ string;
export type LoginApiResponse = /** status 200  */ AuthResponseDto;
export type LoginApiArg = LoginDto;
export type GoogleAuthApiResponse = unknown;
export type GoogleAuthApiArg = {
  /** Invitation token required when creating a new account via Google */
  invite?: any;
  /** Redirect target after OAuth (default web) */
  client?: 'web' | 'mobile';
};
export type GoogleLinkApiResponse = unknown;
export type GoogleLinkApiArg = {
  /** Web only: where to land after linking (default /profile/integrations). Also `/documents/{uuid}` for document settings. */
  returnPath?: any;
  /** JWT access token (alternative to Authorization header for mobile ASWebAuthenticationSession) */
  accessToken?: any;
  /** Redirect target after link (default web) */
  client?: 'web' | 'mobile';
};
export type GoogleAuthCallbackApiResponse = unknown;
export type GoogleAuthCallbackApiArg = void;
export type RefreshApiResponse = /** status 200  */ AuthResponseDto;
export type RefreshApiArg = RefreshDto;
export type AuthControllerLogoutApiResponse = unknown;
export type AuthControllerLogoutApiArg = void;
export type GetProfileApiResponse = /** status 200  */ UserResponseDto;
export type GetProfileApiArg = void;
export type UpdateProfileApiResponse = /** status 200  */ UserResponseDto;
export type UpdateProfileApiArg = UpdateProfileDto;
export type ListPendingUsersApiResponse = /** status 200  */ UserResponseDto[];
export type ListPendingUsersApiArg = void;
export type ListUsersApiResponse = /** status 200  */ AdminUserResponseDto[];
export type ListUsersApiArg = void;
export type ApproveUserApiResponse = /** status 200  */ UserResponseDto;
export type ApproveUserApiArg = string;
export type RevokeUserApprovalApiResponse = /** status 200  */ AdminUserResponseDto;
export type RevokeUserApprovalApiArg = string;
export type RejectUserApiResponse = unknown;
export type RejectUserApiArg = string;
export type CreateInvitationApiResponse = /** status 201  */ CreateInvitationResponseDto;
export type CreateInvitationApiArg = CreateInvitationDto;
export type ListInvitationsApiResponse = /** status 200  */ InvitationResponseDto[];
export type ListInvitationsApiArg = void;
export type RevokeInvitationApiResponse = /** status 200  */ InvitationResponseDto;
export type RevokeInvitationApiArg = string;
export type RegenerateAllThumbnailsApiResponse =
  /** status 200  */ RegenerateAllThumbnailsResponseDto;
export type RegenerateAllThumbnailsApiArg = void;
export type CreateDocumentApiResponse = /** status 201  */ CreateDocumentResponseDto;
export type CreateDocumentApiArg = CreateDocumentDto;
export type GetAllDocumentsApiResponse = /** status 200  */ DocumentResponseDto[];
export type GetAllDocumentsApiArg = {
  /** Full-text search */
  q?: string;
  /** ISO-8601 timestamp or sync cursor — incremental registry changes for pull */
  since?: string;
};
export type PaginateDocumentApiResponse = /** status 200  */ PaginateDocumentResponseDto;
export type PaginateDocumentApiArg = PaginateDocumentDto;
export type DuplicateDocumentApiResponse = /** status 201  */ CreateDocumentResponseDto;
export type DuplicateDocumentApiArg = string;
export type GetDocumentRawApiResponse = unknown;
export type GetDocumentRawApiArg = string;
export type GetDocumentThumbnailLightApiResponse = unknown;
export type GetDocumentThumbnailLightApiArg = string;
export type GetDocumentThumbnailDarkApiResponse = unknown;
export type GetDocumentThumbnailDarkApiArg = string;
export type GetDocumentApiResponse = /** status 200  */ DocumentResponseDto;
export type GetDocumentApiArg = string;
export type PutDocumentApiResponse = /** status 200  */ DocumentResponseDto;
export type PutDocumentApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
  /** Expected document revision (plain number or quoted ETag) */
  'If-Match': string;
  putDocumentDto: PutDocumentDto;
};
export type PatchDocumentApiResponse = /** status 200  */ DocumentResponseDto;
export type PatchDocumentApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
  patchDocumentDto: PatchDocumentDto;
};
export type DeleteDocumentApiResponse = unknown;
export type DeleteDocumentApiArg = string;
export type GetDocumentOutlineApiResponse = /** status 200  */ DocumentOutlineResponseDto;
export type GetDocumentOutlineApiArg = string;
export type ExportDocumentApiResponse = unknown;
export type ExportDocumentApiArg = {
  id: string;
  /** Target export format */
  format: 'docx' | 'odt' | 'rtf' | 'md' | 'pdf' | 'epub';
};
export type ImportDocumentApiResponse = /** status 201  */ CreateDocumentResponseDto;
export type ImportDocumentApiArg = {
  /** Bidirectional formats only; pdf/epub return 415 */
  format: 'docx' | 'odt' | 'rtf' | 'md' | 'pdf' | 'epub';
  /** Optional title override for the created document */
  title?: string;
  body: {
    /** Document file to import */
    file: Blob;
    /** Optional title override (also accepted as query) */
    title?: string;
  };
};
export type ListDocumentRevisionsApiResponse = /** status 200  */ DocumentRevisionsResponseDto;
export type ListDocumentRevisionsApiArg = string;
export type GetDocumentRevisionApiResponse = /** status 200  */ DocumentRevisionSnapshotResponseDto;
export type GetDocumentRevisionApiArg = {
  id: string;
  revision: string;
};
export type RestoreDocumentRevisionApiResponse = /** status 200  */ DocumentResponseDto;
export type RestoreDocumentRevisionApiArg = {
  id: string;
  revision: string;
  /** Expected document revision (plain number or quoted ETag) */
  'If-Match': string;
};
export type AcquireDocumentLockApiResponse = /** status 200  */ DocumentLockResponseDto;
export type AcquireDocumentLockApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
};
export type ReleaseDocumentLockApiResponse = unknown;
export type ReleaseDocumentLockApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
};
export type TakeOverDocumentLockApiResponse = /** status 200  */ DocumentLockResponseDto;
export type TakeOverDocumentLockApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
};
export type RenewDocumentLockApiResponse = /** status 200  */ DocumentLockResponseDto;
export type RenewDocumentLockApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
};
export type StreamDocumentEventsApiResponse = unknown;
export type StreamDocumentEventsApiArg = string;
export type GetDocumentMembersApiResponse = /** status 200  */ DocumentMemberResponseDto[];
export type GetDocumentMembersApiArg = string;
export type AddDocumentMemberApiResponse = /** status 201  */ DocumentMemberResponseDto;
export type AddDocumentMemberApiArg = {
  id: string;
  createDocumentMemberDto: CreateDocumentMemberDto;
};
export type UpdateDocumentMemberApiResponse = /** status 200  */ DocumentMemberResponseDto;
export type UpdateDocumentMemberApiArg = {
  id: string;
  memberId: string;
  updateDocumentMemberDto: UpdateDocumentMemberDto;
};
export type RemoveDocumentMemberApiResponse = unknown;
export type RemoveDocumentMemberApiArg = {
  id: string;
  memberId: string;
};
export type GetDocumentPublicShareApiResponse = /** status 200  */ PublicShareStatusDto;
export type GetDocumentPublicShareApiArg = string;
export type EnableDocumentPublicShareApiResponse = /** status 201  */ PublicShareStatusDto;
export type EnableDocumentPublicShareApiArg = string;
export type DisableDocumentPublicShareApiResponse = /** status 200  */ PublicShareStatusDto;
export type DisableDocumentPublicShareApiArg = string;
export type RotateDocumentPublicShareApiResponse = /** status 201  */ PublicShareStatusDto;
export type RotateDocumentPublicShareApiArg = string;
export type GetDocumentCodexApiResponse = /** status 200  */ DocumentCodexDto;
export type GetDocumentCodexApiArg = string;
export type PutDocumentCodexApiResponse = /** status 200  */ DocumentCodexDto;
export type PutDocumentCodexApiArg = {
  id: string;
  /** Opaque client instance id for events stream echo suppression (UUID preferred) */
  'X-Client-Id'?: string;
  /** Expected document revision (plain number or quoted ETag) */
  'If-Match': string;
  putDocumentCodexDto: PutDocumentCodexDto;
};
export type SuggestDocumentCodexTagsApiResponse = /** status 200  */ SuggestCodexTagsResponseDto;
export type SuggestDocumentCodexTagsApiArg = {
  id: string;
  suggestCodexTagsBodyDto: SuggestCodexTagsBodyDto;
};
export type GetPublicDocumentApiResponse = /** status 200  */ PublicDocumentResponseDto;
export type GetPublicDocumentApiArg = string;
export type GetPublicDocumentThumbnailLightApiResponse = unknown;
export type GetPublicDocumentThumbnailLightApiArg = string;
export type GetPublicDocumentThumbnailDarkApiResponse = unknown;
export type GetPublicDocumentThumbnailDarkApiArg = string;
export type GetGoogleIntegrationStatusApiResponse = /** status 200  */ GoogleStatusResponseDto;
export type GetGoogleIntegrationStatusApiArg = void;
export type UnlinkGoogleIntegrationApiResponse = unknown;
export type UnlinkGoogleIntegrationApiArg = void;
export type ListGoogleDocsApiResponse = /** status 200  */ GoogleDocListItemDto[];
export type ListGoogleDocsApiArg = void;
export type SyncGoogleDocsApiResponse = /** status 200  */ GoogleSyncItemResultDto[];
export type SyncGoogleDocsApiArg = GoogleSyncRequestDto;
export type UnlinkGoogleDocumentLinkApiResponse = unknown;
export type UnlinkGoogleDocumentLinkApiArg = string;
export type UserResponseDto = {
  /** User ID */
  id: string;
  /** User email */
  email: string;
  /** User name */
  name?: string;
  /** Whether a super admin has approved this account */
  isApproved: boolean;
  /** Platform super admin (can approve pending users) */
  isSuperAdmin: boolean;
};
export type RegisterDto = {
  /** User email address */
  email: string;
  /** User password (min 8 characters) */
  password: string;
  /** User name */
  name?: string;
  /** One-time invitation token required to create an account */
  invitationToken: string;
};
export type InvitationPublicResponseDto = {
  /** When this invitation expires */
  expiresAt: string;
};
export type AuthResponseDto = {
  /** JWT Access Token */
  accessToken: string;
  /** Long-lived refresh token; use POST /auth/refresh to renew access token */
  refreshToken: string;
  /** User profile details */
  user: UserResponseDto;
};
export type LoginDto = {
  /** User email address */
  email: string;
  /** User password */
  password: string;
};
export type RefreshDto = {
  /** Refresh token returned on login or previous refresh.
    Optional when the httpOnly `mt_refresh` cookie is present (web). */
  refreshToken?: string;
};
export type UpdateProfileDto = {
  /** User email */
  email?: string;
  /** User name */
  name?: string;
  /** User password */
  password?: string;
};
export type AdminUserResponseDto = {
  id: string;
  email: string;
  name?: string;
  isApproved: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
};
export type CreateInvitationResponseDto = {
  id: string;
  createdByUserId: string;
  expiresAt: string;
  usedAt?: string | null;
  usedByUserId?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  status: 'pending' | 'used' | 'revoked' | 'expired';
  /** Raw invitation token (returned only on create; never persisted) */
  token: string;
  /** Shareable registration URL embedding the raw token */
  inviteUrl: string;
};
export type CreateInvitationDto = {
  /** Days until the invitation expires (default 14) */
  expiresInDays?: number;
};
export type InvitationResponseDto = {
  id: string;
  createdByUserId: string;
  expiresAt: string;
  usedAt?: string | null;
  usedByUserId?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  status: 'pending' | 'used' | 'revoked' | 'expired';
};
export type RegenerateAllThumbnailsResponseDto = {
  processed: number;
  failed: number;
  errors?: string[];
};
export type DocumentPageLayoutDto = {
  /** Destination page format preset */
  preset: 'pocket' | 'a4' | 'custom';
  /** Page width in mm (required when preset is custom) */
  widthMm?: number;
  /** Page height in mm (required when preset is custom) */
  heightMm?: number;
  /** Top margin in mm (required when preset is custom) */
  marginTopMm?: number;
  /** Bottom margin in mm (required when preset is custom) */
  marginBottomMm?: number;
  /** Left margin in mm (required when preset is custom) */
  marginLeftMm?: number;
  /** Right margin in mm (required when preset is custom) */
  marginRightMm?: number;
  /** Body text size in points for destination layout and pagination (independent of page trim) */
  bodySizePt?: number;
};
export type DocumentEditorAddonsDto = {
  /** Enable Math toolbar insert controls (inline and block math) */
  math: boolean;
};
export type DocumentPageBreakDto = {
  /** UTF-16 document position where the next page starts */
  pos: number;
  /** Unused space at the bottom of the closed page, in preview px */
  trailingSpacePx: number;
};
export type DocumentNoteDto = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};
export type CodexCardPositionDto = {
  x: number;
  y: number;
};
export type CodexCardDto = {
  id: string;
  title: string;
  body: string;
  kind?: string;
  layer?: 'fabula' | 'sjuzhet';
  tags?: string[];
  color?:
    | 'yellow'
    | 'cream'
    | 'sand'
    | 'mint'
    | 'lavender'
    | 'peach'
    | 'slate'
    | 'seafoam'
    | 'teal'
    | 'sage'
    | 'sky'
    | 'indigo'
    | 'mist'
    | 'coral'
    | 'apricot'
    | 'rose'
    | 'terracotta'
    | 'amber'
    | 'blush';
  position?: CodexCardPositionDto;
  order?: number;
  /** Parallel Fabula narration sequence (author order, not createdAt). */
  fabulaOrder?: number;
  createdAt: string;
  updatedAt: string;
};
export type CodexRelationDto = {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
};
export type DocumentCodexDto = {
  cards: CodexCardDto[];
  relations: CodexRelationDto[];
};
export type DocumentBiblioItemDto = {
  /** Cite key referenced by [@id] in the document body */
  id: string;
  type?: string;
  title?: string;
};
export type DocumentResponseDto = {
  /** Owning user id */
  ownerId?: string | null;
  /** Stable OFL family id for editor body font */
  typography:
    | 'literata'
    | 'source-serif-4'
    | 'libre-baskerville'
    | 'inter'
    | 'source-sans-3'
    | 'jetbrains-mono';
  /** Document type controlling feature availability */
  documentType: 'plain' | 'publication' | 'poem';
  /** Destination page format for reader-preview layout */
  pageLayout: DocumentPageLayoutDto;
  /** Editor toolbar addons persisted on the document */
  editorAddons: DocumentEditorAddonsDto;
  /** Destination page count from shared pagination (recomputed on save) */
  pageCount: number;
  /** Destination page breaks for folio overlays */
  pageBreaks?: DocumentPageBreakDto[] | null;
  /** Relative URL for the light-theme list thumbnail PNG (auth required) */
  listThumbnailLightUrl?: string | null;
  /** Relative URL for the dark-theme list thumbnail PNG (auth required) */
  listThumbnailDarkUrl?: string | null;
  /** Whether pre-rendered list thumbnails are available */
  hasListThumbnail: boolean;
  /** Sidecar notes (present on get/create/put) */
  notes?: DocumentNoteDto[];
  /** Narrative Codex sidecar (publication only) */
  codex?: DocumentCodexDto;
  /** CSL-JSON bibliography sidecar (stored in biblio.json, distinct from notes.json) */
  biblio?: DocumentBiblioItemDto[];
  /** User id holding the edit lease, if any (may be expired — check lockExpiresAt). */
  lockedBy?: string | null;
  /** Whether an anyone-with-the-link public URL is currently enabled */
  publicShareEnabled: boolean;
  id: string;
  title: string;
  path: string;
  revision: number;
  author?: string;
  language: string;
  bodyExcerpt?: string;
  /** Full markdown body (present on get/create/put) */
  body?: string;
  lastOpen?: string;
  lockedAt?: string | null;
  lockExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
};
export type CreateDocumentResponseDto = {
  document: DocumentResponseDto;
  accessToken: string;
};
export type CreateDocumentDto = {
  /** Stable OFL family id for editor body font */
  typography?:
    | 'literata'
    | 'source-serif-4'
    | 'libre-baskerville'
    | 'inter'
    | 'source-sans-3'
    | 'jetbrains-mono';
  /** Document type controlling feature availability */
  documentType?: 'plain' | 'publication' | 'poem';
  /** Destination page format for reader-preview layout */
  pageLayout?: DocumentPageLayoutDto;
  /** Editor toolbar addons persisted on the document */
  editorAddons?: DocumentEditorAddonsDto;
  /** Optional initial sidecar notes (stored in notes.json) */
  notes?: DocumentNoteDto[];
  /** Optional initial Codex sidecar (stored in codex.json) */
  codex?: DocumentCodexDto;
  /** Optional initial CSL-JSON bibliography sidecar (stored in biblio.json, distinct from notes.json) */
  biblio?: DocumentBiblioItemDto[];
  title: string;
  author?: string;
  language?: string;
  body?: string;
};
export type PaginateDocumentResponseDto = {
  /** Number of destination pages */
  pageCount: number;
  /** Page breaks (pos + trailingSpacePx) */
  breaks: DocumentPageBreakDto[];
};
export type PaginateDocumentDto = {
  /** Markdown body to paginate */
  body: string;
  /** Destination page format (defaults to pocket) */
  pageLayout?: DocumentPageLayoutDto;
  /** Stable OFL family id for editor body font */
  typography?:
    | 'literata'
    | 'source-serif-4'
    | 'libre-baskerville'
    | 'inter'
    | 'source-sans-3'
    | 'jetbrains-mono';
};
export type DocumentConflictResponseDto = {
  message: string;
  /** Current server revision */
  serverRevision: number;
  /** Server updatedAt (ISO-8601) */
  serverUpdatedAt: string;
  /** Relative API path to raw content.md for sync workers (append to API base) */
  snapshotUrl?: string;
};
export type DocumentLockedResponseDto = {
  message: string;
  lockedBy: string;
  lockedAt?: string;
  lockExpiresAt: string;
};
export type PutDocumentDto = {
  /** Stable OFL family id for editor body font */
  typography?:
    | 'literata'
    | 'source-serif-4'
    | 'libre-baskerville'
    | 'inter'
    | 'source-sans-3'
    | 'jetbrains-mono';
  /** Document type controlling feature availability */
  documentType?: 'plain' | 'publication' | 'poem';
  /** Destination page format for reader-preview layout */
  pageLayout?: DocumentPageLayoutDto;
  /** Editor toolbar addons persisted on the document */
  editorAddons?: DocumentEditorAddonsDto;
  /** Sidecar notes for this document (stored in notes.json) */
  notes?: DocumentNoteDto[];
  /** Narrative Codex sidecar (stored in codex.json) */
  codex?: DocumentCodexDto;
  /** CSL-JSON bibliography sidecar for this document (stored in biblio.json, distinct from notes.json) */
  biblio?: DocumentBiblioItemDto[];
  /** Opaque client id for sync hints (persisted in meta.json) */
  clientId?: string;
  /** History checkpoint policy for this write. `auto` checkpoints at most every 3 minutes while content changed; `manual` always checkpoints; `skip` never does. */
  checkpointMode?: 'auto' | 'manual' | 'skip';
  title?: string;
  author?: string;
  language?: string;
  body: string;
};
export type PatchDocumentDto = {
  /** Stable OFL family id for editor body font */
  typography?:
    | 'literata'
    | 'source-serif-4'
    | 'libre-baskerville'
    | 'inter'
    | 'source-sans-3'
    | 'jetbrains-mono';
  /** Document type controlling feature availability */
  documentType?: 'plain' | 'publication' | 'poem';
  /** Destination page format for reader-preview layout */
  pageLayout?: DocumentPageLayoutDto;
  /** Editor toolbar addons persisted on the document */
  editorAddons?: DocumentEditorAddonsDto;
  title?: string;
  author?: string;
  language?: string;
};
export type OutlineHeadingDto = {
  type: 'heading' | 'section';
  level: number;
  title: string;
  line: number;
};
export type DocumentOutlineResponseDto = {
  headings: OutlineHeadingDto[];
};
export type DocumentRevisionCheckpointDto = {
  id: string;
  /** Document revision captured by this checkpoint */
  revision: number;
  /** ISO-8601 timestamp */
  createdAt: string;
  createdByUserId?: string;
  kind: 'auto' | 'manual' | 'restore';
  /** i18n key for UI label */
  labelKey: 'auto' | 'manual' | 'restore';
  /** SHA-256 of the content-addressed envelope */
  contentHash: string;
  parentCheckpointId?: string;
  byteLength: number;
};
export type DocumentRevisionsResponseDto = {
  checkpoints: DocumentRevisionCheckpointDto[];
};
export type DocumentRevisionSnapshotResponseDto = {
  checkpoint: DocumentRevisionCheckpointDto;
  /** Markdown body (plaintext encoding only) */
  body: string;
  /** Notes sidecar payload */
  notes: object[];
  /** Codex sidecar captured in the envelope. Absent on legacy checkpoints written before Codex entered history. */
  codex?: DocumentCodexDto;
  /** CSL-JSON bibliography sidecar captured in the envelope. Absent on legacy checkpoints written before biblio entered history. */
  biblio?: DocumentBiblioItemDto[];
  /** Envelope encoding. v1 stores plaintext bodies the API can read (FTS, restore). */
  payloadEncoding: 'utf8-plain';
};
export type DocumentLockResponseDto = {
  documentId: string;
  /** User id holding the lease */
  lockedBy: string;
  lockedAt: string;
  lockExpiresAt: string;
  /** True when the caller holds this lease */
  heldByMe: boolean;
};
export type DocumentMemberResponseDto = {
  id: string;
  role: 'owner' | 'editor' | 'viewer';
  userId: string;
  userEmail: string;
  userName?: string;
};
export type CreateDocumentMemberDto = {
  userEmail: string;
  role?: 'owner' | 'editor' | 'viewer';
};
export type UpdateDocumentMemberDto = {
  role: 'owner' | 'editor' | 'viewer';
};
export type PublicShareStatusDto = {
  enabled: boolean;
  /** Opaque share token (present once created; may be inactive) */
  token?: string | null;
  /** Absolute web URL when sharing is enabled */
  url?: string | null;
};
export type PutDocumentCodexDto = {
  cards: CodexCardDto[];
  relations: CodexRelationDto[];
  /** History checkpoint policy for this write. `auto` checkpoints at most every 3 minutes while content changed; `manual` always checkpoints; `skip` never does. */
  checkpointMode?: 'auto' | 'manual' | 'skip';
};
export type SuggestedCodexTagDto = {
  label: string;
  score: number;
  fromPostIt: boolean;
  alreadyInDocument: boolean;
};
export type SuggestCodexTagsResponseDto = {
  suggestions: SuggestedCodexTagDto[];
};
export type SuggestCodexTagsBodyDto = {
  /** Codex card id being edited */
  cardId: string;
  /** Unsaved title draft */
  title?: string;
  /** Unsaved body draft */
  body?: string;
  /** Unsaved tags draft */
  tags?: string[];
  /** Unsaved kind/layer draft */
  kind?: string;
};
export type PublicDocumentResponseDto = {
  pageLayout: DocumentPageLayoutDto;
  pageBreaks?: DocumentPageBreakDto[] | null;
  notes?: DocumentNoteDto[];
  /** CSL-JSON bibliography sidecar (stored in biblio.json) */
  biblio?: DocumentBiblioItemDto[];
  title: string;
  author?: string;
  language: string;
  typography: string;
  documentType: string;
  pageCount: number;
  body: string;
  updatedAt: string;
};
export type GoogleStatusResponseDto = {
  linked: boolean;
  email?: string;
};
export type GoogleDocListItemDto = {
  /** Google Drive file id */
  id: string;
  name: string;
  /** ISO-8601 modified time from Google */
  modifiedTime: string;
  /** Linked Hexabatz document id when already synced */
  linkedDocumentId?: string;
  /** Last sync direction for this link (defaults to newest) */
  direction?: 'google_to_app' | 'app_to_google' | 'newest';
};
export type GoogleSyncItemResultDto = {
  googleFileId: string;
  documentId: string;
  direction: 'google_to_app' | 'app_to_google' | 'newest';
  action: 'imported' | 'exported' | 'noop' | 'created';
  title: string;
};
export type GoogleSyncItemDto = {
  /** Google Drive file id */
  googleFileId: string;
  direction?: 'google_to_app' | 'app_to_google' | 'newest';
  /** Existing Hexabatz document id (required for app_to_google without a prior link) */
  documentId?: string;
};
export type GoogleSyncRequestDto = {
  items: GoogleSyncItemDto[];
};
export const {
  useRegisterMutation,
  useGetInvitationQuery,
  useLoginMutation,
  useGoogleAuthQuery,
  useGoogleLinkQuery,
  useGoogleAuthCallbackQuery,
  useRefreshMutation,
  useAuthControllerLogoutMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useListPendingUsersQuery,
  useListUsersQuery,
  useApproveUserMutation,
  useRevokeUserApprovalMutation,
  useRejectUserMutation,
  useCreateInvitationMutation,
  useListInvitationsQuery,
  useRevokeInvitationMutation,
  useRegenerateAllThumbnailsMutation,
  useCreateDocumentMutation,
  useGetAllDocumentsQuery,
  usePaginateDocumentMutation,
  useDuplicateDocumentMutation,
  useGetDocumentRawQuery,
  useGetDocumentThumbnailLightQuery,
  useGetDocumentThumbnailDarkQuery,
  useGetDocumentQuery,
  usePutDocumentMutation,
  usePatchDocumentMutation,
  useDeleteDocumentMutation,
  useGetDocumentOutlineQuery,
  useExportDocumentQuery,
  useImportDocumentMutation,
  useListDocumentRevisionsQuery,
  useGetDocumentRevisionQuery,
  useRestoreDocumentRevisionMutation,
  useAcquireDocumentLockMutation,
  useReleaseDocumentLockMutation,
  useTakeOverDocumentLockMutation,
  useRenewDocumentLockMutation,
  useStreamDocumentEventsQuery,
  useGetDocumentMembersQuery,
  useAddDocumentMemberMutation,
  useUpdateDocumentMemberMutation,
  useRemoveDocumentMemberMutation,
  useGetDocumentPublicShareQuery,
  useEnableDocumentPublicShareMutation,
  useDisableDocumentPublicShareMutation,
  useRotateDocumentPublicShareMutation,
  useGetDocumentCodexQuery,
  usePutDocumentCodexMutation,
  useSuggestDocumentCodexTagsMutation,
  useGetPublicDocumentQuery,
  useGetPublicDocumentThumbnailLightQuery,
  useGetPublicDocumentThumbnailDarkQuery,
  useGetGoogleIntegrationStatusQuery,
  useUnlinkGoogleIntegrationMutation,
  useListGoogleDocsQuery,
  useSyncGoogleDocsMutation,
  useUnlinkGoogleDocumentLinkMutation,
} = injectedRtkApi;
