import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import worker from '../src/index.js';
import { createSession } from '../src/session.js';
import { resetCugSheetCache } from '../src/cugsheet.js';
import { resetShareTokenCache } from '../src/share.js';
import { hasRecentGrant } from '../src/access.js';
import { sendShareLinkConfirm } from '../src/notification.js';
import { createMockEnv } from './helpers.js';

vi.mock('../src/notification.js', () => ({
  sendShareLinkConfirm: vi.fn().mockResolvedValue(undefined),
  sendMagicLinkConfirm: vi.fn(),
  sendMagicLinkInternalNotify: vi.fn(),
  sendMagicLinkNotFound: vi.fn(),
}));

/**
 * Fake DA + Admin API + origin. `state.rows` is the sheet as stored in DA;
 * the origin serves the same rows (as if already published).
 */
function fakeBackend(rows) {
  const state = { rows: rows.map((r) => ({ ...r })), writes: 0, published: [], intercept: null };
  const fetchMock = vi.fn(async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = init.method || (typeof input === 'string' ? 'GET' : input.method);
    if (url.startsWith('https://admin.da.live/source/aemsites/adobe-b2b-portal/closed-user-groups.json')) {
      if (method === 'PUT') {
        const doc = JSON.parse(await init.body.get('data').text());
        state.rows = doc.data;
        state.writes += 1;
        state.intercept?.(state);
        return new Response('{}', { status: 200 });
      }
      return Response.json({
        ':type': 'sheet', total: state.rows.length, limit: state.rows.length, offset: 0, data: state.rows,
      });
    }
    if (url.startsWith('https://admin.hlx.page/')) {
      state.published.push(url.replace('https://admin.hlx.page/', '').split('/')[0]);
      return new Response('{}', { status: 200 });
    }
    if (url.includes('/closed-user-groups.json')) {
      return Response.json({ total: state.rows.length, data: state.rows });
    }
    return new Response('not found', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return state;
}

const ROOT = '/accounts/f/freshpet/';

describe('share API', () => {
  let env;

  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    resetCugSheetCache();
    resetShareTokenCache();
    env = createMockEnv({ DA_TOKEN: 'da-token', SHARE_EDIT: 'on' });
  });

  async function call(method, path, { email = 'jane@adobe.com', body, headers = {} } = {}) {
    const token = await createSession(env, { email, groups: [email.split('@')[1]] });
    const init = {
      method,
      headers: { Cookie: `auth_token=${token}`, 'Content-Type': 'application/json', ...headers },
    };
    if (body) init.body = JSON.stringify(body);
    const resp = await worker.fetch(new Request(`https://mysite.com${path}`, init), env);
    return { status: resp.status, data: await resp.json() };
  }

  it('requires a session', async () => {
    fakeBackend([]);
    const resp = await worker.fetch(new Request('https://mysite.com/auth/accounts'), env);
    expect(resp.status).toBe(401);
  });

  it('refuses writes while SHARE_EDIT is off', async () => {
    env.SHARE_EDIT = 'off';
    const add = await call('POST', '/auth/share', { body: { path: '/accounts/a/acme/', email: 'bob@adobe.com' } });
    expect(add.status).toBe(410);
    const del = await call('DELETE', '/auth/share', { body: { path: '/accounts/a/acme/', email: 'bob@adobe.com' } });
    expect(del.status).toBe(410);
  });

  it('adds an Adobe email to the account row, publishes it and notifies the recipient', async () => {
    const state = fakeBackend([
      { url: '/accounts**', 'cug-required': 'true', 'cug-groups': 'adobe.com' },
      { url: '/accounts/f/freshpet**', 'cug-required': 'true', 'cug-groups': 'freshpet.com, jane@adobe.com' },
    ]);

    const { status, data } = await call('POST', '/auth/share', {
      body: { path: `${ROOT}insights/x/`, email: 'Bob@Adobe.com' },
    });

    expect(status).toBe(200);
    expect(data.result).toBe('added');
    expect(state.rows[1]['cug-groups']).toBe('freshpet.com, jane@adobe.com, bob@adobe.com');
    expect(state.rows[1]['cug-required']).toBe('true');
    expect(state.published).toEqual(['preview', 'live']);
    expect(sendShareLinkConfirm).toHaveBeenCalledWith('bob@adobe.com', `https://mysite.com${ROOT}`, env, undefined);
    expect(await hasRecentGrant(ROOT, 'bob@adobe.com', env)).toBe(true);

    // The sharer's isolate sees the new row at once.
    const access = await call('GET', `/auth/access?path=${ROOT}`, { email: 'bob@adobe.com' });
    expect(access.status).toBe(200);
    expect(access.data.entries).toContain('bob@adobe.com');
  });

  it('refuses to share with a non-Adobe address', async () => {
    const state = fakeBackend([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
    const { status } = await call('POST', '/auth/share', { body: { path: ROOT, email: 'buyer@freshpet.com' } });
    expect(status).toBe(400);
    expect(state.writes).toBe(0);
  });

  it('refuses a caller without access to the account', async () => {
    const state = fakeBackend([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
    const { status } = await call('POST', '/auth/share', {
      email: 'eve@adobe.com', body: { path: ROOT, email: 'eve2@adobe.com' },
    });
    expect(status).toBe(403);
    expect(state.writes).toBe(0);
  });

  it('refuses a cross-site request', async () => {
    const state = fakeBackend([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
    const { status } = await call('POST', '/auth/share', {
      body: { path: ROOT, email: 'bob@adobe.com' }, headers: { Origin: 'https://evil.example' },
    });
    expect(status).toBe(400);
    expect(state.writes).toBe(0);
  });

  it('creates an account row seeded from the catch-all when none exists, so access never narrows', async () => {
    const state = fakeBackend([{ url: '/accounts**', 'cug-required': 'true', 'cug-groups': 'adobe.com' }]);
    const { status } = await call('POST', '/auth/share', { body: { path: ROOT, email: 'bob@adobe.com' } });
    expect(status).toBe(200);
    expect(state.rows[1]).toEqual({ url: `${ROOT}**`, 'cug-required': 'true', 'cug-groups': 'adobe.com, bob@adobe.com' });
  });

  it('retries when a concurrent writer overwrites the sheet', async () => {
    const state = fakeBackend([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }]);
    state.intercept = (s) => {
      if (s.writes === 1) {
        // DIH saves a new account right after us, from its stale copy.
        s.rows = [{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' }, { url: '/accounts/n/new**', 'cug-groups': 'new.com' }];
      }
    };
    const { status } = await call('POST', '/auth/share', { body: { path: ROOT, email: 'bob@adobe.com' } });
    expect(status).toBe(200);
    expect(state.writes).toBe(2);
    expect(state.rows.map((r) => r['cug-groups'])).toEqual(['jane@adobe.com, bob@adobe.com', 'new.com']);
  });

  it('removes an email but never the last entry', async () => {
    const state = fakeBackend([{ url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com, bob@adobe.com' }]);
    let res = await call('DELETE', '/auth/share', { body: { path: ROOT, email: 'bob@adobe.com' } });
    expect(res.status).toBe(200);
    expect(state.rows[0]['cug-groups']).toBe('jane@adobe.com');

    res = await call('DELETE', '/auth/share', { body: { path: ROOT, email: 'jane@adobe.com' } });
    expect(res.status).toBe(409);
    expect(state.rows[0]['cug-groups']).toBe('jane@adobe.com');
  });

  it('lets only admins remove a domain entry', async () => {
    const state = fakeBackend([
      { url: '/admins', 'cug-groups': 'boss@adobe.com' },
      { url: '/accounts/f/freshpet**', 'cug-groups': 'adobe.com, jane@adobe.com' },
    ]);
    let res = await call('DELETE', '/auth/share', { body: { path: ROOT, email: 'adobe.com' } });
    expect(res.status).toBe(403);

    res = await call('DELETE', '/auth/share', { email: 'boss@adobe.com', body: { path: ROOT, email: 'adobe.com' } });
    expect(res.status).toBe(200);
    expect(state.rows[1]['cug-groups']).toBe('jane@adobe.com');
  });

  it('lists accounts, revealing entries only where the caller has access', async () => {
    fakeBackend([
      { url: '/accounts**', 'cug-groups': 'adobe.com' },
      { url: '/accounts/f/freshpet**', 'cug-groups': 'jane@adobe.com' },
      { url: '/accounts/s/sky/**', 'cug-groups': 'bob@adobe.com' },
      { url: '/accounts/s/sky/private/**', 'cug-groups': 'bob@adobe.com' },
    ]);
    const { status, data } = await call('GET', '/auth/accounts');
    expect(status).toBe(200);
    expect(data.admin).toBe(false);
    expect(data.defaultAccess).toBe(true);
    expect(data.data).toEqual(expect.arrayContaining([
      { url: '/accounts/f/freshpet/', access: true, 'cug-groups': 'jane@adobe.com' },
      { url: '/accounts/s/sky/', access: false },
    ]));
    expect(data.data).toHaveLength(2);
  });
});

describe('account index filtering', () => {
  const sheet = [
    { url: '/admins', 'cug-groups': 'boss@adobe.com' },
    { url: '/accounts**', 'cug-groups': 'adobe.com' },
    { url: '/accounts/0-0-demo-1**', 'cug-groups': 'buergi@adobe.com' },
    { url: '/accounts/0-0-demo-2**', 'cug-groups': 'terinmez@adobe.com' },
  ];
  const index = [
    { path: '/accounts/0-0-demo-1/' },
    { path: '/accounts/0-0-demo-1/test/' },
    { path: '/accounts/0-0-demo-2/' },
    { path: '/accounts/s/sky/' },
  ];
  let env;

  beforeEach(() => {
    vi.unstubAllGlobals();
    resetCugSheetCache();
    env = createMockEnv();
    vi.stubGlobal('fetch', vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/closed-user-groups.json')) return Response.json({ total: sheet.length, data: sheet });
      if (url.includes('/accounts/query-index.json')) {
        return Response.json({ total: index.length, data: index }, {
          headers: { 'x-aem-cug-required': 'true', 'x-aem-cug-groups': 'adobe.com' },
        });
      }
      return new Response('not found', { status: 404 });
    }));
  });

  async function paths(email) {
    const token = await createSession(env, { email, groups: ['adobe.com'] });
    const resp = await worker.fetch(new Request('https://mysite.com/accounts/query-index.json', {
      headers: { Cookie: `auth_token=${token}` },
    }), env);
    expect(resp.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await resp.json();
    expect(body.total).toBe(body.data.length);
    return body.data.map((row) => row.path);
  }

  it('lists only the accounts a user can open', async () => {
    expect(await paths('buergi@adobe.com')).toEqual([
      '/accounts/0-0-demo-1/', '/accounts/0-0-demo-1/test/', '/accounts/s/sky/',
    ]);
    expect(await paths('terinmez@adobe.com')).toEqual(['/accounts/0-0-demo-2/', '/accounts/s/sky/']);
  });

  it('lists every account to admins', async () => {
    expect(await paths('boss@adobe.com')).toHaveLength(4);
  });
});
