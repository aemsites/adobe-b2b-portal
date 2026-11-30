import { expect } from '@esm-bundle/chai';
import firstNameOf, { firstNameFromEmail } from '../../scripts/utils/first-name.js';
import { parseDate, isNew } from '../../blocks/whats-new/whats-new.js';
import { readRecentAccounts } from '../../blocks/recent-accounts/recent-accounts.js';
import { promptUrl } from '../../blocks/fluffyjaws/fluffyjaws.js';

describe('firstNameFromEmail', () => {
  it('capitalizes the first segment of the local part', () => {
    expect(firstNameFromEmail('jane.doe@adobe.com')).to.equal('Jane');
    expect(firstNameFromEmail('MAX_mustermann@adobe.com')).to.equal('Max');
  });

  it('returns empty for missing or id-like emails', () => {
    expect(firstNameFromEmail(undefined)).to.equal('');
    expect(firstNameFromEmail('u12345@adobe.com')).to.equal('');
    expect(firstNameFromEmail('buergi@adobe.com')).to.equal('');
  });
});

describe('firstNameOf', () => {
  it('prefers firstName, then a real name, never the bare email', () => {
    expect(firstNameOf({ firstName: 'Martin', name: 'Martin Buergi' })).to.equal('Martin');
    expect(firstNameOf({ name: 'Martin Buergi', email: 'buergi@adobe.com' })).to.equal('Martin');
    expect(firstNameOf({ name: 'buergi@adobe.com', email: 'buergi@adobe.com' })).to.equal('');
  });
});

describe('whats-new: isNew', () => {
  const now = Date.UTC(2026, 10, 29);

  it('marks items after the last visit as new', () => {
    const lastSeen = Date.UTC(2026, 10, 20);
    expect(isNew(parseDate('2026-11-26'), lastSeen, now)).to.equal(true);
    expect(isNew(parseDate('2026-11-10'), lastSeen, now)).to.equal(false);
  });

  it('on a first visit, only the last 30 days count', () => {
    expect(isNew(parseDate('2026-11-10'), null, now)).to.equal(true);
    expect(isNew(parseDate('2026-10-15'), null, now)).to.equal(false);
  });

  it('never marks unparseable dates as new', () => {
    expect(parseDate('Nov 26')).to.equal(null);
    expect(isNew(parseDate('Nov 26'), null, now)).to.equal(false);
  });
});

describe('recent-accounts: readRecentAccounts', () => {
  const fake = (value) => ({ getItem: () => value });

  it('keeps valid same-site entries, capped at 6', () => {
    const list = Array.from({ length: 8 }, (_, i) => ({ company: `C${i}`, folder: `/accounts/c/c${i}/` }));
    expect(readRecentAccounts(fake(JSON.stringify(list)))).to.have.length(6);
  });

  it('drops entries without a name or with an off-site folder', () => {
    const list = [{ company: 'Ok', folder: '/accounts/o/ok/' }, { folder: '/x/' }, { company: 'Bad', folder: 'https://evil.example/' }, { company: 'Evil', folder: '//evil.com/' }];
    expect(readRecentAccounts(fake(JSON.stringify(list)))).to.deep.equal([list[0]]);
  });

  it('returns [] for corrupt storage', () => {
    expect(readRecentAccounts(fake('{nope'))).to.deep.equal([]);
  });
});

describe('promptUrl', () => {
  it('builds a FluffyJaws link with %20-encoded spaces, dropping any existing query', () => {
    expect(promptUrl('https://fluffyjaws.adobe.com/fp/brand-experiences?prompt=old', ' Prep me for [company], now? '))
      .to.equal('https://fluffyjaws.adobe.com/fp/brand-experiences?prompt=Prep%20me%20for%20%5Bcompany%5D%2C%20now%3F');
  });
});
