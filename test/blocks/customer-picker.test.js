import { expect } from '@esm-bundle/chai';
import {
  accountRoot,
  buildAccounts,
  cugAccess,
  cugDomains,
  filterAccounts,
  paginate,
} from '../../blocks/customer-picker/account-catalog.js';
import { buildShareForm, buildShareSection, folderToDeepLink } from '../../blocks/customer-picker/share-form.js';

describe('customer-picker › accountRoot', () => {
  it('accepts top-level and letter-folder accounts', () => {
    expect(accountRoot('/accounts/0-0-demo-1/')).to.equal('/accounts/0-0-demo-1/');
    expect(accountRoot('/accounts/a/acme/index')).to.equal('/accounts/a/acme/');
    expect(accountRoot('/accounts/0-9/3m/')).to.equal('/accounts/0-9/3m/');
  });

  it('skips sub-pages and pages outside /accounts', () => {
    expect(accountRoot('/accounts/0-0-demo-1/test')).to.equal('');
    expect(accountRoot('/portal')).to.equal('');
  });
});

describe('customer-picker › buildAccounts', () => {
  const rows = [
    { path: '/accounts/0-0-demo-1/', title: 'index', lastModified: '100' },
    { path: '/accounts/0-0-demo-1/test', title: 'Test', lastModified: '300' },
    { path: '/accounts/a/acme/', title: 'Acme page', account: 'ACME Corp', description: 'Retail', lastModified: '200' },
    { path: '/accounts/b/beta/', title: 'Beta Inc', lastModified: '50' },
  ];
  const cug = [{ url: '/accounts/a/acme/**', 'cug-groups': 'acme.com, acme.de' }];

  it('builds one entry per account root with labels from metadata, title or slug', () => {
    const accounts = buildAccounts(rows, cug);
    expect(accounts.map((a) => a.Company)).to.deep.equal(['0 0 Demo 1', 'ACME Corp', 'Beta Inc']);
  });

  it('lets sub-pages bump the modified date only', () => {
    const [demo] = buildAccounts(rows, cug);
    expect(demo.Modified).to.equal(300);
    expect(demo.Folder).to.equal('/accounts/0-0-demo-1/');
  });

  it('attaches closed-user-group email domains', () => {
    expect(cugDomains(cug).get('/accounts/a/acme/')).to.deep.equal(['acme.com', 'acme.de']);
    expect(buildAccounts(rows, cug)[1].Domains).to.deep.equal(['acme.com', 'acme.de']);
  });

  it('marks accounts the viewer cannot open, defaulting to the catch-all', () => {
    const access = [
      { url: '/accounts/a/acme/', access: true, 'cug-groups': 'acme.com, jane@adobe.com' },
      { url: '/accounts/b/beta/', access: false },
    ];
    expect(cugAccess(access).get('/accounts/b/beta/')).to.equal(false);
    const accounts = buildAccounts(rows, access, false);
    expect(accounts.map((a) => a.Access)).to.deep.equal([false, true, false]);
    expect(accounts[1].Domains).to.deep.equal(['acme.com', 'jane@adobe.com']);
    expect(buildAccounts(rows, access)[0].Access).to.equal(true);
  });

  it('searches name and domains, sorted by name', () => {
    const accounts = buildAccounts(rows, cug);
    expect(filterAccounts(accounts, 'acme.de').map((a) => a.Company)).to.deep.equal(['ACME Corp']);
    expect(filterAccounts(accounts, '').map((a) => a.Company)).to.deep.equal(['0 0 Demo 1', 'ACME Corp', 'Beta Inc']);
  });

  it('clamps the page to the available range', () => {
    const page = paginate(new Array(30).fill({}), { page: 9, size: 25 });
    expect(page).to.include({ page: 2, pageCount: 2, total: 30 });
    expect(page.rows).to.have.length(5);
  });
});

describe('customer-picker › share-form', () => {
  it('strips the origin but keeps the trailing slash', () => {
    expect(folderToDeepLink('https://act.aem.now/customers/a/acme/')).to.equal('/customers/a/acme/');
  });

  it('passes a non-URL folder through untouched', () => {
    expect(folderToDeepLink('/customers/a/acme/')).to.equal('/customers/a/acme/');
  });

  describe('access manager', () => {
    let originalFetch;
    let calls;
    let canEdit;

    beforeEach(() => {
      canEdit = true;
      originalFetch = window.fetch;
      calls = [];
      window.fetch = async (url, init = {}) => {
        calls.push({ url, method: init.method, body: init.body && JSON.parse(init.body) });
        if (init.method === 'POST') {
          return new Response(JSON.stringify({ result: 'added', notified: true, entries: ['jane@adobe.com', 'bob@adobe.com'] }));
        }
        return new Response(JSON.stringify({ path: '/accounts/a/acme/', admin: false, canEdit, entries: ['acme.com', 'jane@adobe.com'] }));
      };
    });

    afterEach(() => { window.fetch = originalFetch; });

    const settle = () => new Promise((resolve) => { setTimeout(resolve, 0); });
    const waitFor = async (check) => {
      for (let i = 0; i < 50 && !check(); i += 1) {
        await settle();
      }
    };

    it('lists entries and lets non-admins remove emails only', async () => {
      const form = buildShareForm('/accounts/a/acme/');
      await waitFor(() => form.querySelector('.cp-access-entry'));
      expect(calls[0].url).to.equal('/auth/access?path=%2Faccounts%2Fa%2Facme%2F');
      const items = [...form.querySelectorAll('.cp-access-entry')];
      expect(items.map((li) => li.querySelector('span').textContent)).to.deep.equal(['Anyone @acme.com', 'jane@adobe.com']);
      expect(items[0].querySelector('.cp-access-remove')).to.equal(null);
      expect(items[1].querySelector('.cp-access-remove')).to.exist;
    });

    it('is read-only when the worker does not allow edits', async () => {
      canEdit = false;
      const form = buildShareForm('/accounts/a/acme/');
      await waitFor(() => form.querySelector('.cp-access-entry'));
      expect(form.querySelectorAll('.cp-access-entry')).to.have.length(2);
      expect(form.querySelector('.cp-access-remove')).to.equal(null);
      expect(form.querySelector('form').hidden).to.equal(true);
      expect(form.querySelector('.cp-share-notify').hidden).to.equal(true);
    });

    it('rejects non-Adobe emails locally and posts Adobe ones', async () => {
      const changes = [];
      const form = buildShareForm('/accounts/a/acme/', { onChange: (e) => changes.push(e) });
      document.body.append(form);
      await waitFor(() => changes.length);
      const input = form.querySelector('.cp-share-input');
      input.value = 'buyer@acme.com';
      form.querySelector('form').requestSubmit();
      await settle();
      expect(calls).to.have.length(1);
      expect(form.querySelector('.cp-share-status').dataset.kind).to.equal('error');

      input.value = 'Bob@Adobe.com';
      form.querySelector('form').requestSubmit();
      await waitFor(() => changes.length > 1);
      expect(calls[1]).to.deep.include({ url: '/auth/share', method: 'POST' });
      expect(calls[1].body).to.deep.equal({ path: '/accounts/a/acme/', email: 'bob@adobe.com', notify: true });
      expect(changes.at(-1)).to.deep.equal(['jane@adobe.com', 'bob@adobe.com']);
      form.remove();
    });
  });

  it('returns null when the company has no folder', () => {
    expect(buildShareSection({ Company: 'Acme' })).to.equal(null);
  });
});
