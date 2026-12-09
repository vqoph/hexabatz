import { decode } from 'he';

/**
 * Minimal HTML → Markdown for Google Docs HTML export (V1).
 * Not a full converter — headings, paragraphs, lists, bold/italic/links.
 */
export function htmlToMarkdown(html: string): string {
  let text = html;

  // Drop head / scripts / styles
  text = text.replace(/<head[\s\S]*?<\/head>/gi, '');
  text = text.replace(/<script[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[\s\S]*?<\/style>/gi, '');

  text = text.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, c) => `# ${inner(c)}\n\n`);
  text = text.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, c) => `## ${inner(c)}\n\n`);
  text = text.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, c) => `### ${inner(c)}\n\n`);
  text = text.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, (_, c) => `#### ${inner(c)}\n\n`);
  text = text.replace(/<h5[^>]*>([\s\S]*?)<\/h5>/gi, (_, c) => `##### ${inner(c)}\n\n`);
  text = text.replace(/<h6[^>]*>([\s\S]*?)<\/h6>/gi, (_, c) => `###### ${inner(c)}\n\n`);

  text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, c) => `- ${inner(c)}\n`);
  text = text.replace(/<\/?(ul|ol)[^>]*>/gi, '\n');

  text = text.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _tag, c) => `**${inner(c)}**`);
  text = text.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _tag, c) => `*${inner(c)}*`);

  text = text.replace(
    /<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, c) => `[${inner(c)}](${decodeEntities(href)})`,
  );

  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, c) => `${inner(c)}\n\n`);
  text = text.replace(/<div[^>]*>([\s\S]*?)<\/div>/gi, (_, c) => `${inner(c)}\n`);

  // Strip remaining tags
  text = text.replace(/<[^>]+>/g, '');

  text = decodeEntities(text);
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return text;
}

function inner(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, '').trim());
}

function decodeEntities(s: string): string {
  return decode(s).replace(/\u00A0/g, ' ');
}
