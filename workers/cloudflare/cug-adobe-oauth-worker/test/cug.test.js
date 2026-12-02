import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { checkCugAccess } from '../src/cug.js';
import { resetCugSheetCache } from '../src/cugsheet.js';
import { recordRecentGrant } from '../src/access.js';
import { createMockEnv } from './helpers.js';

function originResponse(headers = {}) {
  return new Response('<html>page</html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html', ...headers },
  });
}

/** Stub the closed-user-groups sheet fetch that group resolution makes. */
function stubSheet(rows = []) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ total: rows.length, data: rows }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  ));
}

describe('cug', () => {
  const env = createMockEnv();
  const request = new Request('https://mysite.com/members/page');

  beforeEach(() => {
    resetCugSheetCache();
    vi.unstubAllGlobals();
    // Default: the sheet covers nothing, so the origin headers decide.
    stubSheet();
  });

  describe('no CUG protection', () => {
    it('passes through when x-aem-cug-required is absent', async () => {
      const resp = await checkCugAccess(originResponse(), null, request, env);

      expect(resp.status).toBe(200);
      expect(resp.headers.get('x-aem-cug-required')).toBeNull();
    });

    it('passes through when x-aem-cug-required is false', async () => {
      const resp = await checkCugAccess(
        originResponse({ 'x-aem-cug-required': 'false' }),
        null, request, env,
      );

      expect(resp.status).toBe(200);
    });

    it('strips CUG headers from the response', async () => {
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'false',
          'x-aem-cug-groups': 'adobe.com',
        }),
        null, request, env,
      );

      expect(resp.headers.get('x-aem-cug-required')).toBeNull();
      expect(resp.headers.get('x-aem-cug-groups')).toBeNull();
    });
  });

  describe('CUG required, no session', () => {
    it('redirects to /login with the original path preserved as ?redirect=', async () => {
      const resp = await checkCugAccess(
        originResponse({ 'x-aem-cug-required': 'true' }),
        null, request, env,
      );

      expect(resp.status).toBe(302);
      const location = new URL(resp.headers.get('Location'));
      expect(location.origin).toBe('https://mysite.com');
      expect(location.pathname).toBe('/login');
      expect(location.searchParams.get('redirect')).toBe('/members/page');
    });

    it('preserves query string in the redirect param', async () => {
      const reqWithSearch = new Request('https://mysite.com/members/page?utm=foo&id=42');
      const resp = await checkCugAccess(
        originResponse({ 'x-aem-cug-required': 'true' }),
        null, reqWithSearch, env,
      );

      const location = new URL(resp.headers.get('Location'));
      expect(location.searchParams.get('redirect')).toBe('/members/page?utm=foo&id=42');
    });
  });

  describe('CUG required, with session, no group restriction', () => {
    it('refuses a session outside the allowed login domains', async () => {
      const session = { email: 'alice@random.com', groups: ['random.com'] };
      const resp = await checkCugAccess(
        originResponse({ 'x-aem-cug-required': 'true' }),
        session, request, env,
      );

      expect(resp.status).toBe(302);
      expect(resp.headers.get('Location')).toBe('https://mysite.com/403');
    });

    it('grants access to any Adobe user', async () => {
      const session = { email: 'alice@adobe.com', groups: ['adobe.com'] };
      const resp = await checkCugAccess(
        originResponse({ 'x-aem-cug-required': 'true' }),
        session, request, env,
      );

      expect(resp.status).toBe(200);
      const body = await resp.text();
      expect(body).toBe('<html>page</html>');
    });
  });

  describe('CUG required, with group restriction', () => {
    it('grants access when user domain matches an allowed group', async () => {
      const session = { email: 'alice@adobe.com', groups: ['adobe.com'] };
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'true',
          'x-aem-cug-groups': 'adobe.com,partner.com',
        }),
        session, request, env,
      );

      expect(resp.status).toBe(200);
    });

    it('redirects to /403 when user domain does not match any allowed group', async () => {
      const session = { email: 'eve@evil.com', groups: ['evil.com'] };
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'true',
          'x-aem-cug-groups': 'adobe.com,partner.com',
        }),
        session, request, env,
      );

      expect(resp.status).toBe(302);
      expect(resp.headers.get('Location')).toBe('https://mysite.com/403');
    });

    it('handles whitespace and mixed email/domain entries in the header', async () => {
      const session = { email: 'bob@adobe.com', groups: ['adobe.com'] };
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'true',
          'x-aem-cug-groups': 'partner.com , Bob@Adobe.com',
        }),
        session, request, env,
      );

      expect(resp.status).toBe(200);
    });

    it('strips CUG headers from the granted response', async () => {
      const session = { email: 'alice@adobe.com', groups: ['adobe.com'] };
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'true',
          'x-aem-cug-groups': 'adobe.com',
        }),
        session, request, env,
      );

      expect(resp.headers.get('x-aem-cug-required')).toBeNull();
      expect(resp.headers.get('x-aem-cug-groups')).toBeNull();
    });

    it('sets Cache-Control: private, no-store on granted responses', async () => {
      const session = { email: 'alice@adobe.com', groups: ['adobe.com'] };
      const resp = await checkCugAccess(
        originResponse({
          'x-aem-cug-required': 'true',
          'x-aem-cug-groups': 'adobe.com',
        }),
        session, request, env,
      );

      expect(resp.headers.get('Cache-Control')).toBe('private, no-store');
    });
  });

  // The origin's group header is only as fresh as the last manual "Apply Page
  // Access" run, so a newly published account looks staff-only at the edge and
  // its own customer 403s. The sheet is republished with every report, so it
  // wins whenever it covers the path.
  describe('group source: sheet over header', () => {
    const accountRequest = new Request('https://mysite.com/accounts/f/freshpet/insights/x/');
    const staleHeaders = {
      'x-aem-cug-required': 'true',
      'x-aem-cug-groups': 'adobe.com',
    };

    it('grants an Adobe user listed by email on the account row', async () => {
      stubSheet([
        { url: '/accounts**', 'cug-groups': 'adobe.com' },
        { url: '/accounts/f/freshpet**', 'cug-groups': 'freshpet.com, jane@adobe.com' },
      ]);
      const session = { email: 'jane@adobe.com', groups: ['adobe.com'] };

      const resp = await checkCugAccess(originResponse(staleHeaders), session, accountRequest, env);

      expect(resp.status).toBe(200);
    });

    it('denies an Adobe user the account row does not list', async () => {
      stubSheet([
        { url: '/accounts/f/freshpet**', 'cug-groups': 'freshpet.com, jane@adobe.com' },
      ]);
      const session = { email: 'eve@adobe.com', groups: ['adobe.com'] };

      const resp = await checkCugAccess(originResponse(staleHeaders), session, accountRequest, env);

      expect(resp.status).toBe(302);
      expect(resp.headers.get('Location')).toBe('https://mysite.com/403');
    });

    it('narrows to the sheet when the sheet is stricter than the header', async () => {
      stubSheet([{ url: '/accounts/f/freshpet**', 'cug-groups': 'freshpet.com' }]);
      const session = { email: 'rachel@adobe.com', groups: ['adobe.com'] };

      const resp = await checkCugAccess(originResponse(staleHeaders), session, accountRequest, env);

      expect(resp.status).toBe(302);
      expect(resp.headers.get('Location')).toBe('https://mysite.com/403');
    });

    it('falls back to the header when the sheet is unavailable', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('origin down')));
      const session = { email: 'alice@adobe.com', groups: ['adobe.com'] };

      const resp = await checkCugAccess(originResponse(staleHeaders), session, accountRequest, env);

      expect(resp.status).toBe(200);
    });

    it('never gates a page the origin says is public, whatever the sheet says', async () => {
      stubSheet([{ url: '/accounts**', 'cug-groups': 'adobe.com' }]);

      const resp = await checkCugAccess(originResponse(), null, accountRequest, env);

      expect(resp.status).toBe(200);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('admins and recent shares', () => {
    const accountRequest = new Request('https://mysite.com/accounts/f/freshpet/');
    const headers = { 'x-aem-cug-required': 'true', 'x-aem-cug-groups': 'adobe.com' };
    const session = { email: 'boss@adobe.com', groups: ['adobe.com'] };

    it('lets an admin from the /admins row open any account', async () => {
      stubSheet([
        { url: '/admins', 'cug-groups': 'boss@adobe.com' },
        { url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' },
      ]);
      const resp = await checkCugAccess(originResponse(headers), session, accountRequest, env);
      expect(resp.status).toBe(200);
    });

    it('lets an admin from ADMIN_EMAILS open any account', async () => {
      stubSheet([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
      const adminEnv = createMockEnv({ ADMIN_EMAILS: 'boss@adobe.com' });
      const resp = await checkCugAccess(originResponse(headers), session, accountRequest, adminEnv);
      expect(resp.status).toBe(200);
    });

    it('lets a just-shared recipient in before the sheet propagates', async () => {
      stubSheet([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
      const kvEnv = createMockEnv();
      await recordRecentGrant('/accounts/f/freshpet/', 'boss@adobe.com', kvEnv);
      const resp = await checkCugAccess(originResponse(headers), session, accountRequest, kvEnv);
      expect(resp.status).toBe(200);
    });
  });
});
