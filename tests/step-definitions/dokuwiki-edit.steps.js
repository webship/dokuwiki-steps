'use strict';

// Edit step definitions: the editor of a page or of one of its sections, the wikitext, the toolbar, the preview, the
// summary and the minor change, saving and cancelling, and the refusals (a lock held by another account, blocked text).
// A page a scenario changes or creates is noted first, and put back (or deleted again) when the scenario ends; pages a
// scenario sets up are set up by the manager account (worldParameters.manager) in a browser of its own.

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/** The page the steps work on: the one the scenario opened last. */
function currentId(world) {
  if (!world.dwPage) throw h.friendly({ message: 'No page is open yet.', hint: 'Open one first: When I open the page "sandbox:note".' });
  return world.dwPage;
}

/** The editor must be open on the page. */
async function needEditor(world) {
  if (!(await h.editorOpen(world.page))) throw h.failure(world.page, 'The editor is not open.', { hint: 'Open it first: When I edit the page "sandbox:note".' });
  return world.page.locator('#wiki__text');
}

/**
 * Open the editor of a page (by its id): "Edit this page", or "Create this page" for a missing one. The page is noted
 * first, so the end of the scenario puts it back. It asserts nothing: a refusal is read with its own step.
 *
 * Example #1: When I edit the page "sandbox:note"
 * Example #2: When we edit the page "sandbox:draft"
 * Example #3: And I edit the page "projects:alpha"
 * Example #4: When I edit the page "start"
 * Example #5: When edit the page "sandbox:sections"
 *
 */
When(/^(I |we )*edit the page "([^"]*)"$/, async function (pronounCase, id) {
  const wanted = h.cleanId(id);
  this.dwPage = wanted;
  const before = await h.rawText(this.page, this, wanted);
  // A page the account may not read gives no text: the manager reads it then.
  await h.notePage(this, wanted, before);
  await h.go(this.page, h.pageUrl(this, wanted, { do: 'edit' }));
});

/**
 * Open the editor of one section of the page shown, by its heading (the section's own "Edit" button).
 *
 * Example #1: When I edit the section "Second"
 * Example #2: When we edit the section "Schedule"
 * Example #3: And I edit the section "First"
 * Example #4: When I edit the section "Team"
 * Example #5: When edit the section "Second"
 *
 * Fails with: The page has no "Edit" button for the section "Budget"; it has: Sections, First, Second.
 * Hint: Only an account that may edit the page gets the section buttons.
 */
When(/^(I |we )*edit the section "([^"]*)"$/, async function (pronounCase, name) {
  const page = this.page;
  const id = currentId(this);
  const forms = page.locator('.secedit form');
  const titles = await forms.evaluateAll((fs) => fs.map((f) => (f.querySelector('input[name="summary"]') || {}).value || ''));
  const index = titles.findIndex((t) => t.replace(/^\[|\]\s*$/g, '').trim() === name);
  if (index < 0) throw h.failure(page, `The page has no "Edit" button for the section "${name}"; it has: ${titles.map((t) => t.replace(/^\[|\]\s*$/g, '').trim()).join(', ') || 'none'}.`, { hint: 'Only an account that may edit the page gets the section buttons.' });
  await h.notePage(this, id, await h.rawText(page, this, id));
  await h.clickAndSettle(page, forms.nth(index).locator('button[type="submit"]'));
});

/**
 * Replace the whole text of the editor with this wikitext (a doc string, or a short text in the step).
 *
 * Example #1: When I set the wikitext to "A short note."
 * Example #2: When we set the wikitext to "====== Note ======"
 * Example #3: And I set the wikitext to "Buy wow gold here"
 * Example #4: When I set the wikitext to ""
 * Example #5: When set the wikitext to "Two, changed."
 *
 */
When(/^(I |we )*set the wikitext to "([^"]*)"$/, async function (pronounCase, body) {
  const ta = await needEditor(this);
  await ta.fill(body.replace(/\\n/g, '\n'));
});

/**
 * Replace the whole text of the editor with the doc string below the step.
 *
 * Example #1: When I set the wikitext to:
 * Example #2: When we set the wikitext to:
 * Example #3: And I set the wikitext to:
 * Example #4: Given I set the wikitext to:
 * Example #5: * we set the wikitext to:
 *
 */
When(/^(I |we )*set the wikitext to:$/, async function (pronounCase, body) {
  const ta = await needEditor(this);
  await ta.fill(body);
});

/**
 * Add a line of wikitext at the end of the editor's text.
 *
 * Example #1: When I add the wikitext "One more line."
 * Example #2: When we add the wikitext "  * a list item"
 * Example #3: And I add the wikitext "===== Notes ====="
 * Example #4: When I add the wikitext "word"
 * Example #5: When add the wikitext "[[projects:alpha]]"
 *
 */
When(/^(I |we )*add the wikitext "([^"]*)"$/, async function (pronounCase, line) {
  const ta = await needEditor(this);
  const now = await ta.inputValue();
  await ta.fill(`${now}${now && !now.endsWith('\n') ? '\n' : ''}${line}`);
});

/**
 * Select a piece of the editor's text (its last occurrence), as a person does before pressing a toolbar button.
 *
 * Example #1: When I select "word" in the editor
 * Example #2: When we select "Note" in the editor
 * Example #3: And I select "first line" in the editor
 * Example #4: When I select "summer" in the editor
 * Example #5: When select "item" in the editor
 *
 * Fails with: The editor's text has no "winter" to select.
 * Hint: Set the text first: When I set the wikitext to "…".
 */
When(/^(I |we )*select "([^"]*)" in the editor$/, async function (pronounCase, piece) {
  const ta = await needEditor(this);
  const value = await ta.inputValue();
  const at = value.lastIndexOf(piece);
  if (at < 0) throw h.failure(this.page, `The editor's text has no "${piece}" to select.`, { hint: 'Set the text first: When I set the wikitext to "…".' });
  await ta.evaluate((t, [a, b]) => { t.focus(); t.setSelectionRange(a, b); }, [at, at + piece.length]);
});

/**
 * Press a button of the editor's toolbar by its name (its tooltip without the access key): "Bold Text", "Italic
 * Text", "Underlined Text", "Monospaced Text", "Strike-through Text", "Unordered List Item", "Horizontal Rule" …
 *
 * Example #1: When I press the "Bold Text" button of the toolbar
 * Example #2: When we press the "Italic Text" button of the toolbar
 * Example #3: And I press the "Monospaced Text" button of the toolbar
 * Example #4: When I press the "Horizontal Rule" button of the toolbar
 * Example #5: When press the "Strike-through Text" button of the toolbar
 *
 * Fails with: The toolbar has no "Glow Text" button; it has: Bold Text, Italic Text, …
 * Hint: The name is the button's tooltip, without the access key in brackets.
 */
When(/^(I |we )*press the "([^"]*)" button of the toolbar$/, async function (pronounCase, name) {
  const page = this.page;
  await needEditor(this);
  const buttons = page.locator('#tool__bar > button');
  const names = (await buttons.evaluateAll((bs) => bs.map((b) => (b.getAttribute('title') || '').replace(/\s*\[.\]$/, '').trim())));
  const index = names.indexOf(name);
  if (index < 0) throw h.failure(page, `The toolbar has no "${name}" button; it has: ${names.filter(Boolean).slice(0, 12).join(', ')}, …`, { hint: 'The name is the button\'s tooltip, without the access key in brackets.' });
  await buttons.nth(index).click();
});

/**
 * The editor's text is exactly this, or contains it.
 *
 * Example #1: Then the wikitext should contain "**word**"
 * Example #2: Then the wikitext should be "A short note."
 * Example #3: And the wikitext should contain "//Note//"
 * Example #4: Then the wikitext should not contain "**word**"
 * Example #5: * the wikitext should contain "===== Second ====="
 *
 * Fails with: The wikitext does not contain "**word**": "A first line. word"
 * Hint: A toolbar button wraps the selected text; select it first.
 */
Then(/^the wikitext should( not)* (be|contain) "([^"]*)"$/, async function (not, how, expected) {
  const ta = await needEditor(this);
  const value = await ta.inputValue();
  const wanted = expected.replace(/\\n/g, '\n');
  const ok = how === 'be' ? value.replace(/\s+$/, '') === wanted : value.includes(wanted);
  if (Boolean(not) === ok) {
    throw h.failure(this.page, `The wikitext ${not ? '' : 'does not '}${how === 'be' ? 'read' : 'contain'} "${expected}": "${value.slice(0, 160)}"`, { hint: 'A toolbar button wraps the selected text; select it first.' });
  }
});

/**
 * Show the preview of the editor's text (the "Preview" button); the editor stays open below it.
 *
 * Example #1: When I preview the page
 * Example #2: When we preview the page
 * Example #3: And I preview the page
 * Example #4: Then I preview the page
 * Example #5: When preview the page
 *
 */
When(/^(I |we )*preview the page$/, async function (pronounCase) {
  await needEditor(this);
  await h.clickAndSettle(this.page, this.page.locator('#edbtn__preview'));
});

/**
 * The preview shows this text, or does not.
 *
 * Example #1: Then the preview should show "A first line."
 * Example #2: Then the preview should not show "**word**"
 * Example #3: And the preview should show "word"
 * Example #4: Then the preview should show "Note"
 * Example #5: * the preview should not show "wow gold"
 *
 * Fails with: The preview does not show "Note"; it shows: "A first line. word"
 * Hint: Preview first: When I preview the page.
 */
Then(/^the preview should( not)* show "([^"]*)"$/, async function (not, expected) {
  const page = this.page;
  const preview = page.locator('#dokuwiki__content .preview').first();
  if (!(await preview.isVisible().catch(() => false))) throw h.failure(page, 'The page shows no preview.', { hint: 'Preview first: When I preview the page.' });
  const shown = await h.text(preview);
  if (Boolean(not) === shown.includes(expected)) throw h.failure(page, `The preview ${not ? 'shows' : 'does not show'} "${expected}"; it shows: "${shown.slice(0, 160)}"`, { hint: 'Preview first: When I preview the page.' });
});

/**
 * Save the editor's text, ticking "Minor Changes" or not and with an edit summary or none (the wiki's own summary for
 * a new page is "created").
 *
 * Example #1: When I save the page with the summary "First note"
 * Example #2: When I save the page as a minor edit with the summary "Fixed a typo"
 * Example #3: And we save the page
 * Example #4: When I save the page as a minor edit
 * Example #5: When save the page with the summary "Removed the note"
 *
 */
When(/^(I |we )*save the page( as a minor edit)?(?: with the summary "([^"]*)")?$/, async function (pronounCase, minor, summary) {
  const page = this.page;
  await needEditor(this);
  if (summary != null) await page.locator('#edit__summary').fill(summary);
  const box = page.locator('#edit__minoredit');
  if (await box.count()) await box.setChecked(Boolean(minor));
  await h.clickAndSettle(page, page.locator('#edbtn__save'));
});

/**
 * Leave the editor with its "Cancel" button: nothing is saved and the page's lock goes.
 *
 * Example #1: When I cancel the edit
 * Example #2: When we cancel the edit
 * Example #3: And I cancel the edit
 * Example #4: Then I cancel the edit
 * Example #5: When cancel the edit
 *
 */
When(/^(I |we )*cancel the edit$/, async function (pronounCase) {
  await needEditor(this);
  await h.cancelEditor(this.page);
});

/**
 * The edit was saved: the editor is closed, the wiki shows the page, and no error.
 *
 * Example #1: Then the edit should be saved
 * Example #2: Then the page should be created
 * Example #3: And the edit should be saved
 * Example #4: Then the page should be created
 * Example #5: * the edit should be saved
 *
 * Fails with: The edit was not saved: Your change was not saved because it contains blocked text (spam).
 * Hint: Read the message above the editor.
 */
Then(/^the (edit should be saved|page should be created)$/, async function (what) {
  const page = this.page;
  const errors = await h.messages(page, 'error');
  if ((await h.editorOpen(page)) || errors.length) {
    throw h.failure(page, `The ${what.startsWith('edit') ? 'edit was not saved' : 'page was not created'}${errors.length ? `: ${errors.join(' ')}` : ': the editor is still open.'}`, { hint: 'Read the message above the editor.' });
  }
  const action = await page.evaluate(() => (window.JSINFO && window.JSINFO.ACT) || '');
  if (action !== 'show') throw h.failure(page, `The wiki shows the "${action}" screen after the save, not the page.`, { hint: 'Read the page.' });
});

/**
 * The wiki refused the edit and kept the editor open with the text: it shows this error (blocked text, for one).
 *
 * Example #1: Then the edit should be refused with "blocked text (spam)"
 * Example #2: Then the edit should be refused with "Your change was not saved"
 * Example #3: And the edit should be refused with "blocked text"
 * Example #4: Then the edit should be refused with "not saved"
 * Example #5: * the edit should be refused with "spam"
 *
 * Fails with: The edit was not refused with "blocked text": the page was saved.
 * Hint: The wiki refuses text that matches its blocked words (wordblock.conf).
 */
Then(/^the edit should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const errors = (await h.messages(page, 'error')).join(' ');
  const open = await h.editorOpen(page);
  if (!open || !errors.includes(expected)) {
    throw h.failure(page, `The edit was not refused with "${expected}"${open ? `; the wiki says: ${errors || 'nothing'}` : ': the page was saved.'}`, { hint: 'The wiki refuses text that matches its blocked words (wordblock.conf).' });
  }
});

/**
 * Another account (the manager) opens the editor of a page and keeps it open until the scenario ends: the wiki locks
 * the page for it.
 *
 * Example #1: Given another account is editing the page "sandbox:note"
 * Example #2: Given another account is editing the page "sandbox:locked"
 * Example #3: And another account is editing the page "sandbox:note"
 * Example #4: When another account is editing the page "sandbox:shared"
 * Example #5: * another account is editing the page "sandbox:note"
 *
 */
Given(/^another account is editing the page "([^"]*)"$/, async function (id) {
  await h.holdLock(this, h.cleanId(id));
});

/**
 * The page is locked: opening its editor shows "Page locked", the account that holds the lock, and no editor.
 *
 * Example #1: Then the page should be locked by "administrator"
 * Example #2: Then the page should be locked by "editor"
 * Example #3: And the page should be locked by "administrator"
 * Example #4: Then the page should be locked by "administrator"
 * Example #5: * the page should be locked by "editor"
 *
 * Fails with: The page is not locked: its editor opens.
 * Hint: The wiki locks a page while an account has its editor open (15 minutes at most).
 */
Then(/^the page should be locked by "([^"]*)"$/, async function (who) {
  const page = this.page;
  const shown = await h.content(page);
  const open = await h.editorOpen(page);
  const by = (shown.match(/locked by:\s*(\S+)/i) || [])[1] || '';
  if (open || !/Page locked/i.test(shown) || by !== who) {
    throw h.failure(page, open ? 'The page is not locked: its editor opens.' : `The page is ${by ? `locked by "${by}", not "${who}"` : 'not locked'}: "${shown.slice(0, 120)}"`, { hint: 'The wiki locks a page while an account has its editor open (15 minutes at most).' });
  }
});

/**
 * Set up a page with a text, saved by the manager account in a browser of its own (with a summary or none). The page
 * is noted first and put back when the scenario ends.
 *
 * Example #1: Given the page "sandbox:note" has the text "A note of the test suite."
 * Example #2: Given the page "sandbox:history" has the text "First version." with the summary "First version"
 * Example #3: And the page "sandbox:history" has the text "Second version." with the summary "Second version"
 * Example #4: Given the page "sandbox:sections" has the text "====== Sections ======"
 * Example #5: * the page "sandbox:note" has the text "Changed." with the summary "Changed"
 *
 */
Given(/^the page "([^"]*)" has the text "([^"]*)"(?: with the summary "([^"]*)")?$/, async function (id, body, summary) {
  const wanted = h.cleanId(id);
  await h.notePage(this, wanted);
  await h.asManager(this, (page) => h.saveThroughEditor(page, this, wanted, body.replace(/\\n/g, '\n'), summary || ''));
});

/**
 * Set up a page with the text of the doc string below the step, saved by the manager account.
 *
 * Example #1: Given the page "sandbox:sections" has the text:
 * Example #2: Given the page "sandbox:note" has the text:
 * Example #3: And the page "sandbox:history" has the text:
 * Example #4: Given the page "sandbox:toc" has the text:
 * Example #5: * the page "sandbox:note" has the text:
 *
 */
Given(/^the page "([^"]*)" has the text:$/, async function (id, body) {
  const wanted = h.cleanId(id);
  await h.notePage(this, wanted);
  await h.asManager(this, (page) => h.saveThroughEditor(page, this, wanted, body, ''));
});

/**
 * Make sure a page has no text (the manager deletes it if it has); it is put back when the scenario ends.
 *
 * Example #1: Given the page "sandbox:note" does not exist
 * Example #2: Given the page "sandbox:new" does not exist
 * Example #3: And the page "sandbox:history" does not exist
 * Example #4: Given the page "sandbox:sections" does not exist
 * Example #5: * the page "sandbox:draft" does not exist
 *
 */
Given(/^the page "([^"]*)" does not exist$/, async function (id) {
  const wanted = h.cleanId(id);
  await h.notePage(this, wanted);
  if (this.dwPages.get(wanted)) await h.asManager(this, (page) => h.saveThroughEditor(page, this, wanted, '', ''));
});
