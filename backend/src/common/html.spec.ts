import { cleanHtml, htmlToText, slugify } from './html.js';

describe('cleanHtml (stored-XSS defence)', () => {
  it('removes script tags and event-handler attributes', () => {
    const out = cleanHtml('<p>Hi</p><script>alert(1)</script><img src="x.png" onerror="alert(1)">');
    expect(out).not.toMatch(/script|onerror/i);
    expect(out).toContain('<p>Hi</p>');
    expect(out).toContain('<img src="x.png" />');
  });

  it('drops javascript: URLs', () => {
    expect(cleanHtml('<a href="javascript:alert(1)">x</a>')).not.toMatch(/javascript:/i);
  });

  it('forces safe link attributes on external links', () => {
    expect(cleanHtml('<a href="https://owasp.org">OWASP</a>')).toBe(
      '<a href="https://owasp.org" rel="noopener noreferrer" target="_blank">OWASP</a>',
    );
  });

  it('keeps code blocks and headings used in lessons', () => {
    const html = '<h2>Example</h2><pre><code class="language-sql">SELECT 1;</code></pre>';
    expect(cleanHtml(html)).toBe(html);
  });
});

describe('htmlToText', () => {
  it('strips tags, decodes entities and collapses whitespace', () => {
    expect(htmlToText('<p>Use&nbsp;<b>prepared</b>\n\n statements &amp; ORMs</p>')).toBe('Use prepared statements & ORMs');
  });
});

describe('slugify', () => {
  it('builds URL-safe slugs', () => {
    expect(slugify('  SQL Injection: A Masterclass! ')).toBe('sql-injection-a-masterclass');
    expect(slugify('Café   Security__101')).toBe('cafe-security-101');
  });
});
