import { expect } from '@esm-bundle/chai';
import init from '../../blocks/readiness-paths/readiness-paths.js';

describe('readiness-paths', () => {
  let block;
  let jump;

  beforeEach(() => {
    block = document.createElement('div');
    block.className = 'readiness-paths';
    block.innerHTML = '<div><div><h3 id="test-sales-play">Sales play</h3><p>Description</p></div><div><p><a href="/login">Sign in</a></p></div></div>';
    document.body.append(block);
    jump = document.createElement('a');
    jump.href = '#test-sales-play';
    document.body.append(jump);
  });

  afterEach(() => {
    block.remove();
    jump.remove();
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('preserves authored nodes and toggles the content linked by aria-controls', () => {
    const heading = block.querySelector('h3');
    const description = block.querySelector('p');
    const link = block.querySelector('a');
    init(block);
    const button = heading.querySelector('button');
    const content = document.getElementById(button.getAttribute('aria-controls'));
    expect(block.querySelector('h3')).to.equal(heading);
    expect(block.querySelector('p')).to.equal(description);
    expect(content.querySelector('a')).to.equal(link);
    expect(content.hidden).to.equal(true);
    button.click();
    expect(button.getAttribute('aria-expanded')).to.equal('true');
    expect(content.hidden).to.equal(false);
    button.click();
    expect(content.hidden).to.equal(true);
  });

  it('reveals an initial fragment target and subsequent fragment navigation', () => {
    window.history.replaceState(null, '', '#test-sales-play');
    init(block);
    const button = block.querySelector('button');
    expect(button.getAttribute('aria-expanded')).to.equal('true');
    button.click();
    window.dispatchEvent(new Event('hashchange'));
    expect(button.getAttribute('aria-expanded')).to.equal('true');
  });

  it('assigns different controlled IDs to separate block instances', () => {
    const other = block.cloneNode(true);
    init(block);
    init(other);
    expect(block.querySelector('button').getAttribute('aria-controls'))
      .not.to.equal(other.querySelector('button').getAttribute('aria-controls'));
  });

  it('reopens a collapsed path when its already-current fragment link is clicked', () => {
    window.history.replaceState(null, '', '#test-sales-play');
    init(block);
    const button = block.querySelector('button');
    button.click();
    expect(button.getAttribute('aria-expanded')).to.equal('false');
    jump.click();
    expect(button.getAttribute('aria-expanded')).to.equal('true');
  });
});
