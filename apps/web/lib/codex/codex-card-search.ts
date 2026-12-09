import { cardMatchesQuery, type CodexSearchDoc } from 'ts-shared';

/** Whether a card matches the Codex panel search query (search runs in the core). */
export function codexCardMatchesQuery(
  card: Pick<CodexSearchDoc, 'title' | 'body' | 'tags' | 'kind'> & { id?: string },
  query: string,
): boolean {
  return cardMatchesQuery(
    {
      id: card.id ?? '',
      title: card.title,
      body: card.body,
      ...(card.tags !== undefined ? { tags: card.tags } : {}),
      ...(card.kind !== undefined ? { kind: card.kind } : {}),
    },
    query,
  );
}
