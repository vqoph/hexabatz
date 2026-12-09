declare module 'stopword' {
  export const eng: string[];
  export const fra: string[];
  export function removeStopwords(tokens: string[], stopwords?: string[]): string[];
}

declare module 'snowball-stemmers' {
  export function newStemmer(language: string): { stem: (word: string) => string };
}

declare module 'node-rake/app.js' {
  export function generate(content: string, opts?: { stopwords?: string[] }): string[];
}
