'use strict';

// Page step definitions: opening a page by its id, what it shows (its heading, text, sections, table of contents,
// links, namespace, last change), a page that does not exist, the page tools it offers, and the refusals of the access
// rules (a page that may not be read, a page that may only be read).

const { When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/**
 * Open a page of the wiki by its id (with its namespaces, as "projects:alpha"), and wait until it has settled.
 *
 * Example #1: When I open the page "projects:alpha"
 * Example #2: Given I am on the page "start"
 * Example #3: When we open the page "projects:start"
 * Example #4: And we are on the page "wiki:syntax"
 * Example #5: When I open the page "private:plans"
 *
 */
When(/^(?:I open|we open|I am on|we are on) the page "([^"]*)"$/, async function (id) {
  this.dwPage = h.cleanId(id);
  await h.go(this.page, h.pageUrl(this, this.dwPage));
});

/**
 * Open a page with an action of the wiki (show, edit, revisions, backlink, recent, index, check, and the like), as a
 * person does who types the address.
 *
 * Example #1: When I open the page "start" with the action "check"
 * Example #2: When I open the page "start" with the action "debug"
 * Example #3: And we open the page "projects:alpha" with the action "backlink"
 * Example #4: When I open the page "start" with the action "nosuchaction"
 * Example #5: When open the page "projects:beta" with the action "revisions"
 *
 */
When(/^(I |we )*open the page "([^"]*)" with the action "([^"]*)"$/, async function (pronounCase, id, action) {
  this.dwPage = h.cleanId(id);
  await h.go(this.page, h.pageUrl(this, this.dwPage, { do: action }));
});

/**
 * The page shown is this one: the wiki names its id on the page (or in the title).
 *
 * Example #1: Then I should see the page "projects:alpha"
 * Example #2: Then we should see the page "start"
 * Example #3: And I should see the page "projects:beta"
 * Example #4: Then I should see the page "sandbox:note"
 * Example #5: * we should see the page "wiki:syntax"
 *
 * Fails with: The page shown is "start", not "projects:beta".
 * Hint: Follow a link to it, or open it: When I open the page "projects:beta".
 */
Then(/^(I |we )*should see the page "([^"]*)"$/, async function (pronounCase, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const shown = await page.evaluate(() => (window.JSINFO && window.JSINFO.id) || '').catch(() => '');
  if (shown !== wanted) throw h.failure(page, `The page shown is "${shown || 'none'}", not "${wanted}".`, { hint: `Follow a link to it, or open it: When I open the page "${wanted}".` });
  this.dwPage = wanted;
});

/**
 * The first heading of the page reads this.
 *
 * Example #1: Then the page heading should be "Project Alpha"
 * Example #2: Then the page heading should be "Welcome to the Webship test wiki"
 * Example #3: And the page heading should be "Projects"
 * Example #4: Then the page heading should be "Plans"
 * Example #5: * the page heading should be "Project Beta"
 *
 * Fails with: The page heading is "Project Alpha", not "Project Gamma".
 * Hint: Headings are the lines between equals signs (====== Heading ======).
 */
Then(/^the page heading should be "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const heading = await h.text(page.locator('#dokuwiki__content .page h1, #dokuwiki__content .page h2').first());
  if (heading !== expected) throw h.failure(page, `The page heading is "${heading}", not "${expected}".`, { hint: 'Headings are the lines between equals signs (====== Heading ======).' });
});

/**
 * The text of the page (its content, not the wiki's frame) contains this, or does not.
 *
 * Example #1: Then the page text should contain "The work starts in summer."
 * Example #2: Then the page text should not contain "The work starts in spring."
 * Example #3: And the page text should contain "Project Alpha is the first project of the team."
 * Example #4: Then the page text should contain "This topic does not exist yet"
 * Example #5: * the page text should not contain "The plans for next year"
 *
 * Fails with: The page text does not contain "in winter".
 * Hint: The text as the page shows it: "Project Alpha Project Alpha is the first project of the team. …"
 */
Then(/^the page text should( not)* contain "([^"]*)"$/, async function (not, expected) {
  const page = this.page;
  const shown = await h.content(page);
  if (Boolean(not) === shown.includes(expected)) {
    throw h.failure(page, `The page text ${not ? 'contains' : 'does not contain'} "${expected}".`, { hint: `The text as the page shows it: "${shown.slice(0, 160)}${shown.length > 160 ? ' …' : ''}"` });
  }
});

/**
 * The page has a section with this heading, or none.
 *
 * Example #1: Then the page should have the section "Schedule"
 * Example #2: Then the page should not have the section "Budget"
 * Example #3: And the page should have the section "Team"
 * Example #4: Then the page should have the section "Projects"
 * Example #5: * the page should not have the section "Schedule"
 *
 * Fails with: The page has no section "Budget"; its sections: Project Alpha, Schedule, Team.
 * Hint: A section is a heading of the page.
 */
Then(/^the page should( not)* have the section "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  const headings = (await page.locator('#dokuwiki__content .page :is(h1,h2,h3,h4,h5)').allInnerTexts()).map((t) => t.trim()).filter((t) => t !== 'Table of Contents');
  if (Boolean(not) === headings.includes(name)) {
    throw h.failure(page, not ? `The page has the section "${name}".` : `The page has no section "${name}"; its sections: ${headings.join(', ') || 'none'}.`, { hint: 'A section is a heading of the page.' });
  }
});

/**
 * The table of contents of the page lists this heading, or does not (the wiki shows one for three headings or more).
 *
 * Example #1: Then the table of contents should list "Schedule"
 * Example #2: Then the table of contents should not list "Budget"
 * Example #3: And the table of contents should list "Contact"
 * Example #4: Then the table of contents should list "Help"
 * Example #5: * the table of contents should list "Projects"
 *
 * Fails with: The table of contents does not list "Budget"; it lists: Welcome to the Webship test wiki, Projects, Help, Contact.
 * Hint: The wiki shows a table of contents for a page with three headings or more.
 */
Then(/^the table of contents should( not)* list "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  const items = (await page.locator('#dw__toc a').allInnerTexts()).map((t) => t.trim());
  if (Boolean(not) === items.includes(name)) {
    throw h.failure(page, not ? `The table of contents lists "${name}".` : `The table of contents does not list "${name}"; it lists: ${items.join(', ') || 'nothing (there is none)'}.`, { hint: 'The wiki shows a table of contents for a page with three headings or more.' });
  }
});

/**
 * Follow an entry of the table of contents; the page then shows that section.
 *
 * Example #1: When I follow "Schedule" in the table of contents
 * Example #2: When we follow "Team" in the table of contents
 * Example #3: And I follow "Contact" in the table of contents
 * Example #4: When I follow "Help" in the table of contents
 * Example #5: When follow "Projects" in the table of contents
 *
 * Fails with: The table of contents has no entry "Budget".
 * Hint: Read the entries with: Then the table of contents should list "Budget".
 */
When(/^(I |we )*follow "([^"]*)" in the table of contents$/, async function (pronounCase, name) {
  const page = this.page;
  const link = page.locator('#dw__toc a').filter({ hasText: name }).first();
  if (!(await link.count())) throw h.failure(page, `The table of contents has no entry "${name}".`, { hint: `Read the entries with: Then the table of contents should list "${name}".` });
  await link.click();
  await page.waitForFunction((hash) => location.hash === hash, await link.getAttribute('href'), { timeout: h.WAIT.element }).catch(() => {});
});

/**
 * The address of the page is at this section (its anchor), as after following the table of contents or saving a
 * section.
 *
 * Example #1: Then I should be at the section "Schedule"
 * Example #2: Then we should be at the section "Team"
 * Example #3: And I should be at the section "Second"
 * Example #4: Then I should be at the section "Contact"
 * Example #5: * we should be at the section "Help"
 *
 * Fails with: The page is not at the section "Team" (its address ends with "#schedule").
 * Hint: The anchor of a section is its heading, lower case, with underscores.
 */
Then(/^(?:I|we) should be at the section "([^"]*)"$/, async function (name) {
  const page = this.page;
  const anchor = await page.evaluate((name) => {
    const hd = [...document.querySelectorAll('#dokuwiki__content .page :is(h1,h2,h3,h4,h5)')].find((e) => e.innerText.trim() === name);
    return hd ? hd.id : '';
  }, name);
  const hash = await h.until(async () => { const v = await page.evaluate(() => location.hash); return anchor && v === `#${anchor}` ? v : ''; }, h.WAIT.element) || await page.evaluate(() => location.hash);
  if (!anchor || hash !== `#${anchor}`) throw h.failure(page, `The page is not at the section "${name}" (its address ends with "${hash || 'no anchor'}").`, { hint: 'The anchor of a section is its heading, lower case, with underscores.' });
});

/**
 * The page links to another page of the wiki (by its id): an existing page, or a missing one (the wiki marks it).
 *
 * Example #1: Then the page should link to the page "projects:beta"
 * Example #2: Then the page should link to the missing page "projects:gamma"
 * Example #3: And the page should not link to the page "private:plans"
 * Example #4: Then the page should link to the page "wiki:syntax"
 * Example #5: * the page should link to the page "projects:start"
 *
 * Fails with: The page has no link to the page "projects:gamma".
 * Hint: An existing page's link is marked "wikilink1", a missing one's "wikilink2".
 */
Then(/^the page should( not)* link to the (page|missing page) "([^"]*)"$/, async function (not, kind, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const cls = kind === 'page' ? 'wikilink1' : 'wikilink2';
  const n = await page.locator(`#dokuwiki__content .page a.${cls}[data-wiki-id="${wanted}"], #dokuwiki__content .page a.${cls}[title="${wanted}"]`).count();
  if (Boolean(not) === n > 0) throw h.failure(page, `The page ${not ? 'links' : 'has no link'} to the ${kind} "${wanted}".`, { hint: 'An existing page\'s link is marked "wikilink1", a missing one\'s "wikilink2".' });
});

/**
 * Follow the link of the page's text to another page of the wiki, by its id.
 *
 * Example #1: When I follow the link to the page "projects:beta"
 * Example #2: When we follow the link to the page "projects:alpha"
 * Example #3: And I follow the link to the page "wiki:syntax"
 * Example #4: When I follow the link to the page "projects:start"
 * Example #5: When follow the link to the page "projects:alpha"
 *
 * Fails with: The page has no link to the page "projects:gamma".
 * Hint: Check the link with: Then the page should link to the page "projects:gamma".
 */
When(/^(I |we )*follow the link to the page "([^"]*)"$/, async function (pronounCase, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const link = page.locator(`#dokuwiki__content .page a[data-wiki-id="${wanted}"]`).first();
  if (!(await link.count())) throw h.failure(page, `The page has no link to the page "${wanted}".`, { hint: `Check the link with: Then the page should link to the page "${wanted}".` });
  await h.clickAndSettle(page, link);
  this.dwPage = wanted;
});

/**
 * The page shown lives in this namespace (the part of its id before the last colon; "" for the root).
 *
 * Example #1: Then the page should be in the namespace "projects"
 * Example #2: Then the page should be in the namespace ""
 * Example #3: And the page should be in the namespace "wiki"
 * Example #4: Then the page should be in the namespace "private"
 * Example #5: * the page should be in the namespace "projects"
 *
 * Fails with: The page "projects:alpha" is in the namespace "projects", not "wiki".
 * Hint: A page's namespace is the part of its id before the last colon.
 */
Then(/^the page should be in the namespace "([^"]*)"$/, async function (ns) {
  const page = this.page;
  const info = await page.evaluate(() => ({ id: (window.JSINFO && window.JSINFO.id) || '', ns: (window.JSINFO && window.JSINFO.namespace) || '' }));
  if (info.ns !== ns) throw h.failure(page, `The page "${info.id}" is in the namespace "${info.ns}", not "${ns}".`, { hint: 'A page\'s namespace is the part of its id before the last colon.' });
});

/**
 * The page shown does not exist: the wiki says so (it never did, or it was deleted) and offers to create it.
 *
 * Example #1: Then the page should not exist yet
 * Example #2: Then the page should not exist anymore
 * Example #3: And the page should not exist yet
 * Example #4: Then the page should not exist anymore
 * Example #5: * the page should not exist yet
 *
 * Fails with: The page exists: "Project Alpha Project Alpha is the first project of the team. …"
 * Hint: Open a page that has no text, or one a scenario deleted.
 */
Then(/^the page should not exist (yet|anymore)$/, async function (when) {
  const page = this.page;
  const shown = await h.content(page);
  const said = when === 'yet' ? /does not exist yet|doesn't exist yet/i : /does not exist anymore|no longer exists/i;
  if (!said.test(shown)) throw h.failure(page, `The page ${/does not exist|no longer exists/i.test(shown) ? `does not exist, but not "${when}"` : 'exists'}: "${shown.slice(0, 120)} …"`, { hint: 'Open a page that has no text, or one a scenario deleted.' });
});

/**
 * The page tools (beside the page) offer this action, or do not: "Edit this page", "Create this page", "Show
 * pagesource", "Old revisions", "Backlinks", "Restore", "Show page".
 *
 * Example #1: Then the page tools should offer "Edit this page"
 * Example #2: Then the page tools should not offer "Edit this page"
 * Example #3: And the page tools should offer "Show pagesource"
 * Example #4: Then the page tools should offer "Create this page"
 * Example #5: * the page tools should offer "Old revisions"
 *
 * Fails with: The page tools do not offer "Edit this page"; they offer: Show pagesource, Old revisions, Backlinks, Back to top.
 * Hint: The tools follow the account's rights: a page it may only read offers "Show pagesource".
 */
Then(/^the page tools should( not)* offer "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  const tools = (await page.locator('#dokuwiki__pagetools a, .page-tools a').evaluateAll((as) => as.map((a) => (a.getAttribute('title') || a.innerText || '').replace(/\s*\[.\]$/, '').trim()))).filter(Boolean);
  if (Boolean(not) === tools.includes(name)) {
    throw h.failure(page, `The page tools ${not ? 'offer' : 'do not offer'} "${name}"${not ? '' : `; they offer: ${tools.join(', ') || 'nothing'}`}.`, { hint: 'The tools follow the account\'s rights: a page it may only read offers "Show pagesource".' });
  }
});

/**
 * The page's footer names the account that last changed it.
 *
 * Example #1: Then the page should be last modified by "editor"
 * Example #2: Then the page should be last modified by "administrator"
 * Example #3: And the page should be last modified by "editor"
 * Example #4: Then the page should be last modified by "administrator"
 * Example #5: * the page should be last modified by "editor"
 *
 * Fails with: The page was last modified by "administrator", not "editor".
 * Hint: The footer reads "<file> · Last modified: <date> by <account>".
 */
Then(/^the page should be last modified by "([^"]*)"$/, async function (who) {
  const page = this.page;
  const info = await h.text(page.locator('.docInfo').first());
  const by = (info.match(/by\s+(\S+)\s*$/) || [])[1] || '';
  if (by !== who) throw h.failure(page, `The page was last modified by "${by || 'nobody'}", not "${who}".`, { hint: 'The footer reads "<file> · Last modified: <date> by <account>".' });
});

/**
 * The access rules refuse the page to the account (or the visitor): the wiki says "Permission Denied" and shows none
 * of the page's text.
 *
 * Example #1: Then I should be refused access to the page "private:plans"
 * Example #2: Then we should be refused access to the page "private:plans"
 * Example #3: And I should be refused access to the page "private:plans"
 * Example #4: Then I should not be refused access to the page "private:plans"
 * Example #5: * we should not be refused access to the page "projects:alpha"
 *
 * Fails with: The wiki did not refuse the page "projects:alpha": it shows "Project Alpha …".
 * Hint: The access rules (Access Control List Management) decide who may read a namespace.
 */
Then(/^(?:I|we) should( not)* be refused access to the page "([^"]*)"$/, async function (not, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  await h.go(page, h.pageUrl(this, wanted));
  const shown = await h.content(page);
  const refused = /Permission Denied/i.test(shown) && /enough rights/i.test(shown);
  if (Boolean(not) === refused) {
    throw h.failure(page, not ? `The wiki refused the page "${wanted}": "${shown.slice(0, 100)}"` : `The wiki did not refuse the page "${wanted}": it shows "${shown.slice(0, 80)} …".`, { hint: 'The access rules (Access Control List Management) decide who may read a namespace.' });
  }
});

/**
 * The account may read the page but not change it: its editor opens read only ("This page is read only").
 *
 * Example #1: Then the page "projects:alpha" should be read only
 * Example #2: Then the page "start" should be read only
 * Example #3: And the page "projects:beta" should be read only
 * Example #4: Then the page "start" should not be read only
 * Example #5: * the page "projects:alpha" should not be read only
 *
 * Fails with: The page "projects:alpha" is not read only: its editor opens.
 * Hint: The access rules give an account Read (read only) or Edit and more.
 */
Then(/^the page "([^"]*)" should( not)* be read only$/, async function (id, not) {
  const page = this.page;
  const wanted = h.cleanId(id);
  await h.go(page, h.pageUrl(this, wanted, { do: 'edit' }));
  const open = await h.editorOpen(page);
  const shown = await h.content(page);
  const readOnly = !open && /read only/i.test(shown);
  await h.cancelEditor(page);
  if (Boolean(not) === readOnly) {
    throw h.failure(page, not ? `The page "${wanted}" is read only: "${shown.slice(0, 120)}"` : `The page "${wanted}" is not read only: ${open ? 'its editor opens' : `"${shown.slice(0, 120)}"`}.`, { hint: 'The access rules give an account Read (read only) or Edit and more.' });
  }
});
