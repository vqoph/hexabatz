import { E2E_API_URL } from './fixtures';

type ApiRequest = {
  get: (
    url: string,
    options?: { headers?: Record<string, string> },
  ) => Promise<{
    ok: () => boolean;
    status: () => number;
    headers: () => Record<string, string>;
    json: () => Promise<Record<string, unknown>>;
    text: () => Promise<string>;
  }>;
  post: (
    url: string,
    options?: { headers?: Record<string, string>; data?: unknown },
  ) => Promise<{
    ok: () => boolean;
    status: () => number;
    json: () => Promise<Record<string, unknown>>;
    text: () => Promise<string>;
  }>;
  put: (
    url: string,
    options?: { headers?: Record<string, string>; data?: unknown },
  ) => Promise<{
    ok: () => boolean;
    status: () => number;
    json: () => Promise<Record<string, unknown>>;
    text: () => Promise<string>;
  }>;
};

export type DocumentApiRecord = Record<string, unknown> & {
  id: string;
  revision: number;
  body: string;
  notes?: Array<Record<string, unknown>>;
};

export async function getDocument(
  request: ApiRequest,
  accessToken: string,
  documentId: string,
): Promise<DocumentApiRecord> {
  const response = await request.get(`${E2E_API_URL}/api/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok()) {
    throw new Error(`GET document failed (${response.status()}): ${await response.text()}`);
  }
  return response.json() as Promise<DocumentApiRecord>;
}

export async function acquireDocumentLock(
  request: ApiRequest,
  accessToken: string,
  documentId: string,
): Promise<void> {
  const response = await request.post(`${E2E_API_URL}/api/documents/${documentId}/lock`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok()) {
    throw new Error(`Acquire lock failed (${response.status()}): ${await response.text()}`);
  }
}

export async function putDocument(
  request: ApiRequest,
  accessToken: string,
  documentId: string,
  revision: number,
  data: { body: string; notes?: unknown[] },
): Promise<DocumentApiRecord> {
  const response = await request.put(`${E2E_API_URL}/api/documents/${documentId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'If-Match': String(revision),
    },
    data,
  });
  if (!response.ok()) {
    throw new Error(`PUT document failed (${response.status()}): ${await response.text()}`);
  }
  return response.json() as Promise<DocumentApiRecord>;
}
