import { htmlToMarkdown } from './html-to-markdown';

describe('htmlToMarkdown', () => {
  it('decodes common HTML entities in paragraphs', () => {
    const html = '<p>Tom &amp; Jerry &lt;3 &quot;friends&quot;</p>';
    expect(htmlToMarkdown(html)).toBe('Tom & Jerry <3 "friends"');
  });

  it('decodes decimal numeric entities', () => {
    const html = '<p>It&#8217;s a test &#8211; really</p>';
    expect(htmlToMarkdown(html)).toBe('It\u2019s a test – really');
  });

  it('decodes hexadecimal numeric entities', () => {
    const html = '<p>Caf&#xE9; &#x2014; bonjour</p>';
    expect(htmlToMarkdown(html)).toBe('Café — bonjour');
  });

  it('decodes named entities used by Google Docs', () => {
    const html = '<p>&eacute;t&eacute; &mdash; &hellip;</p>';
    expect(htmlToMarkdown(html)).toBe('été — …');
  });

  it('decodes entities inside bold and italic', () => {
    const html = '<p><strong>Caf&eacute;</strong> and <em>na&iuml;ve</em></p>';
    expect(htmlToMarkdown(html)).toBe('**Café** and *naïve*');
  });

  it('decodes entities in link text and href', () => {
    const html = '<p><a href="https://example.com?q=1&amp;ref=2">Read &amp; learn</a></p>';
    expect(htmlToMarkdown(html)).toBe('[Read & learn](https://example.com?q=1&ref=2)');
  });

  it('decodes non-breaking spaces', () => {
    const html = '<p>Hello&nbsp;world</p>';
    expect(htmlToMarkdown(html)).toBe('Hello world');
  });
});
