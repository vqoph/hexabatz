/** Move one item within a list; returns the same array reference when unchanged. */
export function reorderCodexTags(tags: string[], fromIndex: number, toIndex: number): string[] {
  if (fromIndex === toIndex) return tags;
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= tags.length || toIndex >= tags.length) {
    return tags;
  }
  const next = tags.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
