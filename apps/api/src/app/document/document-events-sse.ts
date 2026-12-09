import { map, merge, timer, type Observable } from 'rxjs';
import type { ResourceEvent } from '@/app/common/events/resource.event';

/** Nest only commits SSE headers on the first message; emit an immediate ping. */
export const DOCUMENT_EVENTS_HEARTBEAT_MS = 25_000;

export type DocumentSseMessage =
  { data: Record<string, unknown> } | { type: 'ping'; data: Record<string, never> };

/**
 * Maps document resource events to SSE messages and merges heartbeat pings.
 * Pure RxJS — no Nest types so the controller stays a thin adapter.
 */
export function documentEventsSse$(
  events$: Observable<ResourceEvent>,
  heartbeatMs: number = DOCUMENT_EVENTS_HEARTBEAT_MS,
): Observable<DocumentSseMessage> {
  return merge(
    events$.pipe(map(({ payload }) => ({ data: payload }))),
    timer(0, heartbeatMs).pipe(map(() => ({ type: 'ping' as const, data: {} }))),
  );
}
