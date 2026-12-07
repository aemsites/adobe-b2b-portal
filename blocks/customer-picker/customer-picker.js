/**
 * Account catalog for the staff dashboard (`/adobe/dashboard`).
 *
 * Lists every account page under `/accounts/` from the `/accounts/query-index.json`
 * query index (see helix-query.yaml), enriched with who can open each account
 * (email domains and/or emails) from the worker's `/auth/accounts`. Searchable,
 * paginated table with direct account links and a sharing/details dialog to edit
 * an account and manage who has access to it (`/auth/access`, `/auth/share`).
 *
 * Authored content model: a link to the index JSON. Any other `.json` link (e.g.
 * the legacy `/data/company-list.json`) falls back to `/accounts/query-index.json`.
 *
 * Opened accounts are remembered in localStorage `cp-recent-accounts`
 * ({ company, folder, ts }, newest first), which the recent-accounts block reads.
 */
import { buildShareForm, folderToDeepLink } from './share-form.js';
import { accountPath, buildAccounts, filterAccounts, paginate, readState } from './account-catalog.js';

const INDEX_PATH = '/accounts/query-index.json';
const ACCOUNTS_ACCESS_PATH = '/auth/accounts';
const DA_EDIT = 'https://da.live/edit#/aemsites/adobe-b2b-portal';
const RECENT_KEY = 'cp-recent-accounts';
const RECENT_MAX = 8;
const RECENT_SHOWN = 4;

const fmtCount = (n) => Number(n || 0).toLocaleString('en-US');
const fmtAccounts = (n) => `${fmtCount(n)} ${Number(n) === 1 ? 'account' : 'accounts'}`;

function readRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function pushRecent(account) {
  if (!account?.Folder) return;
  try {
    const entry = { company: account.Company, folder: account.Folder, ts: Date.now() };
    const next = [entry, ...readRecent().filter((e) => e.folder !== entry.folder)]
      .slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Recents are a convenience; ignore unavailable or full storage.
  }
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, className, action) {
  const element = node('button', className, text);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function pageLink(text, href, className) {
  const element = node('a', className, text);
  element.href = href;
  element.target = '_blank';
  element.rel = 'noopener';
  return element;
}

function updatedDate(seconds) {
  if (!seconds) return node('span', '', 'Not recorded');
  const date = new Date(seconds * 1000);
  const time = node('time', '', new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date));
  time.dateTime = date.toISOString().slice(0, 10);
  return time;
}

function initials(name) {
  const words = name.split(/\s+/).filter((word) => /[a-z]/i.test(word));
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || name).slice(0, 2);
  return letters.toUpperCase();
}

function buildSearch() {
  const wrapper = node('label', 'cp-field cp-company-field');
  const input = node('input', 'cp-search-input');
  input.type = 'search';
  input.placeholder = 'Search account name, domain or email';
  wrapper.append(node('span', '', 'Account, domain or email'), input);
  return { wrapper, input };
}

function buildDialog(id) {
  const dialog = node('dialog', 'customer-picker cp-report-dialog');
  dialog.setAttribute('aria-labelledby', `${id}-details-title`);
  const close = node('button', 'cp-dialog-close', '\u00d7');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close details');
  const content = node('div', 'cp-dialog-content');
  dialog.append(close, content);
  document.body.append(dialog);
  return { dialog, close, content };
}

function renderDialog(content, account, { id, share, onChange }) {
  const heading = node('h2', 'cp-dialog-title', account.Company);
  heading.id = `${id}-details-title`;
  const body = node('div', 'cp-details-body');
  const selection = node('div', 'cp-selected-report');
  body.append(selection);

  const metadata = node('div', 'cp-report-meta');
  metadata.append(pageLink(account.Folder, account.Folder));
  const date = node('span', 'cp-report-date', 'Updated ');
  date.append(updatedDate(account.Modified));
  metadata.append(date);
  selection.append(metadata);
  if (account.Description) selection.append(node('p', 'cp-format-help', account.Description));

  const actions = node('div', 'cp-dialog-actions');
  actions.append(
    pageLink('Open account', account.Folder, 'cp-dialog-cta'),
    pageLink('Edit in DA', `${DA_EDIT}${accountPath(account.Folder)}index`, 'cp-dialog-cta cp-dialog-cta-secondary'),
  );
  const sharing = node('section', 'cp-share');
  sharing.append(node('h3', '', 'People with access'));
  if (account.Access) {
    sharing.append(buildShareForm(folderToDeepLink(account.Folder), { onChange }));
  } else {
    sharing.append(node('p', 'cp-format-help', 'You do not have access to this account. Ask a colleague who has access, or a portal admin, to add you.'));
  }
  content.replaceChildren(heading, body, actions, sharing);
  if (share) sharing.querySelector('input')?.focus();
}

function renderTable(rows, openDialog, recordOpen) {
  const table = node('table', 'cp-table');
  const caption = node('caption', 'cp-visually-hidden', 'Accounts');
  const head = node('thead');
  const headerRow = node('tr');
  ['Account', 'People with access', 'Updated', 'Actions'].forEach((title) => {
    const th = node('th', '', title);
    th.scope = 'col';
    headerRow.append(th);
  });
  head.append(headerRow);
  const body = node('tbody');
  rows.forEach((account) => {
    const row = node('tr');
    row.dataset.reportPath = account.Folder;
    const companyCell = node('td');
    const wrap = node('div', 'cp-company-wrap');
    const avatar = node('span', 'cp-company-avatar', initials(account.Company));
    avatar.setAttribute('aria-hidden', 'true');
    const name = pageLink(account.Company, account.Folder, 'cp-company');
    name.addEventListener('click', () => recordOpen(account));
    name.dataset.reportAction = 'company';
    wrap.append(avatar, name);
    companyCell.append(wrap);
    let who = account.Domains.join(', ') || 'Portal default';
    if (!account.Access) who = 'No access';
    const domains = node('td', 'cp-website', who);
    domains.dataset.label = 'People with access';
    const date = node('td', 'cp-published');
    date.dataset.label = 'Updated';
    date.append(updatedDate(account.Modified));
    const actions = node('td', 'cp-row-actions');
    const open = pageLink('Open', account.Folder, 'cp-open');
    open.dataset.reportAction = 'open';
    open.addEventListener('click', () => recordOpen(account));
    actions.append(open);
    if (account.Access) {
      const share = button('Share', 'cp-share-action', () => openDialog(share, account, true));
      share.dataset.reportAction = 'share';
      actions.append(share);
    }
    row.append(companyCell, domains, date, actions);
    row.addEventListener('click', (event) => {
      if (event.button !== 0 || event.target.closest('a, button')) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && row.contains(selection.anchorNode)) return;
      name.click();
    });
    body.append(row);
  });
  table.append(caption, head, body);
  return table;
}

function renderPagination(page, onChange) {
  const nav = node('nav', 'cp-pagination');
  nav.setAttribute('aria-label', 'Account pages');
  const pageButton = (text, number, label) => {
    const control = button(text, '', () => onChange(number, label));
    control.setAttribute('aria-label', label);
    return control;
  };
  const prev = pageButton('Previous', page.page - 1, 'Previous page');
  prev.disabled = page.page === 1;
  nav.append(prev);
  const numbers = [...new Set([1, page.page - 1, page.page, page.page + 1, page.pageCount])]
    .filter((value) => value >= 1 && value <= page.pageCount).sort((a, b) => a - b);
  numbers.forEach((number, i) => {
    if (i && number - numbers[i - 1] > 1) nav.append(node('span', '', '\u2026'));
    const control = pageButton(String(number), number, `Page ${number}`);
    if (number === page.page) control.setAttribute('aria-current', 'page');
    nav.append(control);
  });
  const next = pageButton('Next', page.page + 1, 'Next page');
  next.disabled = page.page === page.pageCount;
  nav.append(next);
  return nav;
}

function buildRecentBand(accounts, recordOpen) {
  const byFolder = new Map(accounts.map((a) => [a.Folder, a]));
  const resolved = readRecent().map((e) => byFolder.get(accountPath(e.folder))).filter(Boolean)
    .slice(0, RECENT_SHOWN);
  if (!resolved.length) return null;
  const band = node('div', 'cp-recent');
  band.append(node('h2', 'cp-recent-heading', 'Recently viewed'));
  const cards = node('div', 'cp-recent-cards');
  resolved.forEach((account) => {
    const card = pageLink('', account.Folder, 'cp-card');
    card.addEventListener('click', () => recordOpen(account));
    card.dataset.folder = account.Folder;
    card.append(node('span', 'cp-card-name', account.Company), node('span', 'cp-card-arrow', '→'));
    cards.append(card);
  });
  band.append(cards);
  return band;
}

/** Fetch every row of a (paginated) sheet or query index. */
export async function loadSheet(sourceUrl) {
  try {
    const rows = [];
    let total = 0;
    do {
      const url = new URL(sourceUrl);
      url.searchParams.set('offset', rows.length);
      url.searchParams.set('limit', 1000);
      const response = await fetch(url.href);
      if (!response.ok) return { state: response.status === 404 ? 'missing' : 'error', status: response.status };
      const body = await response.json();
      if (!Array.isArray(body.data)) throw new Error('Invalid sheet rows.');
      total = Number(body.total ?? body.data.length);
      rows.push(...body.data);
      if (!body.data.length) break;
    } while (rows.length < total);
    return { state: 'ready', rows };
  } catch (error) {
    return { state: 'error', message: error.message };
  }
}

/** Who can open which account, from the worker (the sheet itself is admin-only). */
async function loadAccess(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return {};
    return await response.json();
  } catch {
    return {};
  }
}

let pickerCount = 0;

export default async function init(el) {
  const authored = el.querySelector('a[href$=".json"]');
  const indexUrl = authored && /query-index\.json$/.test(new URL(authored.href).pathname)
    ? new URL(authored.href, window.location.origin).href
    : new URL(INDEX_PATH, window.location.origin).href;
  const accessUrl = new URL(ACCOUNTS_ACCESS_PATH, window.location.origin).href;
  pickerCount += 1;
  const id = `cp-${pickerCount}`;

  let state = readState(window.location.search);
  let accounts = [];
  let source = { state: 'loading' };
  let debounce;
  let opener;
  let openedAccount;
  let accessChanged = false;

  const filters = node('div', 'cp-filters');
  const { wrapper: searchWrapper, input: search } = buildSearch();
  filters.append(searchWrapper);
  const recents = node('div', 'cp-recents-slot');
  const summary = node('div', 'cp-results-summary');
  const count = node('p', 'cp-result-count');
  count.setAttribute('role', 'status');
  const sizeLabel = node('label', 'cp-page-size', 'Rows per page');
  const size = node('select');
  [25, 50, 100].forEach((value) => size.append(new Option(String(value), String(value))));
  sizeLabel.append(size);
  summary.append(count, sizeLabel);
  const results = node('div', 'cp-results');
  const pagination = node('div', 'cp-pagination-slot');
  el.replaceChildren(filters, recents, summary, results, pagination);
  const { dialog, close, content } = buildDialog(id);

  function refreshRecents() {
    // eslint-disable-next-line no-use-before-define
    const band = buildRecentBand(accounts, recordOpen);
    recents.replaceChildren(...(band ? [band] : []));
  }

  function recordOpen(account) {
    pushRecent(account);
    // Keep the activated link attached until its native navigation has run.
    requestAnimationFrame(refreshRecents);
  }

  function showDialog(control, account, share = false) {
    opener = control;
    openedAccount = account;
    renderDialog(content, account, {
      id,
      share,
      onChange: (entries) => {
        if (entries.join() === account.Domains.join()) return;

        account.Domains = entries;
        accessChanged = true;
      },
    });
    pushRecent(account);
    dialog.showModal();
    if (!share) close.focus();
  }

  function closeDialog() {
    if (!dialog.open) return;
    dialog.close();
    if (accessChanged) {
      accessChanged = false;
      // eslint-disable-next-line no-use-before-define
      render();
    } else refreshRecents();
    const row = [...results.querySelectorAll('tbody tr')]
      .find((entry) => entry.dataset.reportPath === openedAccount?.Folder);
    const target = [opener, row?.querySelector('.cp-company'), search]
      .find((control) => control?.isConnected && control.getClientRects().length);
    target?.focus();
  }

  function writeUrl(push = false) {
    const url = new URL(window.location.href);
    if (state.query) url.searchParams.set('q', state.query);
    else url.searchParams.delete('q');
    if (state.page > 1) url.searchParams.set('page', state.page);
    else url.searchParams.delete('page');
    if (state.size !== 25) url.searchParams.set('size', state.size);
    else url.searchParams.delete('size');
    if (url.href === window.location.href) return;
    window.history[push ? 'pushState' : 'replaceState'](null, '', url);
  }

  function stateMessage(text, retry) {
    const message = node('div', 'cp-state');
    message.append(node('p', '', text));
    if (source.status === 401) {
      const signIn = node('a', 'cp-sign-in', 'Sign in with Adobe ID');
      signIn.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      message.append(signIn);
    } else if (retry) message.append(button('Retry', 'cp-retry', retry));
    results.append(message);
  }

  let load;
  function render(push = false) {
    search.value = state.query;
    size.value = String(state.size);
    search.disabled = source.state !== 'ready';
    size.disabled = search.disabled;
    results.replaceChildren();
    pagination.replaceChildren();
    recents.replaceChildren();
    if (source.state !== 'ready') {
      const loading = source.state === 'loading';
      results.setAttribute('aria-busy', String(loading));
      count.textContent = loading ? 'Loading accounts...' : 'Accounts unavailable';
      let message = 'Accounts could not be loaded. Please try again.';
      if (loading) message = 'Loading accounts...';
      else if (source.status === 401) message = 'Sign in with Adobe ID to view accounts.';
      else if (source.status === 403) message = 'Your account does not have access to these accounts.';
      else if (source.state === 'missing') message = 'The account index has not been published yet. Preview an account page to build it.';
      stateMessage(message, loading || source.status === 403 ? undefined : () => load());
      return;
    }
    results.setAttribute('aria-busy', 'false');
    const page = paginate(filterAccounts(accounts, state.query), state);
    state.page = page.page;
    const first = page.total ? (page.page - 1) * state.size + 1 : 0;
    const last = Math.min(page.page * state.size, page.total);
    count.textContent = `${fmtCount(first)}-${fmtCount(last)} of ${fmtAccounts(page.total)}`;
    refreshRecents();
    if (page.rows.length) {
      results.append(renderTable(page.rows, showDialog, recordOpen));
    } else {
      const empty = node('div', 'cp-empty');
      empty.append(node('h3', '', state.query ? 'No matching accounts' : 'No accounts yet'));
      empty.append(node('p', 'cp-empty-text', state.query
        ? `No account, domain or email matches "${state.query}".`
        : 'Accounts appear here once their pages are previewed under /accounts/.'));
      if (state.query) {
        empty.append(button('Clear search', 'cp-empty-action', () => {
          state = { ...state, query: '', page: 1 };
          render();
        }));
      }
      results.append(empty);
    }
    pagination.append(renderPagination(page, (number, label) => {
      state.page = number;
      render(true);
      const control = pagination.querySelector(`[aria-label="${label}"]:not(:disabled)`)
        || pagination.querySelector('[aria-current="page"]');
      control?.focus();
    }));
    writeUrl(push);
  }

  load = async () => {
    source = { state: 'loading' };
    render();
    const [index, access] = await Promise.all([loadSheet(indexUrl), loadAccess(accessUrl)]);
    source = index;
    accounts = index.state === 'ready'
      ? buildAccounts(index.rows, access.data || [], access.defaultAccess !== false)
        .filter((account) => account.Access)
      : [];
    render();
  };

  const popstate = () => {
    clearTimeout(debounce);
    closeDialog();
    state = readState(window.location.search);
    render();
  };
  window.addEventListener('popstate', popstate);
  close.addEventListener('click', closeDialog);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(); });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom) closeDialog();
  });
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    state.query = search.value;
    state.page = 1;
    debounce = setTimeout(() => render(), 120);
  });
  size.addEventListener('change', () => {
    state = { ...state, size: Number(size.value), page: 1 };
    render(true);
  });
  await load();
}
