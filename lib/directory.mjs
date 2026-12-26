import { intro } from './intro.mjs';
import { card, embedTags } from './embed.mjs';

// Use the same surface for ink strokes, construction lines and the accent.
function study(name, drawing, point) {
  return `<svg class="${name}-study" aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="112" height="112">
              <g fill="none" stroke="currentColor" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round">
                ${drawing}
                <path class="study-point" stroke-width="6" d="M${point}h.01"/>
              </g>
            </svg>`;
}

export const marks = {
  whorl: study('whorl', `<g transform="rotate(-16 32 32)">
                  <path class="study-echo" d="M6 30C6-4 57-6 58 30"/>
                  <path d="M8 40C8 28 11 10 32 10S60 31 51 49M14 48C17 33 12 17 32 17S55 40 42 55"/>
                  <path d="M20 54C30 29 16 24 32 24S45 47 33 58M27 57C39 38 26 31 33 31Q40 31 36 46"/>
                </g>`, '7 35'),
  parentheses: '<span class="glyph glyph-a">(</span><span class="glyph glyph-b">)</span><span class="glyph glyph-c">)</span><svg class="parallel-lines" viewBox="0 0 40 34" aria-hidden="true"><path d="M2 10h32l-7-7M38 24H6l7 7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7"/></svg><i></i>',
  asterisk: study('punctuation', `<path class="study-echo" d="M32 8a24 24 0 1 1-.01 0M5 32h54M32 5v54"/>
                <path d="M16 6H7v14m41 38h9V44M7 44v14h9m32-52h9v14" stroke-width="2"/>
                <path d="m32 13 3 14 12-9-10 12 15 2-15 3 10 12-12-10-3 15-3-15-12 10 10-12-15-3 15-2-10-12 12 9Z" fill="currentColor" stroke-width="1"/>`, '32 32'),
  section: '<span class="glyph glyph-a">§</span><span class="glyph glyph-b">§</span><i></i>',
  continuum: study('continuum', `<g transform="rotate(-20 32 32)">
                  <path class="study-echo" d="M4 10h56M4 54h56M11 5v54M53 5v54M3 32h58"/>
                  <path d="M32 32C21 7 4 9 4 32s17 25 28 0S60 9 60 32 43 57 32 32Z"/>
                  <path stroke-width="1.6" d="M32 32C19 19 8 15 8 32s11 13 24 0 24-17 24 0-11 13-24 0Z"/>
                </g>`, '32 32'),
  spiral: study('spiral', `<path class="study-echo" d="M6 11h51v42H6Zm0 0 51 42M25 11v42M25 32h32M46 32v21"/>
                <path d="M34 31c0-4 7-4 7 2 0 9-15 10-15-1 0-17 25-17 25 2 0 26-41 26-41-3C10 14 24 6 39 6q12 0 19 7"/>
                <path stroke-width="1.55" d="M44 19c12 3 16 23 0 34-10 7-29 6-38-10"/>`, '58 13'),
  chevrons: study('punctuation', `<path class="study-echo" d="m7 10 27 22L7 54M20 6l32 26-32 26"/>
                <path d="m7 18 17 14L7 46m4-39 31 25-31 25M26 7l31 25-31 25"/>
                <path d="m31 18 18 14-18 14M13 16l20 16-20 16" stroke-width="1.6"/>`, '11 32'),
  constellation: study('punctuation', `<path class="study-echo" d="M7 13h50M7 32h50M7 51h50M11 6v51m21-51v51M53 6v51"/>
                <path stroke-width="1.7" d="M11 32 32 13l21 38H11l21-19 21-19M11 51V32h21l21 19"/>
                <path stroke-width="7" d="M11 32h.01M11 51h.01M32 13h.01M32 32h.01M53 51h.01"/>`, '53 13'),
  stroke: study('stroke', `<path class="study-echo" d="M6 53Q20 2 32 29T59 24"/>
                <path d="M4 50C12 17 22 5 30 13S41 53 58 22C50 54 37 53 29 32S16 25 4 50Z" fill="currentColor" stroke="none"/>
                <path stroke-width="1.4" d="M11 50Q21 19 25 30M16 49Q21 34 23 34M35 14Q44 43 50 29M41 17l4 9"/>`, '56 14'),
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
    <link rel="stylesheet" href="assets/styles.css?v=20261226-atlas5">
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
