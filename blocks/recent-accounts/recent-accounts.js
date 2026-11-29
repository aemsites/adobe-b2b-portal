/**
 * Recent accounts: the accounts this user last opened in the account finder.
 *
 * Reads the `cp-recent-accounts` list that customer-picker writes when an
 * account dialog opens ({ company, folder, ts }, newest first), so no new
 * tracking is introduced. Per browser, like the picker itself.
 *
 * Authored content model:
 *   Row 1: empty-state text and link (shown when there are no recents; the
 *          link is also kept as a "see all" link when there are)
 */

const RECENT_KEY = 'cp-recent-accounts';
const MAX = 6;

export function readRecentAccounts(storage = window.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(RECENT_KEY) || '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => e && e.company && typeof e.folder === 'string' && e.folder.startsWith('/') && !e.folder.startsWith('//'))
      .slice(0, MAX);
  } catch {
    return [];
  }
}

export default function init(el) {
  const authored = el.querySelector(':scope > div > div') || el;
  const allLink = authored.querySelector('a');
  const recents = readRecentAccounts();

  if (!recents.length) {
    authored.className = 'ra-empty';
    el.textContent = '';
    el.append(authored);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'ra-list';
  recents.forEach(({ company, folder }) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'ra-account';
    a.href = folder;
    const initial = document.createElement('span');
    initial.className = 'ra-initial';
    initial.setAttribute('aria-hidden', 'true');
    initial.textContent = company.trim().charAt(0).toUpperCase();
    const name = document.createElement('span');
    name.className = 'ra-name';
    name.textContent = company;
    a.append(initial, name);
    li.append(a);
    list.append(li);
  });

  el.textContent = '';
  el.append(list);
  if (allLink) {
    allLink.className = 'ra-all';
    allLink.textContent = 'All accounts';
    el.append(allLink);
  }
}
