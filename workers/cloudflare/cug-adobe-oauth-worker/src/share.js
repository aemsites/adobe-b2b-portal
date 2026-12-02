/**
 * Account sharing API. Sharing an account = adding an email to the account's
 * row in the `closed-user-groups` sheet; the sheet stays the single source of
 * truth for who can open what.
 *
 *   GET    /auth/accounts         — every account row; entries only where the
 *                                   caller has access (or is an admin), plus
 *                                   `defaultAccess` for accounts without a row
 *   GET    /auth/access?path=…    — who can open the account at `path`
 *   POST   /auth/share   {path, email, notify?}  — give `email` access
 *   DELETE /auth/share   {path, email}           — remove an entry
 *
 * Writes (POST/DELETE) are disabled (410) unless `SHARE_EDIT=on`; they need a
 * DA write credential. While off, access is managed by editing the sheet in DA.
 *
 * Anyone who can open an account may share it with another Adobe address and
 * remove email entries from it. Only admins may remove domain entries. A row is
 * never left empty: a row with no entries is ignored by the edge (cugsheet.js),
 * which would silently fall back to the broader catch-all row.
 *
 * Writes go to DA (`admin.da.live/source`), then the sheet is previewed and
 * published (`admin.hlx.page`) so the edge reads the new row. DIH also writes
 * the sheet, so every write is read-modify-write and verified with a re-read.
 */

import { getSession } from './session.js';
import { jsonResponse, EMAIL_RE } from './magiclink.js';
import { sendShareLinkConfirm } from './notification.js';
import {
  accountRootFor, isAllowedLoginEmail, matchesAnyCugGroup, normalizeCugGroup, parseCugEntries,
} from './cug-group.js';
import {
  SHEET_SCOPE, cugSheetEntries, matchSheetEntry, parseCugSheetRows, setCugSheetRows,
} from './cugsheet.js';
import {
  canAccessAccount, clearRecentGrant, isAdmin, recordRecentGrant,
} from './access.js';

const DA_SOURCE_BASE = 'https://admin.da.live/source';
const ADMIN_API_BASE = 'https://admin.hlx.page';
const SHEET_FILE = 'closed-user-groups.json';
const IMS_HOST = 'https://ims-na1.adobelogin.com';
const MAX_ENTRIES = 200;
const WRITE_ATTEMPTS = 3;

// eslint-disable-next-line no-console
const log = (...args) => console.log('[share]', ...args);
// eslint-disable-next-line no-console
const logError = (...args) => console.error('[share]', ...args);

const daOrg = (env) => env.DA_ORG || 'aemsites';
const daSite = (env) => env.DA_SITE || 'adobe-b2b-portal';

let tokenCache = { token: null, expires: 0 };

/** Reset the DA token cache — tests only. */
export function resetShareTokenCache() {
  tokenCache = { token: null, expires: 0 };
}

/**
 * Bearer token for DA: a static `DA_TOKEN`, or an IMS technical account
 * (`DA_CLIENT_ID` + `DA_CLIENT_SECRET`, optional `DA_SCOPE`) via client
 * credentials, cached until shortly before it expires.
 */
async function daToken(env) {
  if (env.DA_TOKEN) return env.DA_TOKEN;
  if (!env.DA_CLIENT_ID || !env.DA_CLIENT_SECRET) {
    throw new Error('DA credentials are not configured');
  }
  if (tokenCache.token && Date.now() < tokenCache.expires) return tokenCache.token;
  const resp = await fetch(`${env.DA_IMS_HOST || IMS_HOST}/ims/token/v3`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.DA_CLIENT_ID,
      client_secret: env.DA_CLIENT_SECRET,
      scope: env.DA_SCOPE || 'AdobeID,openid,aem.frontend.all,read_organizations,additional_info.projectedProductContext',
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) throw new Error(`IMS token request failed (${resp.status})`);
  const { access_token: token, expires_in: expiresIn } = await resp.json();
  if (!token) throw new Error('IMS response missing access_token');
  const ttlMs = Math.max(60, (Number(expiresIn) || 3600) - 300) * 1000;
  tokenCache = { token, expires: Date.now() + ttlMs };
  return token;
}

/** The rows array inside a DA sheet document (single- or multi-sheet). */
function sheetRows(doc) {
  if (Array.isArray(doc?.data)) return doc.data;
  if (Array.isArray(doc?.data?.data)) return doc.data.data;
  throw new Error('Unexpected closed-user-groups sheet format');
}

function setSheetRows(doc, rows) {
  const target = Array.isArray(doc.data) ? doc : doc.data;
  target.data = rows;
  if ('total' in target) target.total = rows.length;
  if ('limit' in target) target.limit = rows.length;
  return doc;
}

async function readDaSheet(env) {
  const url = `${DA_SOURCE_BASE}/${daOrg(env)}/${daSite(env)}/${SHEET_FILE}?nocache=${Date.now()}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${await daToken(env)}` } });
  if (!resp.ok) throw new Error(`DA read failed (${resp.status})`);
  return resp.json();
}

async function writeDaSheet(doc, env) {
  const body = new FormData();
  body.append('data', new Blob([JSON.stringify(doc)], { type: 'application/json' }));
  const resp = await fetch(`${DA_SOURCE_BASE}/${daOrg(env)}/${daSite(env)}/${SHEET_FILE}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await daToken(env)}` },
    body,
  });
  if (!resp.ok) throw new Error(`DA write failed (${resp.status})`);
}

/** Preview, then publish the sheet so the edge reads the new rows. */
async function publishSheet(env) {
  const authorization = env.HLX_ADMIN_TOKEN
    ? `token ${env.HLX_ADMIN_TOKEN}`
    : `Bearer ${await daToken(env)}`;
  for (const action of ['preview', 'live']) {
    const resp = await fetch(`${ADMIN_API_BASE}/${action}/${daOrg(env)}/${daSite(env)}/main/${SHEET_FILE}`, {
      method: 'POST',
      headers: { authorization },
    });
    if (!resp.ok) throw new Error(`${action} failed (${resp.status})`);
  }
}

/** The sheet row that governs `root`, if it is specific to this account. */
function accountEntry(entries, root) {
  const entry = matchSheetEntry(entries, root);
  if (!entry) return null;
  const own = entry.prefix.startsWith(root) || `${entry.prefix}/` === root;
  return { entry, own };
}

/**
 * Apply `change(entries) → entries | null` to the account's row in DA and
 * publish it. A null return means "nothing to write". When the account has no
 * row of its own, one is created for `<root>**` seeded with the entries that
 * currently apply (the catch-all's), so creating it never narrows access.
 * Returns the row's resulting entries.
 */
async function updateAccountRow(root, change, env) {
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    const doc = await readDaSheet(env);
    const rows = [...sheetRows(doc)];
    const match = accountEntry(parseCugSheetRows(rows), root);
    const current = match?.entry.groups || [];
    const next = change(current);
    if (!next) return current;

    const cell = next.join(', ');
    let rowIndex = match?.own ? rows.findIndex((r) => String(r?.url || '').trim() === match.entry.url) : -1;
    if (rowIndex === -1) {
      rows.push({ url: `${root}**`, 'cug-required': 'true', 'cug-groups': cell });
      rowIndex = rows.length - 1;
    } else {
      rows[rowIndex] = { ...rows[rowIndex], 'cug-groups': cell };
    }
    const written = rows[rowIndex].url;

    await writeDaSheet(setSheetRows(doc, rows), env);
    // Another writer (DIH) may have saved in between; re-read to make sure ours
    // survived, else redo the change on top of theirs.
    const check = sheetRows(await readDaSheet(env));
    const saved = check.find((r) => String(r?.url || '').trim() === String(written).trim());
    if (saved && parseCugEntries(saved['cug-groups']).join(', ') === cell) {
      await publishSheet(env);
      setCugSheetRows(check, env);
      return next;
    }
    log(`write for ${root} lost to a concurrent edit, retrying (${attempt})`);
  }
  throw new Error('The sheet changed while saving. Please try again.');
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Same-origin JSON only — blocks cross-site form posts riding the cookie. */
function crossSite(request) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return true;
  return !(request.headers.get('Content-Type') || '').includes('application/json');
}

async function requireUser(request, env) {
  const session = await getSession(request, env);
  if (!session) return { error: jsonResponse({ error: 'Please sign in.' }, 401) };
  if (!isAllowedLoginEmail(session.email, env)) {
    return { error: jsonResponse({ error: 'Not allowed.' }, 403) };
  }
  return { email: normalizeCugGroup(session.email) };
}

/** Resolve the account at `path` and check the caller may open it. */
async function resolveAccount(path, email, env) {
  const root = accountRootFor(path);
  if (!root) return { error: jsonResponse({ error: 'Not an account page.' }, 400) };
  const match = accountEntry(await cugSheetEntries(env), root);
  const entries = match?.entry.groups || [];
  if (!(await canAccessAccount(email, entries, root, env))) {
    return { error: jsonResponse({ error: 'You do not have access to this account.' }, 403) };
  }
  return { root, entries };
}

function shareEditEnabled(env) {
  return String(env.SHARE_EDIT || '').toLowerCase() === 'on';
}

async function handleAccess(request, env, user) {
  const url = new URL(request.url);
  const account = await resolveAccount(url.searchParams.get('path'), user.email, env);
  if (account.error) return account.error;
  return jsonResponse({
    path: account.root,
    entries: account.entries,
    admin: await isAdmin(user.email, env),
    canEdit: shareEditEnabled(env),
  });
}

export const ACCOUNT_INDEX_PATH = '/accounts/query-index.json';

/**
 * Drop index rows for accounts `email` cannot open, so the dashboard only lists
 * an account to the people on its sheet row. Admins see everything. If the
 * sheet is unavailable, non-admins get an empty list (fail closed).
 */
export async function filterAccountIndex(response, email, env) {
  if (!response.ok || await isAdmin(email, env)) return response;
  let json;
  try {
    json = await response.clone().json();
  } catch {
    return response;
  }
  if (!Array.isArray(json?.data)) return response;
  const entries = await cugSheetEntries(env);
  const decisions = new Map();
  const data = [];
  for (const row of json.data) {
    const root = accountRootFor(row?.path);
    if (root) {
      if (!decisions.has(root)) {
        const groups = entries ? matchSheetEntry(entries, root)?.groups || [] : null;
        decisions.set(root, groups ? await canAccessAccount(email, groups, root, env) : false);
      }
      if (decisions.get(root)) data.push(row);
    }
  }
  const body = {
    ...json, data, total: data.length, offset: 0, limit: data.length,
  };
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.set('Cache-Control', 'private, no-store');
  return new Response(JSON.stringify(body), { status: response.status, headers });
}

async function handleAccounts(env, user) {
  const entries = (await cugSheetEntries(env)) || [];
  const admin = await isAdmin(user.email, env);
  const seen = new Set();
  const data = [];
  // Entries are most-specific first, so the first row naming an account root
  // (`<root>**` before `<root-without-slash>**`) is the one that governs it.
  for (const entry of entries) {
    const root = entry.prefix.startsWith(SHEET_SCOPE) ? accountRootFor(entry.prefix) : '';
    const isRootRow = root && (entry.prefix === root || `${entry.prefix}/` === root);
    if (isRootRow && !seen.has(root)) {
      seen.add(root);
      const access = admin || matchesAnyCugGroup(entry.groups, user.email);
      data.push({ url: root, access, ...(access && { 'cug-groups': entry.groups.join(', ') }) });
    }
  }
  // Accounts without a row of their own fall back to the catch-all row.
  const catchAll = entries.find((e) => e.glob && SHEET_SCOPE.startsWith(e.prefix));
  const defaultAccess = admin || !catchAll || matchesAnyCugGroup(catchAll.groups, user.email);
  return jsonResponse({
    admin, defaultAccess, total: data.length, data,
  });
}

async function handleAdd(request, env, user) {
  const body = await readJson(request);
  const email = normalizeCugGroup(body?.email);
  if (!EMAIL_RE.test(email)) return jsonResponse({ error: 'Enter a valid email address.' }, 400);
  if (!isAllowedLoginEmail(email, env)) {
    return jsonResponse({ error: 'Only Adobe (@adobe.com) addresses can be added.' }, 400);
  }
  const account = await resolveAccount(body?.path, user.email, env);
  if (account.error) return account.error;

  let added = false;
  const entries = await updateAccountRow(account.root, (current) => {
    if (current.includes(email)) return null;
    if (current.length >= MAX_ENTRIES) throw new Error('This account already lists the maximum number of people.');
    added = true;
    return [...current, email];
  }, env);
  await recordRecentGrant(account.root, email, env);
  log(`${account.root} shared (${added ? 'added' : 'already listed'})`);

  if (added && body?.notify !== false) {
    const link = new URL(account.root, request.url).href;
    try {
      await sendShareLinkConfirm(email, link, env, env.SHARE_EMAIL_TEMPLATE || undefined);
    } catch (err) {
      logError(`notification failed: ${err.message}`);
      return jsonResponse({ result: 'added', notified: false, entries });
    }
  }
  return jsonResponse({ result: added ? 'added' : 'exists', notified: added && body?.notify !== false, entries });
}

async function handleRemove(request, env, user) {
  const body = await readJson(request);
  const target = normalizeCugGroup(body?.email);
  if (!target) return jsonResponse({ error: 'Nothing to remove.' }, 400);
  const account = await resolveAccount(body?.path, user.email, env);
  if (account.error) return account.error;
  if (!target.includes('@') && !(await isAdmin(user.email, env))) {
    return jsonResponse({ error: 'Only admins can remove an email domain.' }, 403);
  }

  const entries = await updateAccountRow(account.root, (current) => {
    if (!current.includes(target)) return null;
    const next = current.filter((e) => e !== target);
    if (!next.length) throw new Error('An account needs at least one person or domain.');
    return next;
  }, env);
  await clearRecentGrant(account.root, target, env);
  log(`${account.root} entry removed`);
  return jsonResponse({ result: 'removed', entries });
}

export async function handleShareApi(request, env) {
  const { pathname } = new URL(request.url);
  const user = await requireUser(request, env);
  if (user.error) return user.error;

  try {
    if (pathname === '/auth/accounts' && request.method === 'GET') return await handleAccounts(env, user);
    if (pathname === '/auth/access' && request.method === 'GET') return await handleAccess(request, env, user);
    if (pathname === '/auth/share' && ['POST', 'DELETE'].includes(request.method)) {
      if (!shareEditEnabled(env)) return jsonResponse({ error: 'Sharing from the portal is not available yet.' }, 410);
      if (crossSite(request)) return jsonResponse({ error: 'Bad request.' }, 400);
      return request.method === 'POST'
        ? await handleAdd(request, env, user)
        : await handleRemove(request, env, user);
    }
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    logError(`${request.method} ${pathname} failed: ${err.message}`);
    const userFacing = /maximum number|at least one|sheet changed/.test(err.message);
    return jsonResponse({ error: userFacing ? err.message : 'Could not update access. Please try again.' }, userFacing ? 409 : 502);
  }
}
