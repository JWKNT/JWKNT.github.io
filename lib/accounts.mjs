import { escapeHtml } from './directory.mjs';
import { card, embedTags } from './embed.mjs';

// Profiles on other sites, in authored order. rel="me" marks each link as the
// same person, so services that verify identity links can read them.
export function validateAccounts(accounts) {
  if (!Array.isArray(accounts) || !accounts.length) throw new Error('Add at least one account');
  const hrefs = new Set();
  for (const account of accounts) {
    if (typeof account?.site !== 'string' || !account.site.trim()) throw new Error('Each account needs a site name');
    let url;
    try { url = new URL(account.href); } catch { throw new Error(`Invalid account link: ${account.site}`); }
    if (url.protocol !== 'https:' || url.username || url.password || hrefs.has(url.href)) throw new Error(`Duplicate or non-HTTPS account link: ${account.site}`);
    if (account.handle !== undefined && (typeof account.handle !== 'string' || !account.handle.trim())) throw new Error(`Invalid handle: ${account.site}`);
    hrefs.add(url.href);
  }
}

// Small subject drawings instead of third-party badges or external images.
const drawings = new Map([
  ['myanimelist.net', 'M3 6h18v14H3zM8 2l4 4 4-4M6 9h10v8H6zM18.5 10h.1m-.1 3h.1'],
  ['vndb.org', 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 9h2m-2 4h2'],
  ['anilist.co', 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12'],
  ['logic-masters.de', 'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18M4 4l4 4m8 8 4 4M4 20l4-4m8-8 4-4'],
  ['osu.ppy.sh', 'M9 17V6l11-3v12M9 10l11-3M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0M20 15a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0'],
  ['www.youtube.com', 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3ZM10 8.5v7l6-3.5z'],
  ['github.com', 'M6 8v8m0 0c0-5 12-2 12-8M3.5 5.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m12 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3.5 18.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'],
  ['www.lesswrong.com', 'M9 16c0-3-4-4-4-8a7 6 0 0 1 14 0c0 4-4 5-4 8ZM9 19h6m-4 3h2M9 9l3 3 3-3m-3 3v4'],
  ['substack.com', 'M3 21l4-12 12-6 2 2-6 12zM3 21l6-6m0-2a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 5l4 4'],
  ['www.reddit.com', 'M5 15H2V4h15v11h-7l-5 4ZM6 8h7m-7 3h4M20 9h2v10h-3v3l-4-3h-4']
]);

function accountMark(href) {
  const path = drawings.get(new URL(href).hostname);
  return path ? `<svg class="account-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>` : '';
}

export function renderAccountsPage(accounts) {
  validateAccounts(accounts);
  const rows = accounts.map(account => `        <li><a class="account-site" href="${escapeHtml(account.href)}" rel="me">${accountMark(account.href)}<span class="account-name">${escapeHtml(account.site)}<small>${escapeHtml(new URL(account.href).hostname.replace(/^www\./, ""))}</small></span>${account.handle ? `<span class="account-handle">${escapeHtml(account.handle)}</span>` : ''}<span class="ui-link-arrow" aria-hidden="true"></span></a></li>`).join('\n');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="jehlp on ${escapeHtml(accounts.map(account => account.site).join(', '))}.">
    <meta name="theme-color" content="#fbfaf7">
    <link rel="canonical" href="https://jehlp.net/accounts/">
${embedTags({ title: 'Accounts', description: `jehlp on ${accounts.map(account => account.site).join(', ')}.`, url: 'https://jehlp.net/accounts/', image: card('home'), alt: 'The jehlp.net seal', type: 'profile' })}
    <title>Accounts · jehlp.net</title>
    <link rel="icon" href="https://jehlp.net/site-theme/v2/favicons/home.png?v=20261107-seal" type="image/png">
    <script src="https://jehlp.net/site-theme/v2/theme.js?v=20261009-reading-folio"></script>
    <link rel="stylesheet" href="https://jehlp.net/site-theme/v2/base.css?v=20261108-justify">
    <link rel="stylesheet" href="../assets/accounts.css?v=20261226-domains">
  </head>
  <body data-site-tone="blue">
    <a class="skip-link" href="#accounts">Skip to accounts</a>
    <header class="site-header site-header--identity">
      <div class="site-brand"><img class="site-mark" src="https://jehlp.net/site-theme/v2/marks/home.png" width="32" height="32" alt=""><h1 class="site-title">Accounts</h1></div>
      <nav aria-label="Site links"><span class="site-utility-pair"><a class="site-home" href="https://jehlp.net/" aria-label="Home — jehlp.net" title="Home — jehlp.net"><span aria-hidden="true">✳</span></a><button class="theme-toggle" type="button" data-theme-toggle aria-label="Use dark theme" aria-pressed="false">◐</button></span></nav>
    </header>
    <main id="accounts" class="accounts-shell" tabindex="-1">
      <ul class="accounts">
${rows}
      </ul>
    </main>
  </body>
</html>
`;
}
