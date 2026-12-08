'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions, only hooks: one that notes every request a page sends (for "no
// outside requests"), and one that puts back at the end of a scenario what the scenario changed: a page it created is
// deleted again (the wiki deletes a page saved with no text), a page it changed gets its text back, a file it uploaded
// is deleted, and an editor left open is cancelled so its lock goes. It holds what the steps share, and what a project
// can require for steps of its own: the settings (worldParameters), the users registry, signing in with a session kept
// per account, the waits on the wiki's own signals, and the masking of every secret.
//
// The waits: the wiki renders its pages on the server; its scripts (the quick search, the sitemap, the media manager)
// send their requests through jQuery, whose `jQuery.active` count is 0 when every request has come back. A step waits
// for the page's load and for that count, never on the clock.

const { Before, After } = require('@cucumber/cucumber');
const path = require('path');
const fs = require('fs');
const webship = require('webship-js/tests/step-definitions/webship');

// The scenario that runs now: a failure's whole text is masked.
let current = null;

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
// The step timeout is webship-js's (45 s): a step's waits stay well within it.
const WAIT = { element: 10000, request: 20000, page: 30000 };

// The sessions of the accounts, by handle, for the run: an account goes through the login form once, and its
// session's cookies are put back after that.
const sessions = new Map();

/** webship-js's failure, its whole message masked. */
function failure(page, message, options) {
  const e = webship.failure(page, message, options);
  if (current && e && e.message) e.message = hide(current, e.message);
  return e;
}

/** webship-js's friendly error (a mistake in the feature or the configuration), its whole message masked. */
function friendly(options) {
  const e = webship.friendly(options);
  if (current && e && e.message) e.message = hide(current, e.message);
  return e;
}

/** Every secret taken out of a text: the passwords of the registry, security tokens and authentication tokens. */
function hide(world, text) {
  let out = String(text === undefined || text === null ? '' : text);
  for (const s of (world && world.dwSecrets) || []) if (s && s.length >= 6) out = out.split(s).join('…');
  return out
    .replace(/(sectok=)[0-9a-f]{16,}/gi, '$1…')
    .replace(/eyJ[\w-]+\.eyJ[\w-]+\.[\w/+=-]+/g, '…');
}

/** The wiki's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const url = (world.parameters && world.parameters.launchUrl) || '';
  if (!url) throw friendly({ message: 'No launch URL is set, so the wiki has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  return String(url).replace(/\/+$/, '');
}

/**
 * The settings of the pack in worldParameters: `manager` (the handle of the users registry that puts back what a
 * scenario changed, "administrator" by default) and `fixtures` (the folder of the files a scenario uploads,
 * "tests/fixtures" by default, or the pack's own).
 */
function settings(world) {
  const p = world.parameters || {};
  return {
    manager: p.manager || 'administrator',
    fixtures: p.fixtures || 'tests/fixtures',
  };
}

/** The address of a page of the wiki (its id), with an action and other parameters. */
function pageUrl(world, id, params = {}) {
  const query = new URLSearchParams({ id: id || 'start', ...params });
  return `${base(world)}/doku.php?${query.toString().replace(/%3A/gi, ':')}`;
}

/** A wiki page id as the wiki cleans it: lower case, spaces as underscores, no leading colon. */
function cleanId(id) {
  return String(id || '').trim().toLowerCase().replace(/\s+/g, '_').replace(/^:+/, '');
}

/** An account of the users registry (worldParameters.users) by its handle; its password is noted as a secret. */
function resolveUser(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const user = users[handle];
  if (!user) {
    throw friendly({ message: `The users registry has no account "${handle}".`, hint: `Add it to worldParameters.users in cucumber.js; it has ${Object.keys(users).map((u) => `"${u}"`).join(', ') || 'none'}.` });
  }
  if (!user.username || !user.password) throw friendly({ message: `The account "${handle}" of the users registry has no username or password.`, hint: 'Give it both in worldParameters.users.' });
  if (!world.dwSecrets.includes(user.password)) world.dwSecrets.push(user.password);
  return user;
}

/** A file to upload: an absolute path, a path from the project, or a file of the fixtures folder (or the pack's). */
function fixture(world, name) {
  const tries = [name, path.resolve(name), path.resolve(settings(world).fixtures, name), path.resolve(__dirname, '..', 'fixtures', name)];
  const found = tries.find((f) => path.isAbsolute(f) && fs.existsSync(f) && fs.statSync(f).isFile());
  if (!found) throw friendly({ message: `There is no file "${name}" to upload.`, hint: `Put it in ${settings(world).fixtures} (worldParameters.fixtures), or give its path.` });
  return found;
}

/** Wait until fn() gives a truthy value (polled every 100 ms within the budget); returns the last value. */
async function until(fn, budget = WAIT.element) {
  const end = Date.now() + budget;
  let value;
  for (;;) {
    try { value = await fn(); } catch (e) { value = undefined; }
    if (value || Date.now() > end) return value;
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** A page's or an element's text, its whitespace folded. */
async function text(locator) {
  return (await locator.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
}

/** Wait until the page has loaded and its scripts have no request out (jQuery.active 0), twice in a row. */
async function settle(page, budget = WAIT.page) {
  await page.waitForLoadState('load', { timeout: budget }).catch(() => {});
  let quiet = 0;
  const done = await until(async () => {
    const busy = await page.evaluate(() => (typeof window.jQuery !== 'undefined' && window.jQuery.active > 0)).catch(() => true);
    quiet = busy ? 0 : quiet + 1;
    return quiet >= 2;
  }, budget);
  if (!done) throw failure(page, 'The wiki\'s page kept a request open.', { hint: 'Open the page in a browser and look at what keeps loading.' });
}

/** Open an address of the wiki and wait until its page has settled; returns the response. */
async function go(page, url) {
  let response = null;
  for (let i = 0; ; i += 1) {
    try {
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: WAIT.page });
      break;
    } catch (e) {
      // A redirect of the wiki's own (after a login, a save) cuts the first navigation short.
      if (i >= 2 || !/ERR_ABORTED|interrupted/i.test(e.message)) throw e;
    }
  }
  await settle(page);
  return response;
}

/**
 * Click something that sends a form or follows a link, and wait until the browser has gone to the next page (its main
 * frame navigated: a page that is already loaded would otherwise count as the next one) and that page has settled.
 */
async function clickAndSettle(page, locator) {
  await Promise.all([
    page.waitForEvent('framenavigated', { predicate: (f) => f === page.mainFrame(), timeout: WAIT.page }).catch(() => {}),
    locator.click(),
  ]);
  await page.waitForLoadState('load', { timeout: WAIT.page }).catch(() => {});
  await settle(page);
}

/** The text of the page's content area (without the wiki's frame). */
async function content(page) {
  for (const s of ['#dokuwiki__content .page', '#dokuwiki__content', 'main', 'body']) {
    const l = page.locator(s).first();
    if (await l.count()) return text(l);
  }
  return '';
}

/** The messages the wiki shows, of a kind (error, success, info, notify) or of every kind, as texts. */
async function messages(page, kind) {
  const kinds = kind ? [kind] : ['error', 'success', 'info', 'notify'];
  return page.evaluate((kinds) => kinds.flatMap((k) => [...document.querySelectorAll(`div.${k}`)]
    .filter((e) => e.offsetParent !== null || e.getClientRects().length)
    .map((e) => e.innerText.replace(/\s+/g, ' ').trim())).filter(Boolean), kinds).catch(() => []);
}

/** Who the page is logged in as (the login name in the user tools: "Logged in as: Editor (editor)"), or ''. */
async function whoAmI(page) {
  return page.evaluate(() => {
    const tools = document.querySelector('#dokuwiki__usertools, .user-tools, #dokuwiki__header');
    const logout = document.querySelector('a[href*="do=logout"], a.action.logout');
    if (!logout) return '';
    const bdi = tools && tools.querySelector('.user bdi:last-of-type');
    const said = ((tools && tools.innerText) || '').match(/\(([^()\s]+)\)/);
    return (said && said[1]) || (bdi && bdi.innerText.trim()) || '?';
  }).catch(() => '');
}

/** Forget the browser's session: a visitor. */
async function dropSession(world) {
  const host = new URL(base(world)).hostname;
  await world.page.context().clearCookies({ domain: host }).catch(async () => {
    // An older Playwright has no filter: take the wiki's cookies out one by one.
    const keep = (await world.page.context().cookies()).filter((c) => !host.endsWith(c.domain.replace(/^\./, '')));
    await world.page.context().clearCookies();
    if (keep.length) await world.page.context().addCookies(keep);
  });
  world.dwSignedIn = '';
}

/** Fill in the login form with a user name and a password, and send it. It asserts nothing. */
async function submitLogin(page, url, username, password) {
  await go(page, url);
  const form = page.locator('#dw__login');
  await form.locator('input[name="u"]').waitFor({ state: 'visible', timeout: WAIT.element }).catch(() => {
    throw failure(page, 'The login page shows no login form.', { hint: 'Log out first ("Given I am not logged in"); a logged-in browser gets no form.' });
  });
  await form.locator('input[name="u"]').fill(username);
  await form.locator('input[name="p"]').fill(password);
  await clickAndSettle(page, form.locator('button[type="submit"]').first());
}

/**
 * Log in with an account of the users registry: the first time in a run through the form, after that by putting its
 * session back. Either way the page must then name that account.
 */
async function signInAs(world, handle) {
  const page = world.page;
  const user = resolveUser(world, handle);
  if (world.dwSignedIn === handle && (await whoAmI(page)) === user.username) return;
  await dropSession(world);
  const kept = sessions.get(handle);
  if (kept) {
    await page.context().addCookies(kept);
    await go(page, pageUrl(world, 'start'));
    if ((await whoAmI(page)) === user.username) { world.dwSignedIn = handle; return; }
    sessions.delete(handle);
    await dropSession(world);
  }
  await submitLogin(page, pageUrl(world, 'start', { do: 'login' }), user.username, user.password);
  const who = await until(() => whoAmI(page), WAIT.element);
  if (who !== user.username) {
    const said = (await messages(page, 'error')).join(' ');
    throw failure(page, `The "${handle}" user could not log in${said ? `: ${said}` : '.'}`, { hint: `Check its user name and password in worldParameters.users; the build of the wiki makes the account "${user.username}".` });
  }
  const host = new URL(base(world)).hostname;
  sessions.set(handle, (await page.context().cookies()).filter((c) => host.endsWith(c.domain.replace(/^\./, ''))));
  world.dwSignedIn = handle;
}

/**
 * The raw text of a page as the wiki serves it to whoever the page is logged in as (the action export_raw, plain
 * text), or null when it serves a page instead: the page does not exist, or the account may not read it.
 */
async function rawText(page, world, id) {
  return page.evaluate(async (url) => {
    const r = await fetch(url, { credentials: 'same-origin' });
    return r.ok && /^text\/plain/.test(r.headers.get('content-type') || '') ? r.text() : null;
  }, pageUrl(world, id, { do: 'export_raw' }));
}

/** Whether the editor is open on the page (a textarea that can be written in). */
async function editorOpen(page) {
  const ta = page.locator('#wiki__text');
  return (await ta.isVisible().catch(() => false)) && !(await ta.getAttribute('readonly').catch(() => null));
}

/**
 * Save a page with a text and a summary through the editor of a page already logged in; an empty text deletes the
 * page. Fails if the editor does not open (read only, locked) or the wiki refuses the save.
 */
async function saveThroughEditor(page, world, id, body, summary) {
  await go(page, pageUrl(world, id, { do: 'edit' }));
  if (!(await editorOpen(page))) {
    throw failure(page, `The editor of the page "${id}" did not open: ${(await content(page)).slice(0, 200)}`, { hint: 'The account needs the right to edit the page, and nobody else may hold its lock.' });
  }
  await page.locator('#wiki__text').fill(body);
  await page.locator('#edit__summary').fill(summary || '');
  await clickAndSettle(page, page.locator('#edbtn__save'));
  const errors = await messages(page, 'error');
  if (await editorOpen(page)) throw failure(page, `The wiki did not save the page "${id}"${errors.length ? `: ${errors.join(' ')}` : '.'}`, { hint: 'Read the message above the editor.' });
}

/** A browser context of its own, logged in as an account of the registry; the scenario's own browser is left alone. */
async function contextAs(world, handle) {
  const user = resolveUser(world, handle);
  const context = await world.page.context().browser().newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await submitLogin(page, pageUrl(world, 'start', { do: 'login' }), user.username, user.password);
  if ((await whoAmI(page)) !== user.username) {
    await context.close().catch(() => {});
    throw failure(world.page, `The "${handle}" user could not log in in a browser of its own.`, { hint: 'Check its user name and password in worldParameters.users.' });
  }
  return { context, page };
}

/** Work as the manager (worldParameters.manager) in a browser context of its own. */
async function asManager(world, fn) {
  const { context, page } = await contextAs(world, settings(world).manager);
  try {
    return await fn(page);
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Note a page the scenario is about to change, with the text it has now, so that the end of the scenario puts it back
 * (a page that did not exist is deleted again). Read by the manager, who may read every page.
 */
async function notePage(world, id, knownText) {
  if (world.dwPages.has(id)) return;
  const before = knownText !== undefined && knownText !== null ? knownText : await asManager(world, (page) => rawText(page, world, id));
  world.dwPages.set(id, before || '');
}

/** The editor of a page opened by another account (the manager), kept open until the scenario ends: its lock holds. */
async function holdLock(world, id) {
  const held = await contextAs(world, settings(world).manager);
  await go(held.page, pageUrl(world, id, { do: 'edit' }));
  world.dwHeld.push(held);
  if (!(await editorOpen(held.page))) throw failure(held.page, `Another account could not open the editor of the page "${id}".`, { hint: 'The page may already be locked by the scenario\'s own browser.' });
}

/** Cancel an open editor (its lock goes), on a page of any browser. */
async function cancelEditor(page) {
  const cancel = page.locator('#dw__editform button[name="do[cancel]"]');
  if (await cancel.isVisible().catch(() => false)) await clickAndSettle(page, cancel).catch(() => {});
}

Before(function () {
  current = this;
  this.dwSecrets = [];
  this.dwSignedIn = '';
  // What the scenario changed, put back after it: page id => the text it had ('' = none), uploaded media ids, and the
  // browsers of other accounts that hold a lock.
  this.dwPages = new Map();
  this.dwMedia = new Set();
  this.dwHeld = [];
  this.dwRequests = [];
  if (this.page) this.page.on('request', (r) => this.dwRequests.push(r.url()));
});

After(async function () {
  if (this.page) await cancelEditor(this.page).catch(() => {});
  for (const held of this.dwHeld || []) {
    await cancelEditor(held.page).catch(() => {});
    await held.context.close().catch(() => {});
  }
  const pages = this.dwPages;
  const media = this.dwMedia;
  if (!this.page || ((!pages || !pages.size) && (!media || !media.size))) return;
  await asManager(this, async (page) => {
    for (const [id, before] of pages) {
      const now = (await rawText(page, this, id)) || '';
      if (now.replace(/\s+$/, '') === before.replace(/\s+$/, '')) continue;
      await saveThroughEditor(page, this, id, before, before ? 'Put back by the test suite' : 'Removed by the test suite');
    }
    for (const mediaId of media) {
      const ns = mediaId.includes(':') ? mediaId.slice(0, mediaId.lastIndexOf(':')) : '';
      await go(page, pageUrl(this, 'start', { do: 'media', ns, image: mediaId, tab_details: 'view', tab_files: 'files' }));
      const del = page.locator('#mediamanager__btn_delete button');
      if (await del.isVisible().catch(() => false)) await clickAndSettle(page, del);
    }
  });
});

module.exports = {
  WAIT, failure, friendly, hide, base, settings, pageUrl, cleanId, resolveUser, fixture, until, text, settle, go,
  clickAndSettle, content, messages, whoAmI, dropSession, submitLogin, signInAs, rawText, editorOpen, saveThroughEditor,
  contextAs, asManager, notePage, holdLock, cancelEditor,
};
