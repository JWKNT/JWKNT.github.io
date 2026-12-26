import { intro } from './intro.mjs';
import { card, embedTags } from './embed.mjs';

export const marks = {
  parentheses: '<span class="glyph glyph-a">(</span><span class="glyph glyph-b">)</span><span class="glyph glyph-c">)</span><svg class="parallel-lines" viewBox="0 0 40 34" aria-hidden="true"><path d="M3 9h19l-5-5M35 25H16l5 5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/></svg><i></i>',
  constellation: '<svg class="punctuation-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path class="study-echo" stroke-width="1" d="M8 46 24 14 41 46ZM22 19 39 51 56 19Z"/><path class="study-echo" stroke-width="7" d="M22 19h.1M39 51h.1M56 19h.1"/><path stroke-width="7" d="M8 46h.1M24 14h.1M41 46h.1"/></g></svg><i></i>',
  asterisk: '<svg class="punctuation-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(10 32 32)"><path class="study-echo" stroke-width="3" d="M45 9h10v46H45"/><path stroke-width="3" d="M19 9H9v46h10"/><path stroke-width="3.4" d="M32 19v26M21 25.5l22 13M21 38.5l22-13"/></g></g></svg><i></i>',
  section: '<span class="glyph glyph-a">§</span><span class="glyph glyph-b">§</span><i></i>',
  continuum: '<svg class="continuum-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><path class="continuum-guide" d="M7 54 56 10" fill="none" stroke="currentColor" stroke-width=".7"/><g transform="rotate(-18 32 32)" fill="none" stroke="currentColor"><path class="continuum-echo" d="M32 32C22 13 5 15 5 32S22 51 32 32 59 13 59 32 42 51 32 32Z" stroke-width="2.3" transform="translate(1 5)"/><path d="M32 32C22 13 5 15 5 32S22 51 32 32 59 13 59 32 42 51 32 32Z" stroke-width="3.3"/></g></svg>',
  chevrons: '<svg class="punctuation-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-10 32 32)"><path class="study-echo" stroke-width="3.2" d="m31 10 23 22-23 22"/><path stroke-width="3.2" d="m10 10 23 22-23 22"/><path stroke-width="1.4" d="m10 20 12 12-12 12"/></g></g></svg><i></i>',
  spiral: '<svg class="spiral-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round"><path class="spiral-echo" d="M26 50.5C18.4 51.5 9.5 45.2 8.5 36S15.3 16.5 26 15.5L59 12.5" stroke-width="2.3" transform="translate(1 5)"/><path d="M26 38.6C24.6 39.6 21.4 38.9 20.4 36S21.5 28.4 26 27.4 36.6 30 37.5 36 33.6 49.5 26 50.5 9.5 45.2 8.5 36 15.3 16.5 26 15.5L59 12.5" stroke-width="3.3"/></g></svg><i></i>',
  stroke: '<svg class="stroke-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round"><path class="stroke-echo" d="M7 44C12 20 24 10 31 22S42 50 57 26" stroke-width="2.3" transform="translate(1 5)"/><path d="M5 48C10 23 22 6 31 19S41 50 57 26C42 59 31 32 27 25S14 21 5 48Z" fill="currentColor" stroke="none"/><path d="M12 48Q17 25 23 25" stroke-width="1.2"/></g></svg><i></i>',
  whorl: '<svg class="whorl-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112"><g fill="none" stroke="currentColor" stroke-linecap="round" transform="rotate(-14 32 32)"><path d="M13 57C8 38 9 7 33 6s28 30 20 51" stroke-width="3.3"/><path class="whorl-echo" d="M21.5 58C17.5 42 19 18 33 17.5s17 24.5 11.5 40.5" stroke-width="2.3"/><path d="M27 57C25 46 26 29 33 28.5s9 17.5 6 28.5" stroke-width="3.3"/></g></svg><i></i>',
};

export const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function validateDirectory(categories) {
  const ids = new Set();
  const projects = new Set();
  const hrefs = new Set();
  if (!Array.isArray(categories) || !categories.length) throw new Error('Add at least one category');
  for (const category of categories) {
    if (!category || typeof category.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(category.id) || ids.has(category.id)) throw new Error('Duplicate or invalid category ID');
    if (typeof category.label !== 'string' || !category.label.trim() || typeof category.mark !== 'string' || !Object.hasOwn(marks, category.mark)) throw new Error(`Invalid category: ${category.id}`);
    if (!Array.isArray(category.pages) || !category.pages.length) throw new Error(`Empty category: ${category.id}`);
    ids.add(category.id);
    for (const page of category.pages) {
      const id = page?.id;
      if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(id) || projects.has(id)) throw new Error('Duplicate or invalid page ID');
      if (typeof page.label !== 'string' || !page.label.trim() || typeof page.href !== 'string' || !/^\/(?!\/)[a-zA-Z0-9/_-]+\/$/.test(page.href) || hrefs.has(page.href)) throw new Error(`Invalid destination: ${page.id}`);
      // An optional `open` is the page below `href` that the link opens. `href` stays the root of the site for search.
      if (page.open !== undefined && (typeof page.open !== 'string' || !/^\/(?!\/)[a-zA-Z0-9/_-]+\/$/.test(page.open) || page.open === page.href || !page.open.startsWith(page.href))) throw new Error(`Invalid opening page: ${page.id}`);
      projects.add(id); hrefs.add(page.href);
    }
  }
}

export function renderCategory(category) {
  return `        <section class="atlas-category" data-category="${escapeHtml(category.id)}" aria-labelledby="category-${escapeHtml(category.id)}">
          <h2 id="category-${escapeHtml(category.id)}" class="category-heading">
            <span class="type-study study-${category.mark}" aria-hidden="true">${marks[category.mark]}</span>
            <span class="category-label">${escapeHtml(category.label)}</span>
          </h2>
          <ul class="page-links">
${category.pages.map(page => `            <li data-project="${escapeHtml(page.id)}"><a href="${escapeHtml(page.open ?? page.href)}">${escapeHtml(page.label)}<span class="link-point ui-link-arrow" aria-hidden="true"></span></a></li>`).join('\n')}
          </ul>
        </section>`;
}

// One sentence for search results and link previews: the categories after Me, in order.
export function summary(categories) {
  const labels = categories.filter(category => category.id !== 'me').map(category => category.label.toLowerCase());
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0] || 'pages';
  return `${list[0].toUpperCase()}${list.slice(1)} at jehlp.net.`;
}

export function renderDirectory(categories) {
  validateDirectory(categories);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${escapeHtml(summary(categories))}">
    <meta name="theme-color" content="#fbfaf7">
    <link rel="canonical" href="https://jehlp.net/">
${embedTags({ title: 'jehlp.net', description: summary(categories), url: 'https://jehlp.net/', image: card('home'), alt: 'The jehlp.net seal' })}
    <title>jehlp.net</title>
    <link rel="icon" href="https://jehlp.net/site-theme/v2/favicons/home.png?v=20261107-seal" type="image/png">
    <script src="https://jehlp.net/site-theme/v2/theme.js?v=20261009-reading-folio"></script>
    <link rel="stylesheet" href="https://jehlp.net/site-theme/v2/base.css?v=20261108-justify">
    <link rel="stylesheet" href="https://jehlp.net/site-theme/v2/components.css?v=20261108-margin">
    <script src="https://jehlp.net/site-theme/v2/components.js" defer></script>
    <link rel="stylesheet" href="assets/styles.css?v=20261226-atlas4">
    <script src="assets/app.js?v=20261226-filter4" type="module"></script>
  </head>
  <body>
    <a class="skip-link" href="#directory">Skip to pages</a>
    <main class="atlas">
      <div class="index-tools">
        <form class="page-search" role="search" hidden>
          <label class="sr-only" for="page-query">Search all sites</label>
          <input id="page-query" type="search" autocomplete="off" placeholder="Search all sites" aria-controls="quick-pages search-results" aria-describedby="search-hint" enterkeyhint="search">
          <div class="search-options">
            <label class="sr-only" for="search-site">Search in</label>
            <select id="search-site" data-ui-select><option value="">All sites</option>${categories.flatMap(category => category.pages).map(page => `<option value="${escapeHtml(page.label)}">${escapeHtml(page.label)}</option>`).join('')}</select>
          </div>
        </form>
        <span class="site-utility-pair"><button class="search-toggle site-search" type="button" aria-label="Search all sites" aria-expanded="false" aria-controls="page-query search-panel" title="Search all sites (/)" hidden><span class="search-label" aria-hidden="true">Search</span></button><button class="theme-toggle" type="button" data-theme-toggle aria-label="Use dark theme" aria-pressed="false">◐</button></span>
      </div>
      <section id="search-panel" class="search-panel" aria-label="Site search results" aria-busy="false" hidden>
        <p id="search-hint" class="search-hint">Put a phrase in quotes for an exact match.</p>
        <nav id="quick-pages" aria-label="Matching destinations" hidden></nav>
        <p id="page-status" class="search-status" role="status" aria-live="polite" aria-atomic="true"></p>
        <aside id="site-counts" aria-labelledby="counts-title" hidden>
          <h2 id="counts-title">Matches by site</h2>
          <div></div>
        </aside>
        <ol id="search-results" class="search-results"></ol>
        <button id="search-more" type="button" hidden>Show more results</button>
        <button id="search-retry" type="button" hidden>Try again</button>
      </section>
      ${intro}
      <hr class="atlas-rule">
      <nav class="directory" id="directory" aria-label="Pages" tabindex="-1">
${categories.map(renderCategory).join('\n')}
      </nav>
    </main>
  </body>
</html>
`;
}
