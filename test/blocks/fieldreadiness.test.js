import { expect } from '@esm-bundle/chai';
import firstNameOf, { firstNameFromEmail } from '../../scripts/utils/first-name.js';
import { parseEntries, hasUnseen, readSeen } from '../../blocks/whats-new/whats-new.js';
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

describe('whats-new: parseEntries', () => {
  const root = document.createElement('div');
  root.innerHTML = `
    <div><h3 id="ask-fj">Ask FluffyJaws</h3><p><a href="/media/demo.mp4">/media/demo.mp4</a></p><p>Prompt field.</p></div>
    <div><h3>New Sales Plays!</h3><p>Two plays.</p></div>
    <div><p><a href="https://example.com/notes">Release notes</a></p></div>`;
  const { entries, footer } = parseEntries(root);

  it('reads one entry per headed section, with video and body', () => {
    expect(entries.map((e) => e.id)).to.deep.equal(['ask-fj', 'new-sales-plays']);
    expect(entries[0].videoSrc).to.equal('/media/demo.mp4');
    expect(entries[0].body.map((p) => p.textContent)).to.deep.equal(['Prompt field.']);
  });

  it('uses heading-less sections as footer links', () => {
    expect(footer.map((a) => a.textContent)).to.deep.equal(['Release notes']);
  });

  it('flags unseen entries', () => {
    expect(hasUnseen(entries, ['ask-fj'])).to.equal(true);
    expect(hasUnseen(entries, ['ask-fj', 'new-sales-plays'])).to.equal(false);
    expect(readSeen({ getItem: () => 'oops' })).to.deep.equal([]);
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
