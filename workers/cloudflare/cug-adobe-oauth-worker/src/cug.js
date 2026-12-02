/**
 * CUG (Closed User Group) access control.
 *
 * WHETHER a path is gated comes from the origin's x-aem-cug-required header.
 * Every gated page needs an Adobe IMS login at an allowed domain
 * (`ALLOWED_LOGIN_DOMAINS`, default adobe.com) — anyone else gets /403.
 *
 * WHO may open a gated page:
 *   - Account pages (`/accounts/<slug>/…`): the emails and/or domains in the
 *     account's `closed-user-groups` sheet row (cug-group.js), plus admins (the
 *     sheet's `/admins` row) and recent share recipients (access.js). When the
 *     sheet is unavailable the origin's x-aem-cug-groups header stands in.
 *   - Any other gated page: the x-aem-cug-groups header entries, or every
 *     allowed login when the header names none. Admins always pass.
 */

import { cugSheetGroups } from './cugsheet.js';
import {
  accountRootFor, isAllowedLoginEmail, matchesAnyCugGroup, parseCugEntries,
} from './cug-group.js';
import { canAccessAccount, isAdmin } from './access.js';

// eslint-disable-next-line no-console
const log = (...args) => console.log('[cug]', ...args);

function redirectToLogin(request, url) {
  const loginUrl = new URL('/login', request.url);
  // Only preserve same-origin paths; never echo user-controlled origins.
  const original = `${url.pathname}${url.search}`;
  if (original && original.startsWith('/') && !original.startsWith('//')) {
    loginUrl.searchParams.set('redirect', original);
  }
  return Response.redirect(loginUrl.href, 302);
}

const forbidden = (request) => Response.redirect(new URL('/403', request.url).href, 302);

export async function checkCugAccess(originResponse, session, request, env) {
  const url = new URL(request.url);
  const cugRequired = originResponse.headers.get('x-aem-cug-required');
  const headerGroups = originResponse.headers.get('x-aem-cug-groups');

  // No CUG protection on this path — serve publicly
  if (cugRequired !== 'true') return stripCugHeaders(originResponse);

  // CUG required but no session — send to /login, returning here afterwards.
  if (!session) {
    log(`path=${url.pathname} CUG required, no session — redirecting to /login`);
    return redirectToLogin(request, url);
  }

  const email = session.email || '';
  if (!isAllowedLoginEmail(email, env)) {
    log(`path=${url.pathname} denied: login domain ${email.split('@')[1] || '(none)'} not allowed`);
    return forbidden(request);
  }

  // The sheet is authoritative for account pages: it changes on every share
  // and every new report, while the header only changes when someone runs the
  // DA "Apply Page Access" tool. Any sheet failure returns null and leaves the
  // header in charge.
  const sheetGroups = await cugSheetGroups(url.pathname, env);
  const allowed = sheetGroups || parseCugEntries(headerGroups);
  const root = accountRootFor(url.pathname);

  let hasAccess;
  if (root) {
    hasAccess = await canAccessAccount(email, allowed, root, env);
  } else {
    hasAccess = !allowed.length
      || matchesAnyCugGroup(allowed, email)
      || await isAdmin(email, env);
  }

  log(`path=${url.pathname} source=${sheetGroups ? 'sheet' : 'header'} entries=${allowed.length} hasAccess=${hasAccess}`);
  if (!hasAccess) return forbidden(request);

  const resp = stripCugHeaders(originResponse);
  resp.headers.set('Cache-Control', 'private, no-store');
  return resp;
}

/** Remove CUG headers before sending the response to the browser. */
function stripCugHeaders(response) {
  const resp = new Response(response.body, response);
  resp.headers.delete('x-aem-cug-required');
  resp.headers.delete('x-aem-cug-groups');
  return resp;
}
