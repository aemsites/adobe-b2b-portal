/**
 * "People with access" controls for the customer picker. Lists who can open an
 * account (email domains and/or individual emails from closed-user-groups.json).
 * When the worker reports `canEdit` (SHARE_EDIT=on), anyone with access can also
 * add another Adobe address or remove an email; only portal admins may remove
 * domain entries. Otherwise the list is read-only. The worker (`/auth/access`,
 * `/auth/share`) enforces every rule; this is just the UI.
 */

/** Same-origin path for an account — strips the origin but PRESERVES the
 *  trailing slash, so a folder (e.g. `/accounts/a/acme/`) resolves to its index.
 *  This mirrors the "Open" CTA, which links to `company.Folder` verbatim. */
export function folderToDeepLink(folder) {
  try {
    return new URL(folder).pathname;
  } catch {
    return folder;
  }
}

// Clipboard icon for the "Copy link" button (inline SVG, currentColor).
const COPY_ICON = '<svg class="cp-share-copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">'
  + '<rect x="9" y="9" width="13" height="13" rx="2"/>'
  + '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

const ADOBE_EMAIL = /^[^\s@]+@adobe\.com$/i;

async function api(method, url, body) {
  const init = { method, headers: {} };
  if (body) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const resp = await fetch(url, init);
  const data = await resp.json().catch(() => ({}));
  return { status: resp.status, ok: resp.ok, data };
}

function errorMessage(status, data, fallback) {
  if (status === 401) return 'Your session expired — please reload and sign in again.';
  if (status === 403) return data.error || 'You do not have access to this account.';
  return data.error || fallback;
}

async function copyText(text, host) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // A native modal makes everything outside it inert, including text selection.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.readOnly = true;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    host.append(ta);
    try {
      ta.focus();
      ta.select();
      return document.execCommand?.('copy') === true;
    } catch {
      return false;
    } finally {
      ta.remove();
    }
  }
}

/**
 * Build the access manager for the account at `path`. `onChange(entries)` is
 * called whenever the list is loaded or changed. Returns the wrapper element.
 */
export function buildShareForm(path, { onChange } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'cp-share-form-wrap';

  const hint = document.createElement('p');
  hint.className = 'cp-share-hint';
  hint.textContent = 'Only the people and email domains listed here can open this account after signing in with Adobe.';

  const list = document.createElement('ul');
  list.className = 'cp-dialog-list cp-access-list';
  list.setAttribute('aria-label', 'People with access');
  list.setAttribute('aria-busy', 'true');

  const form = document.createElement('form');
  form.className = 'cp-share-form';
  form.hidden = true;
  const input = document.createElement('input');
  input.type = 'email';
  input.className = 'cp-share-input';
  input.placeholder = 'name@adobe.com';
  input.setAttribute('inputmode', 'email');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-label', 'Adobe email to give access');
  input.required = true;
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'cp-dialog-cta cp-share-send';
  button.textContent = 'Give access';
  form.append(input, button);

  const notifyLabel = document.createElement('label');
  notifyLabel.className = 'cp-share-notify';
  notifyLabel.hidden = true;
  const notify = document.createElement('input');
  notify.type = 'checkbox';
  notify.checked = true;
  notifyLabel.append(notify, ' Email them a link to the account');

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'cp-dialog-cta cp-dialog-cta-secondary cp-share-copy';
  copyBtn.innerHTML = `${COPY_ICON}<span class="cp-share-copy-label">Copy account link</span>`;

  const status = document.createElement('p');
  status.className = 'cp-share-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;

  wrap.append(hint, list, form, notifyLabel, copyBtn, status);

  let admin = false;
  let canEdit = false;

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind;
    status.hidden = false;
  }

  function renderList(entries) {
    list.replaceChildren();
    list.setAttribute('aria-busy', 'false');
    if (!entries.length) {
      const empty = document.createElement('li');
      empty.className = 'cp-access-empty';
      empty.textContent = canEdit
        ? 'No list of its own yet — the portal default applies. Adding someone creates one.'
        : 'No list of its own yet — the portal default applies.';
      list.append(empty);
    }
    entries.forEach((entry) => {
      const item = document.createElement('li');
      item.className = 'cp-access-entry';
      const label = document.createElement('span');
      label.textContent = entry.includes('@') ? entry : `Anyone @${entry}`;
      item.append(label);
      if (canEdit && entries.length > 1 && (admin || entry.includes('@'))) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'cp-access-remove';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', `Remove ${entry}`);
        // eslint-disable-next-line no-use-before-define
        remove.addEventListener('click', () => removeEntry(entry, remove));
        item.append(remove);
      }
      list.append(item);
    });
    onChange?.(entries);
  }

  async function removeEntry(entry, control) {
    control.disabled = true;
    setStatus(`Removing ${entry}…`, 'pending');
    try {
      const { status: code, ok, data } = await api('DELETE', '/auth/share', { path, email: entry });
      if (ok) {
        renderList(data.entries || []);
        setStatus(`Removed ${entry}. It can take a few minutes to take effect.`, 'success');
      } else {
        setStatus(errorMessage(code, data, 'Could not remove access. Please try again.'), 'error');

        control.disabled = false;
      }
    } catch {
      setStatus('Network error — please try again.', 'error');

      control.disabled = false;
    }
  }

  async function loadList() {
    try {
      const { status: code, ok, data } = await api('GET', `/auth/access?path=${encodeURIComponent(path)}`);
      if (ok) {
        admin = data.admin === true;
        canEdit = data.canEdit === true;
        if (canEdit) {
          hint.textContent += ' Add a colleague\'s @adobe.com address to give them access.';
          form.hidden = false;
          notifyLabel.hidden = false;
        }
        renderList(data.entries || []);
      } else {
        list.setAttribute('aria-busy', 'false');
        setStatus(errorMessage(code, data, 'Could not load who has access.'), 'error');
      }
    } catch {
      list.setAttribute('aria-busy', 'false');
      setStatus('Network error — could not load who has access.', 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = input.value.trim().toLowerCase();
    if (!email) return;
    if (!ADOBE_EMAIL.test(email)) {
      setStatus('Only @adobe.com addresses can be added.', 'error');
      return;
    }
    button.disabled = true;
    input.disabled = true;
    setStatus('Giving access…', 'pending');
    try {
      const { status: code, ok, data } = await api('POST', '/auth/share', { path, email, notify: notify.checked });
      if (ok) {
        renderList(data.entries || []);
        input.value = '';
        if (data.result === 'exists') setStatus(`${email} already has access.`, 'success');
        else setStatus(`${email} can now open this account${data.notified ? ' — we emailed them a link' : ''} ✓`, 'success');
      } else {
        setStatus(errorMessage(code, data, 'Could not give access. Please try again.'), 'error');
      }
    } catch {
      setStatus('Network error — please try again.', 'error');
    } finally {
      button.disabled = false;
      input.disabled = false;
    }
  });

  const copyLabel = copyBtn.querySelector('.cp-share-copy-label');
  let copyResetTimer;
  copyBtn.addEventListener('click', async () => {
    clearTimeout(copyResetTimer);
    const link = new URL(path, window.location.origin).href;
    if (await copyText(link, wrap)) {
      copyLabel.textContent = 'Copied ✓';
      setStatus('Link copied. Only people with access can open it.', 'success');
      copyResetTimer = setTimeout(() => { copyLabel.textContent = 'Copy account link'; }, 2500);
    } else {
      setStatus('Your browser could not copy the link.', 'error');
    }
  });

  loadList();
  return wrap;
}

/**
 * Single "People with access" section bound to one account `company`.
 */
export function buildShareSection(company) {
  if (!company.Folder) return null;
  const section = document.createElement('div');
  section.className = 'cp-dialog-section cp-share';
  const heading = document.createElement('h4');
  heading.textContent = 'People with access';
  section.append(heading, buildShareForm(folderToDeepLink(company.Folder)));
  return section;
}
