/** First line of `src` (without trailing newline). */
export function firstMarkdownLine(src: string): string {
  const nl = src.indexOf('\n');
  return nl === -1 ? src : src.slice(0, nl);
}
