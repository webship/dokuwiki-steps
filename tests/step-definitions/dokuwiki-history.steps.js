'use strict';

// History step definitions: the old revisions of a page (by their summaries), a minor change, an old revision shown
// and restored, the comparison of two revisions (side by side or inline) and the lines it shows added and removed, and
// the recent changes of the wiki.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/** The revisions listed on the history page: their timestamp, summary, account and whether minor. */
async function revisions(page) {
  return page.locator('#page__revisions li, form.changes li').evaluateAll((lis) => lis.map((li) => ({
    rev: (li.querySelector('input[type="checkbox"]') || {}).value || '',
    summary: ((li.querySelector('.sum') || {}).innerText || '').replace(/^\s*[–-]\s*/, '').trim(),
    user: ((li.querySelector('.user bdi, .user') || {}).innerText || '').trim().split(/\s+/)[0] || '',
    minor: li.classList.contains('minor'),
    current: /\(current\)/.test(li.innerText),
  })));
}

/** The revision of the history with this summary (the newest such), or a failure that lists the summaries. */
async function revisionBySummary(page, summary) {
  const all = await revisions(page);
  const found = all.find((r) => r.summary === summary);
  if (!found) throw h.failure(page, `The history has no revision "${summary}"; it has: ${all.map((r) => `"${r.summary}"`).join(', ') || 'none'}.`, { hint: 'A revision is named by its edit summary; open the history first: When I open the history of the page "…".' });
  return found;
}

/**
 * Open the old revisions (the history) of a page.
 *
 * Example #1: When I open the history of the page "projects:alpha"
 * Example #2: When we open the history of the page "sandbox:history"
 * Example #3: And I open the history of the page "start"
 * Example #4: When I open the history of the page "sandbox:note"
 * Example #5: When open the history of the page "projects:beta"
 *
 */
When(/^(I |we )*open the history of the page "([^"]*)"$/, async function (pronounCase, id) {
  this.dwPage = h.cleanId(id);
  await h.go(this.page, h.pageUrl(this, this.dwPage, { do: 'revisions' }));
});

/**
 * The history lists a revision with this summary (and by this account), or does not.
 *
 * Example #1: Then the history should list the revision "Added the schedule"
 * Example #2: Then the history should list the revision "First draft" by "editor"
 * Example #3: And the history should not list the revision "Spam"
 * Example #4: Then the history should list the revision "Moved the start and added the team" by "administrator"
 * Example #5: * the history should list the revision "First note" by "editor"
 *
 * Fails with: The history has no revision "Second draft"; it has: "Moved the start and added the team", "Added the schedule", "First draft".
 * Hint: A revision is named by its edit summary; open the history first: When I open the history of the page "…".
 */
Then(/^the history should( not)* list the revision "([^"]*)"(?: by "([^"]*)")?$/, async function (not, summary, by) {
  const page = this.page;
  const all = await revisions(page);
  const found = all.find((r) => r.summary === summary && (!by || r.user === by));
  if (Boolean(not) === Boolean(found)) {
    if (not) throw h.failure(page, `The history lists the revision "${summary}"${by ? ` by "${by}"` : ''}.`, { hint: 'A revision is named by its edit summary.' });
    await revisionBySummary(page, summary);
    throw h.failure(page, `The revision "${summary}" is not by "${by}".`, { hint: 'The history names the account of each revision.' });
  }
});

/**
 * The history lists this many revisions (the current one among them).
 *
 * Example #1: Then the history should list 3 revisions
 * Example #2: Then the history should list 1 revision
 * Example #3: And the history should list 2 revisions
 * Example #4: Then the history should list 3 revisions
 * Example #5: * the history should list 2 revisions
 *
 * Fails with: The history lists 3 revisions, not 4.
 * Hint: Saving a text that did not change makes no revision.
 */
Then(/^the history should list (\d+) revisions?$/, async function (count) {
  const all = await revisions(this.page);
  if (all.length !== Number(count)) throw h.failure(this.page, `The history lists ${all.length} revision${all.length === 1 ? '' : 's'}, not ${count}.`, { hint: 'Saving a text that did not change makes no revision.' });
});

/**
 * The newest revision of the history (the current text) is the one with this summary: what a scenario saved last, or
 * what it did not replace (a save with no change makes no revision).
 *
 * Example #1: Then the newest revision should be "Only version"
 * Example #2: Then the newest revision should be "Moved the start and added the team"
 * Example #3: And the newest revision should be "Fixed a typo"
 * Example #4: Then the newest revision should be "Second version"
 * Example #5: * the newest revision should be "First note"
 *
 * Fails with: The newest revision is "Moved the start and added the team", not "Added the schedule".
 * Hint: Saving a text that did not change makes no revision.
 */
Then(/^the newest revision should be "([^"]*)"$/, async function (summary) {
  const all = await revisions(this.page);
  const newest = all[0] ? all[0].summary : '';
  if (newest !== summary) throw h.failure(this.page, `The newest revision is "${newest || 'none'}", not "${summary}".`, { hint: 'Saving a text that did not change makes no revision.' });
});

/**
 * The revision with this summary is marked as a minor change in the history, or is not.
 *
 * Example #1: Then the revision "Fixed a typo" should be a minor change
 * Example #2: Then the revision "First note" should not be a minor change
 * Example #3: And the revision "Fixed a typo" should be a minor change
 * Example #4: Then the revision "Added the schedule" should not be a minor change
 * Example #5: * the revision "Second version" should be a minor change
 *
 * Fails with: The revision "First note" is not marked as a minor change.
 * Hint: Tick "Minor Changes" when saving: When I save the page as a minor edit.
 */
Then(/^the revision "([^"]*)" should( not)* be a minor change$/, async function (summary, not) {
  const found = await revisionBySummary(this.page, summary);
  if (Boolean(not) === found.minor) throw h.failure(this.page, `The revision "${summary}" is ${found.minor ? '' : 'not '}marked as a minor change.`, { hint: 'Tick "Minor Changes" when saving: When I save the page as a minor edit.' });
});

/**
 * Compare two revisions of the history, by their summaries: tick both, then "Show differences between selected
 * revisions".
 *
 * Example #1: When I compare the revisions "First draft" and "Added the schedule"
 * Example #2: When we compare the revisions "Added the schedule" and "Moved the start and added the team"
 * Example #3: And I compare the revisions "First version" and "Second version"
 * Example #4: When I compare the revisions "First draft" and "Moved the start and added the team"
 * Example #5: When compare the revisions "First note" and "Fixed a typo"
 *
 */
When(/^(I |we )*compare the revisions "([^"]*)" and "([^"]*)"$/, async function (pronounCase, first, second) {
  const page = this.page;
  for (const summary of [first, second]) {
    await revisionBySummary(page, summary);
    await page.locator('#page__revisions li').filter({ has: page.locator('.sum', { hasText: summary }) }).first().locator('input[type="checkbox"]').check();
  }
  const button = page.locator('#page__revisions button[name="do[diff]"]');
  await button.waitFor({ state: 'visible', timeout: h.WAIT.element });
  await page.waitForFunction(() => { const b = document.querySelector('#page__revisions button[name="do[diff]"]'); return b && !b.disabled; }, null, { timeout: h.WAIT.element });
  await h.clickAndSettle(page, button);
});

/**
 * Compare a revision (by its summary) with the current text: its "Show differences to current revisions" link.
 *
 * Example #1: When I compare the revision "First draft" with the current one
 * Example #2: When we compare the revision "Added the schedule" with the current one
 * Example #3: And I compare the revision "First version" with the current one
 * Example #4: When I compare the revision "First note" with the current one
 * Example #5: When compare the revision "First draft" with the current one
 *
 */
When(/^(I |we )*compare the revision "([^"]*)" with the current one$/, async function (pronounCase, summary) {
  const page = this.page;
  const found = await revisionBySummary(page, summary);
  await h.go(page, h.pageUrl(this, this.dwPage, { rev: found.rev, do: 'diff' }));
});

/**
 * Switch the comparison between side by side and inline (the "View differences" choice).
 *
 * Example #1: When I show the differences inline
 * Example #2: When I show the differences side by side
 * Example #3: And we show the differences inline
 * Example #4: When we show the differences side by side
 * Example #5: * I show the differences inline
 *
 */
When(/^(?:I|we) show the differences (inline|side by side)$/, async function (how) {
  const page = this.page;
  const select = page.locator('.diffoptions select[name="difftype"]');
  await select.waitFor({ state: 'visible', timeout: h.WAIT.element });
  await Promise.all([page.waitForLoadState('domcontentloaded').catch(() => {}), page.waitForEvent('framenavigated').catch(() => {}), select.selectOption(how === 'inline' ? 'inline' : 'sidebyside')]);
  await page.waitForFunction((cls) => { const t = document.querySelector('table.diff'); return t && t.classList.contains(cls); }, how === 'inline' ? 'diff_inline' : 'diff_sidebyside', { timeout: h.WAIT.page });
  await h.settle(page);
});

/**
 * The comparison shows this line added or removed (a whole line, or a piece of it).
 *
 * Example #1: Then the changes should show "The work starts in spring." added
 * Example #2: Then the changes should show "The work starts in spring." removed
 * Example #3: And the changes should show "===== Schedule =====" added
 * Example #4: Then the changes should show "Second version." added
 * Example #5: * the changes should show "First version." removed
 *
 * Fails with: The comparison does not show "in winter" added; it shows added: "", "===== Schedule =====", "The work starts in spring."
 * Hint: Compare two revisions first: When I compare the revisions "…" and "…".
 */
Then(/^the changes should show "([^"]*)" (added|removed)$/, async function (expected, how) {
  const page = this.page;
  if (!(await page.locator('table.diff').count())) throw h.failure(page, 'The page shows no comparison.', { hint: 'Compare two revisions first: When I compare the revisions "…" and "…".' });
  const fold = (t) => t.replace(/\s+/g, ' ').trim();
  const cells = (await page.locator(`table.diff td.${how === 'added' ? 'diff-addedline' : 'diff-deletedline'}`).allInnerTexts()).map(fold);
  if (!cells.some((c) => c.includes(fold(expected)))) {
    throw h.failure(page, `The comparison does not show "${expected}" ${how}; it shows ${how}: ${cells.map((c) => `"${c}"`).join(', ') || 'nothing'}`, { hint: 'Compare two revisions first: When I compare the revisions "…" and "…".' });
  }
});

/**
 * The comparison names these two revisions (by their summaries) at the head of its two sides.
 *
 * Example #1: Then the comparison should be between "First draft" and "Added the schedule"
 * Example #2: Then the comparison should be between "Added the schedule" and "Moved the start and added the team"
 * Example #3: And the comparison should be between "First version" and "Second version"
 * Example #4: Then the comparison should be between "First draft" and "Moved the start and added the team"
 * Example #5: * the comparison should be between "First note" and "Fixed a typo"
 *
 * Fails with: The comparison is between "First draft" and "Added the schedule", not "First draft" and "Second draft".
 * Hint: The head of each side names the revision's date, summary and account.
 */
Then(/^the comparison should be between "([^"]*)" and "([^"]*)"$/, async function (first, second) {
  const page = this.page;
  const heads = await page.locator('table.diff th .sum').allInnerTexts();
  const sums = heads.map((t) => t.replace(/^\s*[–-]\s*/, '').trim());
  if (sums[0] !== first || sums[1] !== second) throw h.failure(page, `The comparison is between ${sums.map((s) => `"${s}"`).join(' and ') || 'nothing'}, not "${first}" and "${second}".`, { hint: 'The head of each side names the revision\'s date, summary and account.' });
});

/**
 * Open an old revision of the page, by its summary in the history.
 *
 * Example #1: When I open the revision "First draft"
 * Example #2: When we open the revision "Added the schedule"
 * Example #3: And I open the revision "First version"
 * Example #4: When I open the revision "First note"
 * Example #5: When open the revision "First draft"
 *
 */
When(/^(I |we )*open the revision "([^"]*)"$/, async function (pronounCase, summary) {
  const page = this.page;
  const found = await revisionBySummary(page, summary);
  await h.go(page, h.pageUrl(this, this.dwPage, { rev: found.rev }));
});

/**
 * The page shows an old revision: the wiki says "This is an old revision of the document!".
 *
 * Example #1: Then I should see an old revision of the page
 * Example #2: Then we should see an old revision of the page
 * Example #3: And I should see an old revision of the page
 * Example #4: Then I should not see an old revision of the page
 * Example #5: * we should not see an old revision of the page
 *
 * Fails with: The page shows its current text, not an old revision.
 * Hint: Open one first: When I open the revision "…".
 */
Then(/^(?:I|we) should( not)* see an old revision of the page$/, async function (not) {
  const page = this.page;
  const old = /This is an old revision of the document/i.test(await h.content(page));
  if (Boolean(not) === old) throw h.failure(page, not ? 'The page shows an old revision.' : 'The page shows its current text, not an old revision.', { hint: 'Open one first: When I open the revision "…".' });
});

/**
 * Restore the old revision shown (the "Restore" page tool), accepting the wiki's question "Really restore this
 * version?": it becomes the current text, a new revision. The page is noted first and put back when the scenario ends.
 *
 * Example #1: When I restore this revision
 * Example #2: When we restore this revision
 * Example #3: And I restore this revision
 * Example #4: Then I restore this revision
 * Example #5: * we restore this revision
 *
 * Fails with: The page tools offer no "Restore": the page shown is not an old revision the account may restore.
 * Hint: Open an old revision first, as an account that may edit the page.
 */
When(/^(?:I|we) restore this revision$/, async function () {
  const page = this.page;
  const restore = page.locator('#dokuwiki__pagetools a[href*="do=revert"], a.action.revert').first();
  if (!(await restore.isVisible().catch(() => false))) throw h.failure(page, 'The page tools offer no "Restore": the page shown is not an old revision the account may restore.', { hint: 'Open an old revision first, as an account that may edit the page.' });
  const id = await page.evaluate(() => window.JSINFO.id);
  await h.notePage(this, id);
  page.once('dialog', (d) => d.accept().catch(() => {}));
  await h.clickAndSettle(page, restore);
});

/**
 * Open the recent changes of the wiki, of pages, of media files or of both (the default).
 *
 * Example #1: When I open the recent changes
 * Example #2: When I open the recent changes of pages
 * Example #3: And we open the recent changes of media files
 * Example #4: When I open the recent changes of pages and media files
 * Example #5: When open the recent changes
 *
 */
When(/^(I |we )*open the recent changes(?: of (pages|media files|pages and media files))?$/, async function (pronounCase, which) {
  const show = { pages: 'pages', 'media files': 'mediafiles', 'pages and media files': 'both' }[which || 'pages and media files'];
  await h.go(this.page, h.pageUrl(this, 'start', { do: 'recent', show_changes: show }));
});

/**
 * The recent changes list a change of this page or media file (by its id), with this summary and by this account if
 * given, or do not.
 *
 * Example #1: Then the recent changes should show a change to "sandbox:note"
 * Example #2: Then the recent changes should show a change to "sandbox:note" with the summary "First note" by "editor"
 * Example #3: And the recent changes should not show a change to "private:plans"
 * Example #4: Then the recent changes should show a change to "sandbox:upload-test.png" by "editor"
 * Example #5: * the recent changes should show a change to "projects:alpha" with the summary "Moved the start and added the team"
 *
 * Fails with: The recent changes show no change to "sandbox:note" with the summary "First note"; they show: projects:alpha "Moved the start and added the team" (administrator), …
 * Hint: Open them first: When I open the recent changes. They list only what the account may read.
 */
Then(/^the recent changes should( not)* show a change to "([^"]*)"(?: with the summary "([^"]*)")?(?: by "([^"]*)")?$/, async function (not, id, summary, by) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const changes = await page.locator('#dw__recent li').evaluateAll((lis) => lis.map((li) => {
    const link = [...li.querySelectorAll('a.wikilink1, a.wikilink2')].pop();
    return {
      id: link ? (link.getAttribute('data-wiki-id') || link.innerText).trim() : '',
      summary: ((li.querySelector('.sum') || {}).innerText || '').replace(/^\s*[–-]\s*/, '').trim(),
      user: ((li.querySelector('.user bdi') || li.querySelector('.user') || {}).innerText || '').trim().split(/\s+/)[0] || '',
    };
  }));
  const found = changes.find((c) => c.id === wanted && (summary == null || c.summary === summary) && (!by || c.user === by));
  if (Boolean(not) === Boolean(found)) {
    const said = `"${wanted}"${summary != null ? ` with the summary "${summary}"` : ''}${by ? ` by "${by}"` : ''}`;
    throw h.failure(page, not ? `The recent changes show a change to ${said}.` : `The recent changes show no change to ${said}; they show: ${changes.slice(0, 5).map((c) => `${c.id} "${c.summary}" (${c.user})`).join(', ') || 'nothing'}${changes.length > 5 ? ', …' : ''}`, { hint: 'Open them first: When I open the recent changes. They list only what the account may read.' });
  }
});
