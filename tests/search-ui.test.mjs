import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { normalizeQuery, safeResultURL, excerptParts } from '../assets/search-view.mjs';
import { renderDirectory } from '../lib/directory.mjs';
// Stable UI fixture; public directory additions/removals must not change tests.
const html = renderDirectory([{ id: 'reading', label: 'Reading', mark: 'parentheses', pages: [{ id: 'readers', label: 'Readers', href: '/readers/' }] }]);
const source = (await readFile(new URL('../assets/app.js', import.meta.url), 'utf8'))
  .replace(/^import[^\n]+\n/, '')
  .replace("import('../pagefind/pagefind.js')", 'window.loadTestModule()');
const settle = () => new Promise(resolve => setTimeout(resolve, 25));
const result = (title = 'Rare result', url = '/readers/the-cat/#story/p-021') => ({
  data: async () => ({ url, meta: { title, site: 'Readers' }, excerpt: 'A <mark>rare</mark> body passage &amp; a safe &lt;img onerror=evil&gt;.' }),
});
function setup(search, savedState) {
  const dom = new JSDOM(html, { url: 'https://jehlp.net/', runScripts: 'outside-only' });
  const window = dom.window;
  Object.assign(window, { normalizeQuery, safeResultURL, excerptParts });
  window.loadTestModule = async () => ({ createInstance: () => ({ init: async () => {}, destroy: async () => {}, mergeIndex: async () => {}, search }) });
  if (savedState) window.history.replaceState(savedState, '');
  window.eval(source);
  const document = window.document;
  const $ = selector => document.querySelector(selector);
  const submit = value => { $('#page-query').value = value; $('.page-search').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
  return { dom, window, document, $, submit };
}

test('Slash/Escape, empty state and focus restoration preserve directory disclosures', async () => {
  const t = setup(async () => ({ results: [result()] }));
  try {
    t.$('.atlas-category').open = false;
    t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: '/', bubbles: true }));
    assert.equal(t.document.activeElement.id, 'page-query');
    assert.equal(t.$('.search-toggle').getAttribute('aria-label'), 'Close search');
    assert.equal(t.$('.search-label').textContent, 'Close');
    assert.equal(t.$('#search-site').form, t.$('.page-search'));
    assert.equal(t.$('#search-panel').hidden, false);
    t.submit(''); await settle();
    assert.equal(t.$('#directory').hidden, false);
    t.$('#page-query').value = 'ra'; t.$('#page-query').dispatchEvent(new t.window.Event('input', { bubbles: true }));
    assert.equal(t.$('.site-intro').hidden, true, 'typing a query moves the introduction aside at once');
    t.$('#page-query').value = ''; t.$('#page-query').dispatchEvent(new t.window.Event('input', { bubbles: true }));
    assert.equal(t.$('.site-intro').hidden, false, 'an empty query restores it');
    t.submit('rare'); await settle();
    for (const selector of ['.site-intro', '.atlas-rule', '#directory']) assert.equal(t.$(selector).hidden, true, `results take the place of ${selector}`);
    assert.equal(t.$('#search-results a').getAttribute('href'), '/readers/the-cat/#story/p-021');
    assert.equal(t.$('#search-results img'), null);
    assert.ok(t.$('.search-result-site').style.getPropertyValue('--result-mark').includes('/site-theme/v2/marks/readers.png'));
    assert.match(t.$('#search-results').textContent, /<img onerror=evil>/);
    t.$('#page-query').dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    assert.equal(t.document.activeElement, t.$('#search-results a'));
    t.document.activeElement.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(t.$('#search-panel').hidden, true);
    for (const selector of ['.site-intro', '.atlas-rule', '#directory']) assert.equal(t.$(selector).hidden, false, `closing search restores ${selector}`);
    assert.equal(t.$('.atlas-category').open, false);
    assert.equal(t.document.activeElement, t.$('.search-toggle'));
    assert.equal(t.$('.search-toggle').getAttribute('aria-label'), 'Search all sites');
    assert.equal(t.$('.search-label').textContent, 'Search');
  } finally { t.dom.window.close(); }
});
test('loading and no-results states are distinct and filters reach the engine', async () => {
  let finish, options;
  const t = setup(async (_, opts) => { options = opts; return new Promise(resolve => { finish = resolve; }); });
  try {
    t.$('.search-toggle').click(); t.$('#search-site').value = 'Readers'; t.submit('nonexistent'); await settle();
    assert.match(t.$('#page-status').textContent, /Searching/);
    assert.equal(t.$('#search-panel').getAttribute('aria-busy'), 'true');
    assert.equal(options.filters.site, 'Readers');
    finish({ results: [] }); await settle();
    assert.match(t.$('#page-status').textContent, /No results.*in Readers/);
    assert.equal(t.$('#search-panel').getAttribute('aria-busy'), 'false');
  } finally { t.dom.window.close(); }
});
test('network failure provides a working fresh-engine retry', async () => {
  let instances = 0;
  const t = setup(async () => ({ results: [] }));
  try {
    t.window.loadTestModule = async () => ({ createInstance: () => {
      const id = ++instances;
      return { init: async () => {}, destroy: async () => {}, mergeIndex: async () => {}, search: async () => {
        if (id === 1) throw new Error('Network failed');
        return { results: [result()] };
      } };
    } });
    t.$('.search-toggle').click(); t.submit('rare'); await settle();
    assert.match(t.$('#page-status').textContent, /could not load/);
    assert.equal(t.$('#search-retry').hidden, false);
    assert.equal(t.$('#directory').hidden, false);
    assert.equal(t.$('.site-intro').hidden, false);
    t.$('#search-retry').click(); await settle();
    assert.equal(instances, 2);
    assert.equal(t.$('#search-results').children.length, 1);
  } finally { t.dom.window.close(); }
});
test('new query and close invalidate stale async results', async () => {
  let finishOld;
  const t = setup(async query => query === 'old' ? new Promise(resolve => { finishOld = resolve; }) : ({ results: [result('Newest')] }));
  try {
    t.$('.search-toggle').click(); t.submit('old'); await settle();
    t.submit('new'); await settle();
    finishOld({ results: [result('Stale')] }); await settle();
    assert.equal(t.$('#search-results a').textContent, 'Newest');
    t.submit('old'); await settle(); t.$('.search-toggle').click();
    finishOld({ results: [result('Stale')] }); await settle();
    assert.equal(t.$('#search-panel').hidden, true);
    assert.equal(t.$('#search-results').children.length, 0);
    assert.equal(t.document.activeElement, t.$('.search-toggle'));
  } finally { t.dom.window.close(); }
});
test('pagination bounds rendered results and moves keyboard focus to newly loaded results', async () => {
  const t = setup(async () => ({ results: Array.from({ length: 14 }, (_, i) => result(`Result ${i}`)) }));
  try {
    t.$('.search-toggle').click(); t.submit('many'); await settle();
    assert.equal(t.$('#search-results').children.length, 12);
    assert.equal(t.$('#search-more').hidden, false);
    t.$('#search-more').click(); await settle();
    assert.equal(t.$('#search-results').children.length, 14);
    assert.equal(t.document.activeElement.textContent, 'Result 12');
    assert.equal(t.$('#search-more').hidden, true);
  } finally { t.dom.window.close(); }
});

test('a cold Back navigation restores the search without exposing query text in the URL', async () => {
  const first = setup(async () => ({ results: [result()] }));
  let second;
  try {
    first.$('.search-toggle').click(); first.$('#search-site').value = 'Readers'; first.submit('rare'); await settle();
    assert.equal(first.window.location.href, 'https://jehlp.net/');
    second = setup(async () => ({ results: [result()] }), first.window.history.state); await settle();
    assert.equal(second.$('#page-query').value, 'rare');
    assert.equal(second.$('#search-site').value, 'Readers');
    assert.equal(second.$('#search-panel').hidden, false);
    assert.equal(second.$('#search-results').children.length, 1);
    second.$('.search-toggle').click();
    assert.equal(second.window.history.state.jehlpSearch, undefined);
  } finally { first.dom.window.close(); second?.dom.window.close(); }
});


test('a deliberately empty language is no results, while network errors remain retryable', async () => {
  const t = setup(async () => ({ results: [] }));
  try {
    t.window.loadTestModule = async () => ({ createInstance: () => ({
      init: async () => { throw new Error('Pagefind Error: No language indexes found.'); }, destroy: async () => {},
    }) });
    t.$('.search-toggle').click(); t.submit('学校'); await settle();
    assert.match(t.$('#page-status').textContent, /No results/);
    assert.equal(t.$('#search-retry').hidden, true);
  } finally { t.dom.window.close(); }
});

test('Escape consumed by an inner dropdown leaves search open', () => {
  const t = setup(async () => ({ results: [] }));
  try {
    t.$('.search-toggle').click();
    const control = t.$('#search-site');
    control.addEventListener('keydown', event => event.preventDefault(), { once: true });
    control.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(t.$('#search-panel').hidden, false);
    control.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(t.$('#search-panel').hidden, true);
    assert.equal(t.document.activeElement, t.$('.search-toggle'));
  } finally { t.dom.window.close(); }
});

test('closing search resets both the native site and its visible menu', () => {
  const t = setup(async () => ({ results: [] }));
  try {
    t.$('.search-toggle').click();
    const select = t.$('#search-site');
    select.value = 'Readers';
    let visible;
    t.window.JehlpUI = { enhance(element) { visible = element.value; } };
    t.$('.search-toggle').click();
    assert.equal(select.value, '');
    assert.equal(visible, '');
  } finally { t.dom.window.close(); }
});

test('counts include only directory sites, keep keyboard focus and reset the filter', async () => {
  const calls = [];
  const t = setup(async (_, options) => {
    calls.push(options.filters?.site);
    return { results: [result()], totalFilters: { site: { Readers: 7, Notes: 200, Books: 2 } } };
  });
  try {
    const select = t.$('#search-site');
    select.add(new t.window.Option('Books', 'Books'));
    t.$('.search-toggle').click();
    t.submit('rare'); await settle();
    const getButtons = () => [...t.document.querySelectorAll('#site-counts button')];
    assert.deepEqual(getButtons().map(b => b.value), ['', 'Readers', 'Books']);
    assert.equal(getButtons()[0].lastElementChild.textContent, '9');
    getButtons()[2].focus();
    getButtons()[2].click(); await settle();
    assert.equal(select.value, 'Books');
    assert.equal(t.document.activeElement, getButtons()[2]);
    assert.equal(getButtons()[2].getAttribute('aria-pressed'), 'true');
    getButtons()[0].click(); await settle();
    assert.deepEqual(calls, [undefined, 'Books', undefined]);
    assert.equal(select.value, '');
    t.submit(''); await settle();
    assert(t.$('#site-counts').hidden);
  } finally { t.dom.window.close(); }
});

test('directory shortcuts work before the search index loads and respect the scope', async () => {
  const t = setup(async () => ({ results: [] }));
  try {
    t.$('.search-toggle').click();
    t.submit('read');
    assert.equal(t.$('#quick-pages a').getAttribute('href'), '/readers/');
    assert.equal(t.$('#quick-pages a').textContent, 'Readers');
    t.submit('"read"');
    assert.ok(t.$('#quick-pages').hidden);
    t.submit('reading');
    assert.equal(t.$('#quick-pages a').textContent, 'Readers');
    t.$('#search-site').value = 'Readers';
    t.submit('read');
    assert.ok(t.$('#quick-pages').hidden);
    t.submit('');
    assert.equal(t.$('#quick-pages').childElementCount, 0);
    await settle();
  } finally { t.dom.window.close(); }
});
