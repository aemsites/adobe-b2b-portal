import { expect } from '@esm-bundle/chai';
import {
  accountRoot,
  buildAccounts,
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

  it('builds an email field, a send button and a copy button', () => {
    const form = buildShareForm('/customers/a/acme/');
    expect(form.querySelector('.cp-share-input')).to.exist;
    expect(form.querySelector('.cp-share-send')).to.exist;
    expect(form.querySelector('.cp-share-copy')).to.exist;
  });

  it('returns null when the company has no folder', () => {
    expect(buildShareSection({ Company: 'Acme' })).to.equal(null);
  });
});
