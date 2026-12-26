import { normalizeQuery, safeResultURL, excerptParts } from './search-view.mjs';

const toggle = document.querySelector('.search-toggle');
const form = document.querySelector('.page-search');
const input = document.querySelector('#page-query');
const status = document.querySelector('#page-status');
const directory = document.querySelector('#directory');
// A query's results take the place of the introduction, its rule and the directory.
const page = [document.querySelector('.site-intro'), document.querySelector('.atlas-rule'), directory].filter(Boolean);
const panel = document.querySelector('#search-panel');
const list = document.querySelector('#search-results');
const quick = document.querySelector('#quick-pages');
const siteSelect = document.querySelector('#search-site');
const counts = document.querySelector('#site-counts');
const more = document.querySelector('#search-more');
const retry = document.querySelector('#search-retry');
const hint = document.querySelector('#search-hint');
const PAGE_SIZE = 12;
let enginePromises = new Map(), sequence = 0, timer, matches = [], shown = 0, busy = false;

function loadEngine(query) {
  const language = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query) ? 'ja' : 'en';
  if (!enginePromises.has(language)) {
    const promise = import('../pagefind/pagefind.js').then(async module => {
      const engine = module.createInstance({ basePath: language === 'ja' ? '/pagefind-ja/' : '/pagefind/', baseUrl: '/', excerptLength: 38, metaCacheTag: String(Date.now()), ranking: { metaWeights: { title: 5, site: 2 } } });
      try { await engine.init(); }
      catch (error) {
        // A valid fresh corpus may contain no text in this language after roots
        // are retired. Only this exact pinned-engine condition means no results;
        // network, metadata and shard failures must still offer Retry.
        if (error?.message !== 'Pagefind Error: No language indexes found.') throw error;
        await engine.destroy();
        return { search: async () => ({ results: [] }) };
      }
      // Totals are optional. A missing filter file must not block ordinary search.
      if (engine.filters) await engine.filters().catch(() => {});
      return engine;
    }).catch(error => { enginePromises.delete(language); throw error; });
    enginePromises.set(language, promise);
  }
  return enginePromises.get(language);
}
function rememberSearch(open = true) {
  // This history entry survives a cold Back navigation without putting queries
  // in a URL, local storage, a server request, or an extra browser-history entry.
  try {
    const state = history.state && typeof history.state === 'object' ? { ...history.state } : {};
    if (open) state.jehlpSearch = { open, query: input.value, site: siteSelect.value };
    else delete state.jehlpSearch;
    history.replaceState(state, '');
  } catch { /* Search remains usable if history state is unavailable. */ }
}
function showPage(visible) {
  for (const node of page) node.hidden = !visible;
}
function setBusy(value) {
  busy = value;
  panel.setAttribute('aria-busy', String(value));
  more.disabled = value;
}
function idle() {
  sequence++;
  clearTimeout(timer);
  matches = []; shown = 0;
  list.replaceChildren(); more.hidden = true; retry.hidden = true;
  counts.hidden = true;
  quick.hidden = true; quick.replaceChildren(); delete quick.dataset.term;
  status.textContent = ''; setBusy(false);
  showPage(true);
  hint.hidden = false;
  if (!form.hidden) rememberSearch();
}
function labelSearch(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close search' : 'Search all sites');
  toggle.title = open ? 'Close search (Esc)' : 'Search all sites (/)';
  toggle.querySelector('.search-label').textContent = open ? 'Close' : 'Search';
}
function openSearch() {
  form.hidden = false; panel.hidden = false;
  labelSearch(true);
  input.focus();
  rememberSearch();
}
function closeSearch() {
  input.value = ''; siteSelect.value = '';
  window.JehlpUI?.enhance(siteSelect);
  idle();
  form.hidden = true; panel.hidden = true;
  labelSearch(false); toggle.focus();
  rememberSearch(false);
}
function excerpt(html) {
  const p = document.createElement('p'); p.className = 'search-excerpt';
  let target = p;
  for (const part of excerptParts(html)) {
    if (part.marker) {
      if (part.text.toLowerCase() === '<mark>') { target = document.createElement('mark'); p.append(target); }
      else target = p;
    } else {
      // Decode character references without parsing result-provided elements.
      const area = document.createElement('textarea');
      area.innerHTML = part.text.replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      target.append(document.createTextNode(area.value));
    }
  }
  return p;
}
// Derive decorative sources from the authored directory, never a result URL
// or snippet. Some sites keep their marks beside their own assets.
const resultMarks = new Map();
for (const entry of directory.querySelectorAll('li[data-project]')) {
  const id = entry.dataset.project;
  if (id === 'ndb-idle') continue;
  const shared = id === 'accounts' ? 'home' : id === 'skills' ? 'site-theme' : id;
  const src = ['erdos1016', 'cookie-clicker', 'gazetteer'].includes(id)
    ? `/${id}/assets/mark.png` : `/site-theme/v2/marks/${shared}.png`;
  resultMarks.set(entry.textContent.trim(), src);
}
// A directory link stays available while full-text search loads.
const key = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const destinations = [...directory.querySelectorAll('[data-project] a')].map(a => ({
  name: a.textContent.trim(), href: a.getAttribute('href'), key: key(a.textContent),
  group: key(a.closest('section').querySelector('.category-label').textContent),
}));
function quickPages(query) {
  // Do not replace a focused shortcut when the debounced search begins.
  if (quick.dataset.term === query && quick.dataset.scope === siteSelect.value) return;
  quick.dataset.term = query;
  quick.dataset.scope = siteSelect.value;
  const term = key(query);
  const words = term.split(' ');
  const pages = siteSelect.value || term.length < 2 || query.includes('"') ? [] :
    destinations.filter(dest => dest.group === term ||
      words.every(word => dest.key.split(' ').some(part => part.startsWith(word))));
  quick.hidden = !pages.length;
  quick.replaceChildren(...pages.map(({ name, href }) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = name;
    const mark = resultMarks.get(name);
    if (mark) {
      a.className = 'with-mark';
      a.style.setProperty('--result-mark', `url("${mark}")`);
    }
    return a;
  }));
}
function resultRow(result) {
  const path = safeResultURL(result.url, location.origin);
  if (!path) return null;
  const li = document.createElement('li');
  const a = document.createElement('a'); a.href = path; a.className = 'search-result-link';
  a.textContent = result.meta.title || path;
  const meta = document.createElement('p'); meta.className = 'search-result-site'; meta.textContent = result.meta.site || '';
  const mark = resultMarks.get(meta.textContent);
  if (mark) {
    meta.classList.add('with-mark');
    meta.style.setProperty('--result-mark', `url("${mark}")`);
  }
  li.append(meta, a, excerpt(result.excerpt));
  return li;
}
async function showNext(token = sequence) {
  const start = shown;
  setBusy(true); retry.hidden = true;
  try {
    const data = await Promise.all(matches.slice(start, start + PAGE_SIZE).map(match => match.data()));
    if (token !== sequence) return;
    for (const result of data) { const row = resultRow(result); if (row) list.append(row); }
    shown += data.length;
    status.textContent = `${matches.length.toLocaleString()} ${matches.length === 1 ? 'result' : 'results'}${siteSelect.value ? ' in ' + siteSelect.value : ''}. Showing ${shown.toLocaleString()}.`;
    more.hidden = shown >= matches.length;
  } catch (error) {
    if (token !== sequence) return;
    status.textContent = 'Some results could not load. Check your connection and try again.';
    retry.hidden = false;
  } finally { if (token === sequence) setBusy(false); }
}
// Pagefind's totalFilters counts include matches outside the active site.
// Use the same authored choices and native control as the compact menu.
function showCounts(result) {
  const totals = result.totalFilters?.site;
  const sites = [...siteSelect.options].slice(1)
    .map(option => [option.value, totals?.[option.value]])
    .filter(([, count]) => Number.isSafeInteger(count) && count > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!sites.length || (sites.length === 1 && !siteSelect.value)) {
    if (counts.contains(document.activeElement)) input.focus();
    counts.hidden = true;
    return;
  }
  const total = sites.reduce((sum, [, count]) => sum + count, 0);
  const focused = counts.contains(document.activeElement);
  const rows = [['', total], ...sites].map(([site, count]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = site;
    button.setAttribute('aria-pressed', String(site === siteSelect.value));
    const label = document.createElement('span');
    label.textContent = site || 'All sites';
    const number = document.createElement('span');
    number.textContent = count.toLocaleString();
    button.append(label, number);
    if (site) button.style.setProperty('--share', (100 * count / sites[0][1]) + '%');
    return button;
  });
  counts.querySelector('div').replaceChildren(...rows);
  counts.hidden = false;
  if (focused) counts.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
}
counts.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.value === siteSelect.value) return;
  siteSelect.value = button.value;
  window.JehlpUI?.enhance(siteSelect);
  siteSelect.dispatchEvent(new Event('change', { bubbles: true }));
});
function searching() {
  const scope = siteSelect.value;
  status.textContent = scope ? `Searching ${scope}…` : 'Searching all sites…';
}
async function runSearch() {
  clearTimeout(timer);
  const query = normalizeQuery(input.value);
  if (!query) { idle(); return; }
  rememberSearch();
  const token = ++sequence;
  matches = []; shown = 0;
  quickPages(query);
  list.replaceChildren(); more.hidden = true; retry.hidden = true; hint.hidden = true;
  showPage(false); setBusy(true); searching();
  try {
    const engine = await loadEngine(query);
    if (token !== sequence) return;
    const result = await engine.search(query, siteSelect.value ? { filters: { site: siteSelect.value } } : {});
    if (token !== sequence) return;
    matches = result.results;
    showCounts(result);
    if (!matches.length) {
      const phrase = query.startsWith('"') && query.endsWith('"') ? query : `“${query}”`;
      status.textContent = !quick.hidden ? `No matching passages for ${phrase}.` : `No results for ${phrase}${siteSelect.value ? ' in ' + siteSelect.value : ''}. Try fewer words or another site.`;
      setBusy(false); return;
    }
    await showNext(token);
  } catch (error) {
    if (token !== sequence) return;
    status.textContent = 'Search could not load. Check your connection and try again.';
    counts.hidden = true;
    retry.hidden = false; showPage(true); setBusy(false);
  }
}

// Native links remain usable if scripts or the search index fail.
toggle.hidden = false;
toggle.addEventListener('click', () => form.hidden ? openSearch() : closeSearch());
input.addEventListener('input', () => {
  sequence++; clearTimeout(timer); more.hidden = true; retry.hidden = true;
  if (!normalizeQuery(input.value)) { idle(); return; }
  // Do not leave stale results clickable while a newer query is being typed.
  counts.hidden = true;
  quickPages(normalizeQuery(input.value));
  list.replaceChildren(); showPage(false); searching();
  timer = setTimeout(runSearch, 180);
});
siteSelect.addEventListener('change', runSearch);
form.addEventListener('submit', event => { event.preventDefault(); runSearch(); });
more.addEventListener('click', async () => {
  if (busy) return;
  const previous = shown, token = sequence;
  await showNext(token);
  if (token === sequence) list.children[previous]?.querySelector('a')?.focus();
});
retry.addEventListener('click', () => {
  // Pagefind caches rejected fragment promises. A retry needs a fresh instance
  // and metadata, including when a deployment replaced old content-hash files.
  for (const promise of enginePromises.values()) promise.then(engine => engine.destroy()).catch(() => {});
  enginePromises.clear();
  runSearch();
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing) return;
  const editing = event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
  if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault(); openSearch();
  } else if (event.key === 'Escape' && !form.hidden) {
    event.preventDefault(); closeSearch();
  } else if (event.key === 'ArrowDown' && event.target === input && list.firstElementChild) {
    event.preventDefault(); list.querySelector('a')?.focus();
  }
});

const previousSearch = history.state?.jehlpSearch;
if (previousSearch?.open) {
  input.value = typeof previousSearch.query === 'string' ? previousSearch.query : '';
  siteSelect.value = typeof previousSearch.site === 'string' ? previousSearch.site : '';
  if (siteSelect.selectedIndex < 0) siteSelect.value = '';
  window.JehlpUI?.enhance(siteSelect);
  openSearch();
  if (normalizeQuery(input.value)) runSearch();
}
