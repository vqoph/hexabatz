import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

export type ApiTag =
  'User' | 'Document' | 'GoogleIntegration' | 'GoogleDocs' | 'AdminUser' | 'Invitation';

function cacheTag<T extends ApiTag>(type: T, id: string) {
  return { type, id };
}

type TagCallback<TArg> = (
  result: unknown,
  error: FetchBaseQueryError | undefined,
  arg: TArg,
) => ReturnType<typeof cacheTag>[];

export const documentTags = {
  providesAll: ['Document'] as const,
  providesOne: ((_r, _e, id: string) => [cacheTag('Document', id)]) as TagCallback<string>,
  invalidatesAll: ['Document'] as const,
  invalidatesOne: ((_r, _e, arg: { id: string } | string) => {
    const id = typeof arg === 'string' ? arg : arg.id;
    return [cacheTag('Document', id), 'Document'];
  }) as TagCallback<{ id: string } | string>,
};

export const googleTags = {
  providesIntegration: ['GoogleIntegration'] as const,
  invalidatesIntegration: ['GoogleIntegration'] as const,
  providesDocs: ['GoogleDocs'] as const,
  invalidatesDocsAndIntegration: ['GoogleDocs', 'GoogleIntegration', 'Document'] as const,
};

export const adminTags = {
  providesUsers: ['AdminUser'] as const,
  invalidatesUsers: ['AdminUser'] as const,
  providesInvitations: ['Invitation'] as const,
  invalidatesInvitations: ['Invitation'] as const,
};
