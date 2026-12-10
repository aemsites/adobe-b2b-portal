import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import initHeader from '../../blocks/account-header/account-header.js';
import initOpportunity from '../../blocks/account-opportunity/account-opportunity.js';
import initFiles from '../../blocks/file-list/file-list.js';

describe('account briefing', () => {
  let block;

  beforeEach(() => {
    block = document.createElement('div');
    document.body.append(block);
  });

  afterEach(() => {
    block.remove();
    sinon.restore();
  });

  it('preserves the account heading, optional logo and record links, omitting empty fields', () => {
    block.innerHTML = `<div><div><img alt="Account logo"></div><div><h1>Account</h1><p>Context</p></div></div>
      <div><div>Owner</div><div></div></div>
      <div><div>Record</div><div><p><a href="/record">CRM record</a></p></div></div>`;
    const heading = block.querySelector('h1');
    const logo = block.querySelector('img');
    const link = block.querySelector('a');
    initHeader(block);
    expect(block.querySelector('h1')).to.equal(heading);
    expect(block.querySelector('.ah-logo img')).to.equal(logo);
    expect(block.querySelector('dd a')).to.equal(link);
    expect([...block.querySelectorAll('dt')].map((el) => el.textContent)).to.deep.equal(['Record']);
  });

  it('renders a minimal header without requiring a logo or metadata', () => {
    block.innerHTML = '<div><div><h1>Account</h1></div></div>';
    initHeader(block);
    expect(block.querySelector('h1').textContent).to.equal('Account');
    expect(block.querySelector('.ah-logo, dl')).to.equal(null);
  });

  it('keeps opportunity evidence, hypotheses and their source links distinct', () => {
    block.innerHTML = `<div><div><h2>Opportunity</h2><p>Summary</p></div></div>
      <div><div>Observed evidence</div><div><p><a href="/report">Dated report</a></p></div></div>
      <div><div>Sales hypothesis</div><div><p>To validate</p></div></div>
      <div><div>Optional field</div></div>`;
    const source = block.querySelector('a');
    initOpportunity(block);
    expect(block.querySelector('.ao-summary h2').textContent).to.equal('Opportunity');
    expect([...block.querySelectorAll('dt')].map((el) => el.textContent))
      .to.deep.equal(['Observed evidence', 'Sales hypothesis']);
    expect(block.querySelector('dd a')).to.equal(source);
    expect(block.querySelectorAll('dd')[1].textContent).to.equal('To validate');
  });

  function fileRows() {
    block.innerHTML = `<div><div>File</div><div>Description</div><div>Date</div><div>Sharing</div></div>
      <div><div><a href="/a.pdf">Account plan</a></div><div>Plan</div><div>2026-12-01</div><div>Internal</div></div>
      <div><div><a href="/b.pdf">Approved brief</a></div><div>Brief</div><div>2026-12-02</div><div>Customer-shareable</div></div>
      <div><div><a href="/c.pdf">Draft</a></div><div>Review required</div><div>2026-12-03</div><div>Public?</div></div>
      <div><div><a href="/d.pdf">Unreviewed</a></div><div>No label</div><div></div><div></div></div>`;
  }

  it('shows explicit document classifications without approving missing or unknown labels', async () => {
    block.className = 'file-list account-documents';
    fileRows();
    await initFiles(block);
    expect(block.querySelectorAll('th').length).to.equal(4);
    expect([...block.querySelectorAll('.fl-cell-sharing')].map((el) => el.textContent))
      .to.deep.equal(['Not classified', 'Customer-shareable', 'Internal', 'Not classified']);
    expect(block.querySelector('.fl-table-wrapper').getAttribute('role')).to.equal('region');
    expect(block.querySelector('th[aria-sort="descending"]').textContent).to.equal('Uploaded');

    block.querySelector('th button').click();
    expect(block.querySelector('tbody a').textContent).to.equal('Account plan');
    expect(block.querySelector('th').getAttribute('aria-sort')).to.equal('ascending');
    expect(document.activeElement).to.equal(block.querySelector('th button'));
  });

  it('leaves existing file lists in the original three-column mode', async () => {
    block.className = 'file-list';
    fileRows();
    await initFiles(block);
    expect(block.querySelectorAll('th').length).to.equal(3);
    expect(block.querySelector('.fl-cell-sharing, th button')).to.equal(null);
    expect(block.querySelector('tbody a').textContent).to.equal('Draft');
  });

  it('shows an empty state for an account without documents', async () => {
    block.className = 'file-list account-documents';
    block.innerHTML = '<div><div>File</div></div>';
    await initFiles(block);
    expect(block.querySelector('.fl-empty').textContent).to.include('No documents');
  });

  it('reports incomplete document rows rather than linking to the current page', async () => {
    block.className = 'file-list account-documents';
    block.innerHTML = '<div><div>File</div></div><div><div>Missing document link</div></div>';
    await initFiles(block);
    expect(block.querySelector('.fl-error').textContent).to.include('missing a title or link');
    expect(block.querySelector('.fl-empty')).to.equal(null);
    expect(block.querySelector('a')).to.equal(null);
  });

  it('reads sharing labels from the existing sheet content model', async () => {
    block.className = 'file-list account-documents';
    block.innerHTML = '<div><div><a href="/account/files.json">Documents</a></div></div>';
    sinon.stub(window, 'fetch').resolves(new Response(JSON.stringify({
      data: [
        { name: 'Plan', path: 'plan.pdf', sharing: 'INTERNAL' },
        { name: 'Brief', path: 'brief.pdf' },
        { name: 'Incomplete document' },
      ],
    }), { status: 200 }));
    await initFiles(block);
    expect([...block.querySelectorAll('.fl-cell-sharing')].map((el) => el.textContent))
      .to.deep.equal(['Internal', 'Not classified']);
    expect(block.querySelector('tbody a').getAttribute('href')).to.include('/account/plan.pdf');
    expect(block.querySelector('.fl-error').textContent).to.include('missing a title or link');
  });

  it('surfaces document fetch failures instead of showing an empty success state', async () => {
    block.className = 'file-list account-documents';
    block.innerHTML = '<div><div><a href="/account/files.json">Documents</a></div></div>';
    sinon.stub(window, 'fetch').resolves(new Response('', { status: 403 }));
    await initFiles(block);
    expect(block.querySelector('.fl-error').textContent).to.equal('Unable to load file list.');
    expect(block.querySelector('.fl-empty, table')).to.equal(null);
  });
});
