'use strict';

// Administration step definitions: the administration's list of tasks, the user manager (its list, its filter, and the
// add form's refusals only: a suite never creates or deletes an account), the access rules and the settings (read
// only), the system check, the messages the wiki shows (an unknown action, debugging turned off) and the files it must
// not serve.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/**
 * Open the administration, or one of its pages by its name in the list ("User Manager", "Access Control List
 * Management", "Configuration Settings", "View Logs", …).
 *
 * Example #1: When I open the administration
 * Example #2: When I open "User Manager" in the administration
 * Example #3: And we open "Access Control List Management" in the administration
 * Example #4: When I open "Configuration Settings" in the administration
 * Example #5: When I open "View Logs" in the administration
 *
 * Fails with: The administration lists no "Backup Tool"; it lists: Access Control List Management, Configuration Settings, …
 * Hint: Only an administrator sees its tasks.
 */
When(/^(?:I|we) open (?:"([^"]*)" in )?the administration$/, async function (task) {
  const page = this.page;
  await h.go(page, h.pageUrl(this, 'start', { do: 'admin' }));
  if (!task) return;
  const links = page.locator('#dokuwiki__content .page ul.admin_tasks a, #dokuwiki__content .page ul.admin_plugins a');
  const names = (await links.allInnerTexts()).map((t) => t.replace(/\s*\(.*\)\s*$/, '').trim());
  const index = names.indexOf(task);
  if (index < 0) throw h.failure(page, `The administration lists no "${task}"; it lists: ${names.join(', ') || 'nothing'}.`, { hint: 'Only an administrator sees its tasks.' });
  await h.clickAndSettle(page, links.nth(index));
});

/**
 * The administration lists this task, or does not (an account without the right sees none).
 *
 * Example #1: Then the administration should list "User Manager"
 * Example #2: Then the administration should not list "User Manager"
 * Example #3: And the administration should list "Access Control List Management"
 * Example #4: Then the administration should list "Configuration Settings"
 * Example #5: * the administration should list "View Logs"
 *
 * Fails with: The administration does not list "User Manager"; it lists: nothing.
 * Hint: Open it first: When I open the administration. Only an administrator sees its tasks.
 */
Then(/^the administration should( not)* list "([^"]*)"$/, async function (not, task) {
  const page = this.page;
  const names = (await page.locator('#dokuwiki__content .page ul.admin_tasks a, #dokuwiki__content .page ul.admin_plugins a').allInnerTexts()).map((t) => t.replace(/\s*\(.*\)\s*$/, '').trim());
  if (Boolean(not) === names.includes(task)) throw h.failure(page, `The administration ${not ? 'lists' : 'does not list'} "${task}"${not ? '' : `; it lists: ${names.join(', ') || 'nothing'}`}.`, { hint: 'Open it first: When I open the administration. Only an administrator sees its tasks.' });
});

/** The rows of the user manager's list: login, name, e-mail, groups. */
async function userRows(page) {
  return page.locator('#user__manager table tbody tr').evaluateAll((trs) => trs
    .filter((tr) => tr.querySelector('input[type="checkbox"][name^="delete"]'))
    .map((tr) => { const td = [...tr.querySelectorAll('td')].map((c) => c.innerText.trim()); return { login: td[1], name: td[2], mail: td[3], groups: td[4] }; }));
}

/**
 * The user manager lists an account (by its login), in a group if given, or does not.
 *
 * Example #1: Then the user manager should list the account "editor"
 * Example #2: Then the user manager should list the account "administrator" in the group "admin"
 * Example #3: And the user manager should list the account "reader" in the group "readers"
 * Example #4: Then the user manager should not list the account "someone-new"
 * Example #5: * the user manager should list the account "editor" in the group "user"
 *
 * Fails with: The user manager does not list the account "nobody"; it lists: administrator, editor, reader.
 * Hint: Open it first: When I open "User Manager" in the administration.
 */
Then(/^the user manager should( not)* list the account "([^"]*)"(?: in the group "([^"]*)")?$/, async function (not, login, group) {
  const page = this.page;
  const rows = await userRows(page);
  const row = rows.find((r) => r.login === login);
  const ok = Boolean(row) && (!group || row.groups.split(/,\s*/).includes(group));
  if (Boolean(not) === ok) {
    throw h.failure(page, not ? `The user manager lists the account "${login}".` : (row ? `The account "${login}" is in the groups "${row.groups}", not "${group}".` : `The user manager does not list the account "${login}"; it lists: ${rows.map((r) => r.login).join(', ') || 'nobody'}.`), { hint: 'Open it first: When I open "User Manager" in the administration.' });
  }
});

/**
 * The user manager says how many accounts its list shows ("Displaying users 1-3 of 3 found").
 *
 * Example #1: Then the user manager should show 3 accounts
 * Example #2: Then the user manager should show 1 account
 * Example #3: And the user manager should show 3 accounts
 * Example #4: Then the user manager should show 1 account
 * Example #5: * the user manager should show 3 accounts
 *
 * Fails with: The user manager shows 3 accounts, not 4.
 * Hint: A filter narrows the list; "Reset Search Filter" shows them all.
 */
Then(/^the user manager should show (\d+) accounts?$/, async function (count) {
  const page = this.page;
  const rows = await userRows(page);
  if (rows.length !== Number(count)) throw h.failure(page, `The user manager shows ${rows.length} account${rows.length === 1 ? '' : 's'}, not ${count}.`, { hint: 'A filter narrows the list; "Reset Search Filter" shows them all.' });
});

/**
 * Filter the user manager's list by a field (login, name, e-mail or groups) with its filter row.
 *
 * Example #1: When I filter the user manager by the login "edit"
 * Example #2: When I filter the user manager by the groups "admin"
 * Example #3: And we filter the user manager by the e-mail "example.com"
 * Example #4: When I filter the user manager by the name "Reader"
 * Example #5: When filter the user manager by the login "nobody-has-this"
 *
 */
When(/^(I |we )*filter the user manager by the (login|name|e-mail|groups) "([^"]*)"$/, async function (pronounCase, field, value) {
  const page = this.page;
  const name = { login: 'userid', name: 'username', 'e-mail': 'usermail', groups: 'usergroups' }[field];
  const filter = page.locator(`#user__manager table thead input[name="${name}"], #user__manager table tr input[name="${name}"]:not([id^="add_"])`).first();
  await filter.fill(value);
  await h.clickAndSettle(page, page.locator('#user__manager input[name="fn[search][new]"]').first());
});

/**
 * Try to add an account with the user manager's form, with a login and a password and its confirmation. Use it only
 * with a login that is taken or passwords that differ: a suite never creates an account.
 *
 * Example #1: When I try to add the account "editor" with the password "Password-one-1" and the confirmation "Password-one-1"
 * Example #2: When I try to add the account "someone-new" with the password "Password-one-1" and the confirmation "Password-two-2"
 * Example #3: And we try to add the account "reader" with the password "Password-one-1" and the confirmation "Password-one-1"
 * Example #4: When I try to add the account "administrator" with the password "x-Password-1" and the confirmation "x-Password-1"
 * Example #5: When try to add the account "another-new" with the password "One-1-one" and the confirmation "Two-2-two"
 *
 * Fails with: The user manager shows no form to add an account.
 * Hint: Open it first, as an administrator: When I open "User Manager" in the administration.
 */
When(/^(I |we )*try to add the account "([^"]*)" with the password "([^"]*)" and the confirmation "([^"]*)"$/, async function (pronounCase, login, password, confirmation) {
  const page = this.page;
  const add = page.locator('#add_userid');
  if (!(await add.isVisible().catch(() => false))) throw h.failure(page, 'The user manager shows no form to add an account.', { hint: 'Open it first, as an administrator: When I open "User Manager" in the administration.' });
  this.dwSecrets.push(password, confirmation);
  await add.fill(login);
  await page.locator('#add_userpass').fill(password);
  await page.locator('#add_userpass2').fill(confirmation);
  await page.locator('#add_username').fill('Not added');
  await page.locator('#add_usermail').fill('not-added@example.com');
  await h.clickAndSettle(page, page.locator('#user__manager button[name="fn[add]"]'));
});

/**
 * The user manager refused to add the account: it shows this error and no new account.
 *
 * Example #1: Then the account should not be added, with "Sorry, a user with this login already exists."
 * Example #2: Then the account should not be added, with "The two given passwords are not identical"
 * Example #3: And the account should not be added, with "User addition failed"
 * Example #4: Then the account should not be added, with "already exists"
 * Example #5: * the account should not be added, with "not identical"
 *
 * Fails with: The user manager did not refuse the account with "already exists"; it says: User addition failed
 * Hint: Use a taken login or passwords that differ; a suite never creates an account.
 */
Then(/^the account should not be added, with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const said = (await h.messages(page, 'error')).join(' ');
  if (!said.includes(expected) || (await h.messages(page, 'success')).length) {
    throw h.failure(page, `The user manager did not refuse the account with "${expected}"; it says: ${said || (await h.messages(page)).join(' ') || 'nothing'}`, { hint: 'Use a taken login or passwords that differ; a suite never creates an account.' });
  }
});

/**
 * The access rules of the wiki (the table of "Access Control List Management") give a group or a user this right on a
 * page or a namespace: None, Read, Edit, Create, Upload or Delete. Read only: nothing is changed.
 *
 * Example #1: Then the access rule for "private:*" and "@user" should be "Upload"
 * Example #2: Then the access rule for "private:*" and "@ALL" should be "None"
 * Example #3: And the access rule for "*" and "@ALL" should be "Read"
 * Example #4: Then the access rule for "*" and "@user" should be "Upload"
 * Example #5: * the access rule for "private:*" and "@user" should be "Upload"
 *
 * Fails with: The access rules have no rule for "archive:*" and "@user"; they have: * @ALL, * @user, private:* @ALL, private:* @user.
 * Hint: Open them first: When I open "Access Control List Management" in the administration.
 */
Then(/^the access rule for "([^"]*)" and "([^"]*)" should be "([^"]*)"$/, async function (scope, who, right) {
  const page = this.page;
  const rules = await page.locator('#acl_manager table tr').evaluateAll((trs) => trs.map((tr) => {
    const td = [...tr.querySelectorAll('td')];
    if (td.length < 3) return null;
    const checked = tr.querySelector('input[type="radio"]:checked');
    const label = checked && (checked.closest('label') ? checked.closest('label').innerText.trim() : '');
    return { scope: td[0].innerText.trim(), who: td[1].innerText.trim(), right: label };
  }).filter(Boolean));
  const rule = rules.find((r) => r.scope === scope && r.who === who);
  if (!rule) throw h.failure(page, `The access rules have no rule for "${scope}" and "${who}"; they have: ${rules.map((r) => `${r.scope} ${r.who}`).join(', ') || 'none'}.`, { hint: 'Open them first: When I open "Access Control List Management" in the administration.' });
  if (rule.right !== right) throw h.failure(page, `The access rule for "${scope}" and "${who}" is "${rule.right}", not "${right}".`, { hint: 'Each rule gives the highest right ticked: None, Read, Edit, Create, Upload, Delete.' });
});

/**
 * A setting of "Configuration Settings" (by its key, as "title" or "superuser") holds this value. Read only.
 *
 * Example #1: Then the setting "title" should be "Webship test wiki"
 * Example #2: Then the setting "superuser" should be "@admin"
 * Example #3: And the setting "lang" should be "en"
 * Example #4: Then the setting "license" should be "cc-by-sa"
 * Example #5: * the setting "title" should be "Webship test wiki"
 *
 * Fails with: The setting "title" is "Webship test wiki", not "My wiki".
 * Hint: Open the settings first: When I open "Configuration Settings" in the administration.
 */
Then(/^the setting "([^"]*)" should be "([^"]*)"$/, async function (key, expected) {
  const page = this.page;
  const field = page.locator(`#config__manager [name="config[${key}]"]`).first();
  if (!(await field.count())) throw h.failure(page, `The settings show no "${key}".`, { hint: 'Open the settings first: When I open "Configuration Settings" in the administration.' });
  const value = await field.evaluate((f) => (f.type === 'checkbox' ? (f.checked ? '1' : '0') : f.value));
  if (value !== expected) throw h.failure(page, `The setting "${key}" is "${value}", not "${expected}".`, { hint: 'Open the settings first: When I open "Configuration Settings" in the administration.' });
});

/**
 * The wiki shows a message of this kind (error, success, info, notice) that contains the text: the messages above the
 * page, as after an unknown action or on the system check.
 *
 * Example #1: Then the wiki should show the error "Action unknown: debug"
 * Example #2: Then the wiki should show the success "Debugging support is disabled"
 * Example #3: And the wiki should show the info "You are part of the groups admin, user"
 * Example #4: Then the wiki should show the error "Action unknown: nosuchaction"
 * Example #5: * the wiki should show the success "Changelog is writable"
 *
 * Fails with: The wiki shows no error "Action unknown: debug"; it shows: nothing.
 * Hint: The system check (the action "check") shows its findings as messages, to an administrator only.
 */
Then(/^the wiki should show the (error|success|info|notice) "([^"]*)"$/, async function (kind, expected) {
  const page = this.page;
  const shown = await h.messages(page, kind === 'notice' ? 'notify' : kind);
  if (!shown.some((m) => m.includes(expected))) {
    throw h.failure(page, `The wiki shows no ${kind} "${expected}"; it shows: ${shown.join(' | ') || 'nothing'}.`, { hint: 'The system check (the action "check") shows its findings as messages, to an administrator only.' });
  }
});

/**
 * The wiki shows no error message at all.
 *
 * Example #1: Then the wiki should show no error
 * Example #2: And the wiki should show no error
 * Example #3: Then the wiki should show no error
 * Example #4: * the wiki should show no error
 * Example #5: Then the wiki should show no error
 *
 * Fails with: The wiki shows the error: Action unknown: debug
 * Hint: Read the message above the page.
 */
Then(/^the wiki should show no error$/, async function () {
  const shown = await h.messages(this.page, 'error');
  if (shown.length) throw h.failure(this.page, `The wiki shows the error: ${shown.join(' | ')}`, { hint: 'Read the message above the page.' });
});

/**
 * The web server refuses to serve a file of the wiki's own folders (its data or its configuration): it answers 403
 * or 404, never the file.
 *
 * Example #1: Then the wiki should not serve "/data/pages/start.txt"
 * Example #2: Then the wiki should not serve "/conf/users.auth.php"
 * Example #3: And the wiki should not serve "/conf/local.php"
 * Example #4: Then the wiki should not serve "/data/pages/private/plans.txt"
 * Example #5: * the wiki should not serve "/conf/acl.auth.php"
 *
 * Fails with: The wiki serves "/feed.php" (200).
 * Hint: The release's .htaccess files deny data/ and conf/; a web server that ignores them (nginx) needs its own rules.
 */
Then(/^the wiki should not serve "([^"]*)"$/, async function (address) {
  const response = await this.page.request.get(`${h.base(this)}${address.startsWith('/') ? '' : '/'}${address}`, { maxRedirects: 0, failOnStatusCode: false });
  const status = response.status();
  if (status !== 403 && status !== 404) throw h.failure(this.page, `The wiki serves "${address}" (${status}).`, { hint: 'The release\'s .htaccess files deny data/ and conf/; a web server that ignores them (nginx) needs its own rules.' });
});

/**
 * A media file the wiki does not have answers "Not Found" (404), as its fetcher says.
 *
 * Example #1: Then the media file "projects:no-such-file.png" should not be found
 * Example #2: Then the media file "sandbox:gone.png" should not be found
 * Example #3: And the media file "wiki:nothing.svg" should not be found
 * Example #4: Then the media file "no-such-file.pdf" should not be found
 * Example #5: * the media file "projects:old-diagram.png" should not be found
 *
 * Fails with: The media file "projects:diagram.png" is served (200).
 * Hint: The wiki's fetcher (lib/exe/fetch.php) answers 404 for a file it does not have.
 */
Then(/^the media file "([^"]*)" should not be found$/, async function (id) {
  const response = await this.page.request.get(`${h.base(this)}/lib/exe/fetch.php?media=${encodeURIComponent(h.cleanId(id)).replace(/%3A/gi, ':')}`, { failOnStatusCode: false });
  if (response.status() !== 404) throw h.failure(this.page, `The media file "${id}" is served (${response.status()}).`, { hint: 'The wiki\'s fetcher (lib/exe/fetch.php) answers 404 for a file it does not have.' });
});
