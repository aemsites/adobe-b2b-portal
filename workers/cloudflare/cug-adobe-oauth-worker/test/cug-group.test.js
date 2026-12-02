import { describe, it, expect } from 'vitest';
import {
  accountRootFor, isAllowedLoginEmail, matchesCugGroup, parseCugEntries,
} from '../src/cug-group.js';

describe('cug-group', () => {
  it('matches an email entry exactly and a domain entry by domain', () => {
    expect(matchesCugGroup('Jane@Adobe.com', 'jane@adobe.com')).toBe(true);
    expect(matchesCugGroup('jane@adobe.com', 'bob@adobe.com')).toBe(false);
    expect(matchesCugGroup('adobe.com', 'bob@adobe.com')).toBe(true);
    expect(matchesCugGroup('adobe.com', 'bob@sub.adobe.com')).toBe(false);
    expect(matchesCugGroup('adobe.com', 'adobe.com')).toBe(false);
  });

  it('parses comma and newline separated cells', () => {
    expect(parseCugEntries('a.com, B@a.com\nb.com,,a.com')).toEqual(['a.com', 'b@a.com', 'b.com']);
  });

  it('allows only adobe.com logins by default', () => {
    expect(isAllowedLoginEmail('jane@adobe.com', {})).toBe(true);
    expect(isAllowedLoginEmail('tim@apple.com', {})).toBe(false);
    expect(isAllowedLoginEmail('tim@apple.com', { ALLOWED_LOGIN_DOMAINS: 'adobe.com, apple.com' })).toBe(true);
  });

  it('finds the account root for any path in an account', () => {
    expect(accountRootFor('/accounts/s/sky/insights/x/')).toBe('/accounts/s/sky/');
    expect(accountRootFor('/accounts/0-9/3m/')).toBe('/accounts/0-9/3m/');
    expect(accountRootFor('/accounts/acme/page')).toBe('/accounts/acme/');
    expect(accountRootFor('/accounts/s/')).toBe('');
    expect(accountRootFor('/members/x/')).toBe('');
  });
});
