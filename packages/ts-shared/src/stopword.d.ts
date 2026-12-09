declare module 'stopword' {
  export const eng: string[];
  export const fra: string[];
  export function removeStopwords(tokens: string[], stopwords?: string[]): string[];
}
