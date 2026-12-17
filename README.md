<p align="center"><img src="https://raw.githubusercontent.com/webship/dokuwiki-steps/2.0.x/assets/logo.svg" alt="DokuWiki logo" width="160"></p>

# dokuwiki-steps

[![Test](https://github.com/webship/dokuwiki-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/dokuwiki-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/dokuwiki-steps) · [GitHub](https://github.com/webship/dokuwiki-steps) · [Issues](https://github.com/webship/dokuwiki-steps/issues) · [Changelog](https://github.com/webship/dokuwiki-steps/blob/2.0.x/CHANGELOG.md) · [Docs](https://webship.co/docs/webship-js/2.0.x/dokuwiki-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing DokuWiki, the open-source wiki that keeps its pages in files, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what people do with a wiki:

- **logging in and out**: an account of the users registry by its handle, the login form, a wrong password refused, who
  the page is logged in as, logging out, the registration form's refusal, the profile, and no request to any other site;
- **reading pages and namespaces**: a page by its id (`projects:alpha`), its heading, text, sections, table of contents
  and links, its namespace, who changed it last, a page that does not exist yet or anymore, and the page tools offered;
- **editing**: the editor of a page or of one section, the wikitext, the toolbar buttons on a selection, the preview,
  the summary and the minor change, saving, cancelling; the refusals: a page that is read only, text with blocked words,
  a page locked by another account;
- **old revisions and the diff**: the history by its summaries and accounts, a minor change, two revisions compared side
  by side or inline, the lines added and removed, an old revision shown and restored, and the recent changes;
- **finding pages**: the search box's suggestions, the full text search and its hits, the sitemap and its namespaces;
- **the media manager**: uploading a file to a namespace, the refusals (a file that exists, a forbidden extension), the
  files listed, a file's details, and deleting one;
- **access rules**: a page refused to an account or a visitor, a page that may only be read, an upload not offered;
- **the administration**: its tasks, the user manager (its list, its filter, and the add form's refusals only), the
  access rules and the settings, read only;
- **the system check and the error pages**: the check's findings, debugging turned off, an unknown action, a media file
  not found, and the data and settings folders the web server must not serve.

The pages are rendered on the server. Every step waits for the page's load and for the wiki's own requests: its
scripts (the search suggestions, the sitemap, the media manager) send them through jQuery, whose `jQuery.active` count
is 0 when every request has come back. No step waits on the clock.

What a scenario changes is put back at its end, even when it fails, by the manager account in a browser of its own: a
page it created is deleted again (the wiki deletes a page saved with no text), a page it changed gets its text back, a
file it uploaded is deleted, and an editor it left open is cancelled so its lock goes. Write your scenarios' pages in a
namespace of their own (this pack's use `sandbox:`); the build script's `TIDY_ONLY=1` (or the Webship Workspace's
`cmd-tools-dokuwiki-cli.sh <site> --tidy`) removes that namespace, edit locks and drafts.

No step phrase names the platform: a scenario reads `When I edit the page "sandbox:note"` and
`Then the page should be locked by "administrator"`.

CI builds a real wiki with [DDEV](https://ddev.com) on the runner (the release 2026-07-14c "Mort", its archive checked
against the release's digest, on Apache and PHP 8.4 with no database, with the accounts of the suite, its access rules,
pages with several revisions and a media file), runs the whole suite against it twice on every push and pull request,
checks after each run that the wiki holds what it held before, then runs the assertions that must fail; see
[The test wiki](#the-test-wiki) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in as an account of the users registry, by its handle. The first time in a run through the form, then its session is put back |
| `When I log in with the "editor" user` | Fills and sends the login form with the account's user name and password, and asserts nothing: for scenarios about the login itself |
| `When I log in as "editor" with the password "wrong"` | The login form, with a user name and a password as typed |
| `Given I am not logged in` | The browser forgets its session: a visitor |
| `Then I should be logged in with the "editor" user` | The user tools name that account |
| `When I log out of the wiki` | The "Log Out" of the user tools |
| `Then I should not be logged in` | The user tools offer "Log In" and name nobody |
| `Then the login should be refused with "Sorry, username or password was wrong."` | The login form refused what it was sent |
| `Then the wiki should make no outside requests` | No request of the scenario went to another site |

```gherkin
Scenario: Logging out
  Given I am a logged in user with the "editor" user
  When I log out of the wiki
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, curl, python3, and Node.js 24 or later with npm. The wiki
runs in DDEV's web container; it needs no database.

**1. The wiki.** Either way makes the same wiki: the release 2026-07-14c, the accounts `administrator`, `editor` and
`reader` (password `dD.123123ddd`), the access rules, the pages `start`, `projects:start`, `projects:alpha` (three
revisions), `projects:beta`, `private:plans` and the media file `projects:diagram.png` (see
[The test wiki](#the-test-wiki)).

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/dokuwiki-steps.git
SITE_DIR="$PWD/dokuwiki-site" dokuwiki-steps/.github/scripts/build-ddev-site.sh
```

The wiki answers at `https://dokuwikisteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its DokuWiki plugin
builds the same wiki in a sites folder, on DDEV, Docker Compose or Podman, and wires this pack into the testing setup of
the site. Its accounts are the same three, with the workspace's shared password:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-dokuwiki --with-needs
bash core/scripts/plugins.sh --activate dokuwiki --with-needs
bash core/scripts/plugins.sh --install dokuwiki
bash dev/cmd-dokuwiki-project.sh teamwiki --install --add-users --sample-content
bash dev/cmd-tools-testing.sh teamwiki --run
```

That wiki answers at `https://teamwiki.ddev.site`.

**2. A test project.**

```bash
mkdir wiki-tests && cd wiki-tests
npm init -y
npm install --save-dev webship-js @webship-js/dokuwiki-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/dokuwiki-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://dokuwikisteps.ddev.site',
  // The account that puts back what a scenario changed: one that may edit and delete everywhere.
  manager: 'administrator',
  // The folder of the files a scenario uploads (the pack ships upload-test.png and not-allowed.exe).
  fixtures: 'node_modules/@webship-js/dokuwiki-steps/tests/fixtures',
  users: {
    administrator: { username: 'administrator', password: process.env.WIKI_ADMINISTRATOR_PASSWORD || 'dD.123123ddd' },
    editor: { username: 'editor', password: process.env.WIKI_EDITOR_PASSWORD || 'dD.123123ddd' },
    reader: { username: 'reader', password: process.env.WIKI_READER_PASSWORD || 'dD.123123ddd' },
  },
  // The administration's own security check loads a file of the data folder expecting a 403, and the browser logs
  // that refusal in its console: it is the wiki working as it should, not a fault.
  javascript: { mode: 'warn', levels: ['error'], ignore: 'dont-panic-if-you-see-this-in-your-logs' },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/dokuwiki-steps/tests/features/`) into `tests/features/`, or write one:

```gherkin
Feature: The history
  Scenario: Who changed a page
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    Then the history should list the revision "First draft" by "editor"
```

**5. Run.** Set `LAUNCH_URL` to the wiki's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://dokuwikisteps.ddev.site npx cucumber-js
LAUNCH_URL=https://teamwiki.ddev.site npx cucumber-js         # the Workspace's wiki
npx cucumber-js tests/features/edit.feature                   # one feature
CUCUMBER_TAGS=@media npx cucumber-js                          # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/dokuwiki-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-dokuwiki`](https://webship.co/docs/webship-workspace/1.0.x/plugins/dokuwiki) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-dokuwiki#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Pages and access

| Step | What it does |
| --- | --- |
| `When I open the page "projects:alpha"` / `Given I am on the page "start"` | A page by its id |
| `When I open the page "start" with the action "check"` | A page with an action of the wiki, as a typed address |
| `Then I should see the page "projects:alpha"` | The page shown is that one |
| `Then the page heading should be "Project Alpha"` | Its first heading |
| `Then the page text should contain "…"` / `should not contain` | Its text, without the wiki's frame |
| `Then the page should have the section "Schedule"` / `should not have` | A heading of the page |
| `Then the table of contents should list "Team"` / `When I follow "Team" in the table of contents` | Its table of contents |
| `Then I should be at the section "Team"` | The address is at that section's anchor |
| `Then the page should link to the page "projects:beta"` / `to the missing page "…"` | A link of its text |
| `When I follow the link to the page "projects:beta"` | Follows it |
| `Then the page should be in the namespace "projects"` | Its namespace |
| `Then the page should not exist yet` / `anymore` | A page never written, or deleted |
| `Then the page tools should offer "Edit this page"` / `should not offer` | The page tools of the account |
| `Then the page should be last modified by "editor"` | The footer's account |
| `Then I should be refused access to the page "private:plans"` / `should not be refused` | "Permission Denied" |
| `Then the page "projects:alpha" should be read only` / `should not be read only` | Its editor opens read only |

### Editing

| Step | What it does |
| --- | --- |
| `When I edit the page "sandbox:note"` | Its editor ("Edit this page" or "Create this page"); the page is put back at the end |
| `When I edit the section "Second"` | The section's own "Edit" button |
| `When I set the wikitext to "…"` / `to:` (a doc string) / `When I add the wikitext "…"` | The editor's text |
| `When I select "word" in the editor` + `When I press the "Bold Text" button of the toolbar` | A toolbar button on a selection |
| `Then the wikitext should contain "**word**"` / `should be "…"` | The editor's text |
| `When I preview the page` / `Then the preview should show "…"` | The preview |
| `When I save the page as a minor edit with the summary "Fixed a typo"` | Saves, with "Minor Changes" and a summary or not |
| `When I cancel the edit` | Cancel: nothing saved, the lock goes |
| `Then the edit should be saved` / `Then the page should be created` | Saved, no error |
| `Then the edit should be refused with "blocked text (spam)"` | Refused, the editor keeps the text |
| `Given another account is editing the page "sandbox:shared"` / `Then the page should be locked by "administrator"` | A lock held by another account |
| `Given the page "sandbox:note" has the text "…"` / `has the text:` / `does not exist` | Set up by the manager; put back at the end |

### History and recent changes

| Step | What it does |
| --- | --- |
| `When I open the history of the page "projects:alpha"` | Old revisions |
| `Then the history should list the revision "First draft" by "editor"` / `should not list` | A revision by its summary |
| `Then the history should list 3 revisions` / `Then the newest revision should be "…"` | The count, the current revision |
| `Then the revision "Fixed a typo" should be a minor change` / `should not be` | The minor mark |
| `When I compare the revisions "First draft" and "Added the schedule"` | Ticks both, then "Show differences" |
| `When I compare the revision "First draft" with the current one` | Its "differences to current" link |
| `When I show the differences inline` / `side by side` | The view of the comparison |
| `Then the changes should show "…" added` / `removed` | A line of the comparison |
| `Then the comparison should be between "…" and "…"` | The two revisions compared |
| `When I open the revision "First version"` / `Then I should see an old revision of the page` | An old revision |
| `When I restore this revision` | "Restore", confirmed; put back at the end |
| `When I open the recent changes of pages` / `of media files` | Recent changes |
| `Then the recent changes should show a change to "sandbox:note" with the summary "…" by "editor"` | A change listed |

### Search, sitemap and media

| Step | What it does |
| --- | --- |
| `When I type "alph" in the search box` / `Then the search suggestions should list "alpha (projects)"` | The suggestions |
| `When I search for "schedule"` / `Then the search results should list the page "projects:alpha"` | The search results |
| `Then the search result "projects:alpha" should mention "Schedule"` | A full text hit's words |
| `When I open the sitemap` / `When I open the namespace "projects" in the sitemap` | The sitemap |
| `Then the sitemap should list the page "projects:alpha"` / `the namespace "projects"` | What it lists |
| `When I open the media manager at the namespace "projects"` | The media manager |
| `When I upload the file "upload-test.png" to the namespace "sandbox" as "copy.png"` | An upload; deleted at the end |
| `Then the upload should succeed` / `Then the upload should be refused with "…"` | How it went |
| `Then the namespace "sandbox" should list the file "upload-test.png"` / `should not list` | A namespace's files |
| `When I open the media file "projects:diagram.png"` / `Then the media file should show "Width" as "128"` | A file's details |
| `Then the media file should offer "Delete"` / `When I delete the media file` | Deleting |
| `Then the media manager should not offer the upload to the namespace "projects"` | Upload refused |

### The administration and the error pages

| Step | What it does |
| --- | --- |
| `When I open the administration` / `When I open "User Manager" in the administration` | The administration and its tasks |
| `Then the administration should list "User Manager"` / `should not list` | Its tasks for the account |
| `Then the user manager should list the account "editor" in the group "user"` / `should show 3 accounts` | The user manager |
| `When I filter the user manager by the login "edit"` | Its filter row |
| `When I try to add the account "editor" with the password "…" and the confirmation "…"` | Its add form, for refusals only |
| `Then the account should not be added, with "Sorry, a user with this login already exists."` | The refusal |
| `Then the access rule for "private:*" and "@user" should be "Upload"` | A rule of the access rules |
| `Then the setting "title" should be "Webship test wiki"` | A setting |
| `Then the wiki should show the error "Action unknown: debug"` / `the success "…"` / `the info "…"` | A message of the wiki |
| `Then the wiki should show no error` | No error message |
| `Then the wiki should not serve "/conf/users.auth.php"` | 403 or 404 |
| `Then the media file "projects:no-such-file.png" should not be found` | The fetcher's 404 |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one. The registration and
  the user manager's add form are tried with a taken login or passwords that differ only.
- **What a scenario changes, it puts back**, at its end and even when it fails. The history of a page a scenario created
  and deleted stays (the wiki keeps it); count revisions only on pages a suite never writes.
- **One account per page in the editor**: the wiki locks a page while an account has its editor open. The pack cancels
  an editor left open at the end of a scenario; `TIDY_ONLY=1` removes locks a stopped run left.

## What the wiki does that a suite meets

- A wrong password answers with the HTTP status 403, and so does an error page: the browser logs "Failed to load
  resource" for them, so such scenarios carry `@js-off`. The administration's security check loads a file of the data
  folder expecting 403 on purpose; the pack's `cucumber.js` ignores that one line.
- Logging out needs the security token of the "Log Out" link: an address with `do=logout` alone does nothing.
- "Restore" of an old revision asks "Really restore this version?": the step accepts it.
- The full text search reads an index: the build script fills it (`bin/indexer.php`) for the pages it writes; pages
  saved through the browser are indexed when they are next shown.
- A missing page answers 200 with "This topic does not exist yet" (the default `send404 = 0`).
- Saving the same text again makes no revision; saving no text deletes the page.
- After an upload the uploader has no file input until its tab is opened again: the step opens it every time.

## Users and roles

The accounts this suite signs in as, each with a real role of DokuWiki (the build makes them with its own tools).

| User | Role in DokuWiki | What they can do |
| --- | --- | --- |
| `administrator` | groups admin,user | Superuser: admin, ACL, plugins |
| `editor` | group user | Edits and uploads |
| `reader` | group readers (custom, ACL read) | Reads public pages only |

Roles as DokuWiki documents them: https://www.dokuwiki.org/acl

## Test users

| Handle | Groups | Used for |
| --- | --- | --- |
| `administrator` | admin, user (the superuser) | the administration, deleting a file, putting back what a scenario changed |
| `editor` | user | editing, uploading, the private namespace |
| `reader` | readers | reading the public pages only: the refusals |

## The test wiki

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes it in a DDEV project (`php`, Apache,
PHP 8.4, no database, the web container capped at 1 GB):

1. the release archive, checked against the digest of the release;
2. the settings (`conf/local.php`: the title "Webship test wiki", access rules on, the superuser group `@admin`, no
   update check), the access rules and the three accounts (`conf/acl.auth.php`, `conf/users.auth.php`, bcrypt), and
   `install.php` removed: the wiki's installer writes the same files;
3. the access rules: everybody reads, the `user` group edits and uploads everywhere, the `private` namespace is for the
   `user` group only;
4. the pages, saved through the wiki's own `saveWikiText()` as their accounts with their summaries: `start` (four
   headings), `projects:start`, `projects:alpha` ("First draft" and "Added the schedule" by editor, "Moved the start and
   added the team" by administrator), `projects:beta`, `private:plans`; the media file `projects:diagram.png`;
5. the search index (`bin/indexer.php`).

The site script ([`site/dokuwiki-site.php`](site/dokuwiki-site.php)) reads its password on stdin, never on a command
line. `COUNTS_ONLY=1` prints what the wiki holds (pages, media, accounts, rules, settings, locks, drafts); `TIDY_ONLY=1`
removes the sandbox namespace, locks and drafts.

## Learned from the wiki's own tests

The wiki's own suite (PHPUnit, `_test/` of the release's tag) has no browser tests; its request-level tests gave these
scenarios: a section edit returns to that section (`test/edit_and_save`), saving unchanged text makes no revision and
saving no text deletes the page (`inc/common_saveWikiText`), a lock is not taken from another account
(`lib/exe/ajax_requests`), an upload of a forbidden extension or of a file that exists is refused (`inc/media_upload`),
and the access rules per namespace and group (`inc/auth_aclcheck`). The pack's code is its own.

## The assertions that must fail

[`tests/must-fail/assertions.feature`](tests/must-fail/assertions.feature) asserts what the wiki is not (a wrong
heading, a revision it does not have, an access rule set otherwise …). `npm run test:must-fail` runs them and checks
that each one fails with its message and a hint, so a step that would pass anywhere is caught.

## Logo

The logo is the DokuWiki logo the release ships (`lib/tpl/dokuwiki/images/dokuwiki.svg` of 2026-07-14c), unmodified,
under the GPL-2.0 of DokuWiki. DokuWiki and its logo are its authors'; it is shown only to name the software the pack
tests, and is not covered by the pack's licence.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE).
