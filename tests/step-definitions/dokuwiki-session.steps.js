'use strict';

// Session step definitions: logging in with the users registry, the login form and its refusal, logging out, who the
// session is, the registration form's refusal, the profile, and no request anywhere but the wiki.
//
// The other step files: dokuwiki-pages.steps.js (reading pages, namespaces, access refusals), dokuwiki-edit.steps.js
// (the editor), dokuwiki-history.steps.js (old revisions, the diff, recent changes), dokuwiki-find.steps.js (search and
// the sitemap), dokuwiki-media.steps.js (the media manager) and dokuwiki-admin.steps.js (the administration, the system
// check and the error pages).

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/**
 * Log in with an account of the users registry in cucumber.js (`worldParameters.users`), by its handle, and make sure
 * the session is that account's. The first time in a run the account goes through the login form; after that its
 * session is put back.
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given I am a logged in user with the "editor" user
 * Example #3: Given we are a logged in user with the "reader" user
 * Example #4: And I am a logged in user with the "editor" user
 * Example #5: When I am a logged in user with the "reader" user
 *
 * Fails with: The "editor" user could not log in: Sorry, username or password was wrong.
 * Hint: Check its user name and password in worldParameters.users; the build of the wiki makes the account "editor".
 */
Given(/^(I am|we are) a logged in user with the "([^"]*)" user$/, async function (pronounCase, handle) {
  await h.signInAs(this, handle);
});

/**
 * Log in through the form with the user name and the password of an account of the users registry, and assert
 * nothing: the step to use when the scenario is about the login itself.
 *
 * Example #1: When I log in with the "editor" user
 * Example #2: When I log in with the "reader" user
 * Example #3: When we log in with the "administrator" user
 * Example #4: And I log in with the "editor" user
 * Example #5: When log in with the "reader" user
 *
 */
When(/^(I |we )*log in with the "([^"]*)" user$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  await h.dropSession(this);
  await h.submitLogin(this.page, h.pageUrl(this, 'start', { do: 'login' }), user.username, user.password);
});

/**
 * Fill in the login form with a user name and a password as typed in the step, and send it. It asserts nothing.
 *
 * Example #1: When I log in as "editor" with the password "not-the-right-password"
 * Example #2: When I log in as "nobody" with the password "whatever"
 * Example #3: When we log in as "reader" with the password "wrong"
 * Example #4: And I log in as "reader" with the password "x"
 * Example #5: When log in as "editor" with the password "wrong-password"
 *
 */
When(/^(I |we )*log in as "([^"]*)" with the password "([^"]*)"$/, async function (pronounCase, login, password) {
  await h.dropSession(this);
  await h.submitLogin(this.page, h.pageUrl(this, 'start', { do: 'login' }), login, password);
});

/**
 * Forget the browser's session: a visitor.
 *
 * Example #1: Given I am not logged in
 * Example #2: Given we are not logged in
 * Example #3: And I am not logged in
 * Example #4: When I am not logged in
 * Example #5: Given I am not logged in
 *
 */
Given(/^(I am|we are) not logged in$/, async function (pronounCase) {
  await h.dropSession(this);
});

/**
 * The page is logged in as this account of the users registry: the user tools name it.
 *
 * Example #1: Then I should be logged in with the "editor" user
 * Example #2: Then I should be logged in with the "administrator" user
 * Example #3: And we should be logged in with the "reader" user
 * Example #4: Then we should be logged in with the "editor" user
 * Example #5: And I should be logged in with the "reader" user
 *
 * Fails with: The page is logged in as nobody, not as the "editor" user (editor).
 * Hint: Log in first, or read what the login form says.
 */
Then(/^(I|we) should be logged in with the "([^"]*)" user$/, async function (pronoun, handle) {
  const page = this.page;
  const user = h.resolveUser(this, handle);
  const who = await h.until(async () => ((await h.whoAmI(page)) === user.username ? user.username : ''), h.WAIT.element) || await h.whoAmI(page);
  if (who !== user.username) {
    const said = (await h.messages(page, 'error')).join(' ');
    throw h.failure(page, `The page is logged in as ${who ? `"${who}"` : 'nobody'}, not as the "${handle}" user (${user.username})${said ? `; the wiki says: ${said}` : ''}.`, { hint: 'Log in first, or read what the login form says.' });
  }
});

/**
 * Log out with the "Log Out" link of the user tools; the step waits until the wiki shows its login page.
 *
 * Example #1: When I log out of the wiki
 * Example #2: And I log out of the wiki
 * Example #3: When we log out of the wiki
 * Example #4: Then I log out of the wiki
 * Example #5: * we log out of the wiki
 *
 * Fails with: Nobody is logged in: the user tools have no "Log Out".
 * Hint: Log in first.
 */
When(/^(?:I|we) log out of the wiki$/, async function () {
  const page = this.page;
  const out = page.locator('a[href*="do=logout"]').first();
  if (!(await out.isVisible().catch(() => false))) {
    throw h.failure(page, 'Nobody is logged in: the user tools have no "Log Out".', { hint: 'Log in first.' });
  }
  await h.clickAndSettle(page, out);
  this.dwSignedIn = '';
});

/**
 * The browser is logged out: the user tools offer "Log In" and name nobody.
 *
 * Example #1: Then I should not be logged in
 * Example #2: And I should not be logged in
 * Example #3: Then we should not be logged in
 * Example #4: And we should not be logged in
 * Example #5: * I should not be logged in
 *
 * Fails with: The page is still logged in as "editor".
 * Hint: Log out first: "When I log out of the wiki".
 */
Then(/^(?:I|we) should not be logged in$/, async function () {
  const page = this.page;
  await h.go(page, h.pageUrl(this, 'start'));
  const who = await h.whoAmI(page);
  const login = await page.locator('a[href*="do=login"]').first().isVisible().catch(() => false);
  if (who || !login) throw h.failure(page, `The page is still logged in${who ? ` as "${who}"` : ''}.`, { hint: 'Log out first: "When I log out of the wiki".' });
});

/**
 * The login form refused the user name and password it was sent: the wiki says why, the form is still there and the
 * page names nobody.
 *
 * Example #1: Then the login should be refused with "Sorry, username or password was wrong."
 * Example #2: Then the login should be refused with "username or password was wrong"
 * Example #3: And the login should be refused with "Sorry, username or password was wrong."
 * Example #4: Then the login should be refused with "was wrong"
 * Example #5: * the login should be refused with "Sorry"
 *
 * Fails with: The login was not refused with "was wrong": the page is logged in as "editor".
 * Hint: Send a wrong password first: When I log in as "editor" with the password "wrong".
 */
Then(/^the login should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const who = await h.whoAmI(page);
  const said = (await h.messages(page, 'error')).join(' ');
  const form = await page.locator('#dw__login input[name="u"]').isVisible().catch(() => false);
  if (who || !form || !said.includes(expected)) {
    throw h.failure(page, `The login was not refused with "${expected}"${who ? `: the page is logged in as "${who}"` : (said ? `; the wiki says: ${said}` : '; the wiki says nothing')}.`, { hint: 'Send a wrong password first: When I log in as "editor" with the password "wrong".' });
  }
});

/**
 * Fill in the registration form with a login, a full name and an e-mail address, and send it. Use it only with a login
 * that is taken, or with a field the wiki refuses: suites never create accounts.
 *
 * Example #1: When I try to register the login "editor" with the name "Someone" and the e-mail "someone@example.com"
 * Example #2: When I try to register the login "administrator" with the name "Another" and the e-mail "another@example.com"
 * Example #3: And we try to register the login "reader" with the name "Reader Two" and the e-mail "reader2@example.org"
 * Example #4: When I try to register the login "editor" with the name "" and the e-mail "someone@example.com"
 * Example #5: When try to register the login "editor" with the name "Someone" and the e-mail "not-an-address"
 *
 * Fails with: The wiki offers no registration form.
 * Hint: Log out first; a wiki may also have registration turned off (disableactions: register).
 */
When(/^(I |we )*try to register the login "([^"]*)" with the name "([^"]*)" and the e-mail "([^"]*)"$/, async function (pronounCase, login, name, mail) {
  const page = this.page;
  await h.go(page, h.pageUrl(this, 'start', { do: 'register' }));
  const form = page.locator('#dw__register');
  if (!(await form.isVisible().catch(() => false))) throw h.failure(page, 'The wiki offers no registration form.', { hint: 'Log out first; a wiki may also have registration turned off (disableactions: register).' });
  await form.locator('input[name="login"]').fill(login);
  await form.locator('input[name="fullname"]').fill(name);
  await form.locator('input[name="email"]').fill(mail);
  for (const field of ['pass', 'passchk']) {
    const f = form.locator(`input[name="${field}"]`);
    if (await f.count()) await f.fill(`Not-used-${Date.now().toString(36)}`);
  }
  await h.clickAndSettle(page, form.locator('button[type="submit"]').first());
});

/**
 * The registration form refused what it was sent: the wiki shows this error, and the form is still there.
 *
 * Example #1: Then the registration should be refused with "Sorry, a user with this login already exists."
 * Example #2: Then the registration should be refused with "already exists"
 * Example #3: And the registration should be refused with "The user could not be created."
 * Example #4: Then the registration should be refused with "a user with this login"
 * Example #5: * the registration should be refused with "could not be created"
 *
 * Fails with: The registration was not refused with "already exists"; the wiki says: Welcome
 * Hint: Use a login that is taken; a free one would create an account, which a suite never does.
 */
Then(/^the registration should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const said = (await h.messages(page, 'error')).join(' ');
  const form = await page.locator('#dw__register').isVisible().catch(() => false);
  if (!form || !said.includes(expected)) {
    throw h.failure(page, `The registration was not refused with "${expected}"; the wiki says: ${said || (await h.messages(page)).join(' ') || 'nothing'}`, { hint: 'Use a login that is taken; a free one would create an account, which a suite never does.' });
  }
});

/**
 * Open the profile of the account the page is logged in as ("Update Profile").
 *
 * Example #1: When I open my profile
 * Example #2: When we open our profile
 * Example #3: And I open my profile
 * Example #4: Given I open my profile
 * Example #5: * we open our profile
 *
 * Fails with: The wiki shows no profile form: nobody is logged in.
 * Hint: Log in first.
 */
When(/^(?:I open my|we open our) profile$/, async function () {
  const page = this.page;
  await h.go(page, h.pageUrl(this, 'start', { do: 'profile' }));
  if (!(await page.locator('#dw__register, form#dw__profile, #dokuwiki__content form input[name="fullname"]').first().isVisible().catch(() => false))) {
    throw h.failure(page, 'The wiki shows no profile form: nobody is logged in.', { hint: 'Log in first.' });
  }
});

/**
 * The profile form shows this full name and this e-mail address for the account.
 *
 * Example #1: Then my profile should show the name "Editor" and the e-mail "editor@example.com"
 * Example #2: Then my profile should show the name "Reader" and the e-mail "reader@example.com"
 * Example #3: And our profile should show the name "Administrator" and the e-mail "administrator@example.com"
 * Example #4: Then our profile should show the name "Editor" and the e-mail "editor@example.com"
 * Example #5: * my profile should show the name "Reader" and the e-mail "reader@example.com"
 *
 * Fails with: The profile shows the name "Editor" and the e-mail "editor@example.com", not "Someone" and "someone@example.com".
 * Hint: Open the profile first: "When I open my profile".
 */
Then(/^(?:my|our) profile should show the name "([^"]*)" and the e-mail "([^"]*)"$/, async function (name, mail) {
  const page = this.page;
  const form = page.locator('#dokuwiki__content form').filter({ has: page.locator('input[name="fullname"]') }).first();
  const shown = {
    name: await form.locator('input[name="fullname"]').inputValue().catch(() => ''),
    mail: await form.locator('input[name="email"]').inputValue().catch(() => ''),
  };
  if (shown.name !== name || shown.mail !== mail) {
    throw h.failure(page, `The profile shows the name "${shown.name}" and the e-mail "${shown.mail}", not "${name}" and "${mail}".`, { hint: 'Open the profile first: "When I open my profile".' });
  }
});

/**
 * No request of the browser went anywhere but the wiki's own address during the scenario (no font, script, update
 * check or picture of another site).
 *
 * Example #1: Then the wiki should make no outside requests
 * Example #2: And the wiki should make no outside requests
 * Example #3: Then the wiki should make no outside requests
 * Example #4: And the wiki should make no outside requests
 * Example #5: * the wiki should make no outside requests
 *
 * Fails with: The browser sent requests outside the wiki: https://example.net/font.woff2
 * Hint: Look at what the page loads from there; the update check can be turned off (updatecheck = 0).
 */
Then(/^the wiki should make no outside requests$/, async function () {
  const origin = new URL(h.base(this)).origin;
  const outside = [...new Set((this.dwRequests || []).filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin))];
  if (outside.length) {
    throw h.failure(this.page, `The browser sent requests outside the wiki: ${outside.slice(0, 5).join(', ')}${outside.length > 5 ? ` and ${outside.length - 5} more` : ''}`, { hint: 'Look at what the page loads from there; the update check can be turned off (updatecheck = 0).' });
  }
});
