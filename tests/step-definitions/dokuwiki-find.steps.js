'use strict';

// Find step definitions: the search box and its suggestions ("Matching pagenames"), the search results page (page
// names and full text hits), and the sitemap of namespaces and pages, whose namespaces open by a request of their own.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./dokuwiki-helpers');

/**
 * Type into the search box of the wiki's header, key by key as a person does; the step waits until the suggestions
 * have come back (or none).
 *
 * Example #1: When I type "alph" in the search box
 * Example #2: When we type "proj" in the search box
 * Example #3: And I type "beta" in the search box
 * Example #4: When I type "syntax" in the search box
 * Example #5: When type "nothing-is-called-this" in the search box
 *
 * Fails with: The wiki's header has no search box.
 * Hint: The default template shows one at the top right.
 */
When(/^(I |we )*type "([^"]*)" in the search box$/, async function (pronounCase, query) {
  const page = this.page;
  if (!(await page.locator('#qsearch__in').count())) await h.go(page, h.pageUrl(this, this.dwPage || 'start'));
  const box = page.locator('#qsearch__in');
  if (!(await box.isVisible().catch(() => false))) throw h.failure(page, 'The wiki\'s header has no search box.', { hint: 'The default template shows one at the top right.' });
  await box.fill('');
  await box.pressSequentially(query, { delay: 40 });
  // The suggestions are asked for a moment after the last key; wait for the answer, then for the list.
  await page.waitForResponse((r) => /lib\/exe\/ajax\.php/.test(r.url()), { timeout: h.WAIT.element }).catch(() => {});
  await h.settle(page);
});

/**
 * The suggestions under the search box list a page (as the wiki shows it: "alpha (projects)"), or do not.
 *
 * Example #1: Then the search suggestions should list "alpha (projects)"
 * Example #2: Then the search suggestions should not list "plans (private)"
 * Example #3: And the search suggestions should list "beta (projects)"
 * Example #4: Then the search suggestions should list "syntax (wiki)"
 * Example #5: * the search suggestions should not list "alpha (projects)"
 *
 * Fails with: The search suggestions do not list "gamma (projects)"; they list: alpha (projects).
 * Hint: The suggestions name pages whose names match; type in the search box first.
 */
Then(/^the search suggestions should( not)* list "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  const out = page.locator('#qsearch__out');
  const items = (await out.isVisible().catch(() => false)) ? (await out.locator('li a').allInnerTexts()).map((t) => t.trim()) : [];
  if (Boolean(not) === items.includes(name)) throw h.failure(page, `The search suggestions ${not ? 'list' : 'do not list'} "${name}"${not ? '' : `; they list: ${items.join(', ') || 'nothing'}`}.`, { hint: 'The suggestions name pages whose names match; type in the search box first.' });
});

/**
 * Search the wiki for words (its search results page).
 *
 * Example #1: When I search for "schedule"
 * Example #2: When we search for "alpha"
 * Example #3: And I search for "Project Beta"
 * Example #4: When I search for "next year"
 * Example #5: When search for "nothing-is-called-this"
 *
 */
When(/^(I |we )*search for "([^"]*)"$/, async function (pronounCase, query) {
  await h.go(this.page, h.pageUrl(this, this.dwPage || 'start', { do: 'search', q: query }));
});

/**
 * The search results list a page (by its id), among the matching page names or the full text hits, or do not.
 *
 * Example #1: Then the search results should list the page "projects:alpha"
 * Example #2: Then the search results should not list the page "private:plans"
 * Example #3: And the search results should list the page "projects:beta"
 * Example #4: Then the search results should list the page "start"
 * Example #5: * the search results should not list the page "projects:alpha"
 *
 * Fails with: The search results do not list the page "projects:gamma"; they list: projects:alpha.
 * Hint: The search reads the wiki's index; the pages a build writes need it built (bin/indexer.php).
 */
Then(/^the search results should( not)* list the page "([^"]*)"$/, async function (not, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const ids = [...new Set(await page.locator('#dokuwiki__content .search_quickhits a, #dokuwiki__content .search_fulltextresult a, #dokuwiki__content dl.search_results dt a').evaluateAll((as) => as.map((a) => a.getAttribute('data-wiki-id') || a.getAttribute('title') || '')))].filter(Boolean);
  if (Boolean(not) === ids.includes(wanted)) throw h.failure(page, `The search results ${not ? 'list' : 'do not list'} the page "${wanted}"${not ? '' : `; they list: ${ids.join(', ') || 'nothing'}`}.`, { hint: 'The search reads the wiki\'s index; the pages a build writes need it built (bin/indexer.php).' });
});

/**
 * The full text hit of a page shows this piece of its text.
 *
 * Example #1: Then the search result "projects:alpha" should mention "The work starts in summer"
 * Example #2: Then the search result "projects:beta" should mention "follows Project Alpha"
 * Example #3: And the search result "projects:alpha" should mention "Schedule"
 * Example #4: Then the search result "start" should mention "test site"
 * Example #5: * the search result "projects:alpha" should mention "first project"
 *
 * Fails with: The search result "projects:alpha" does not mention "in winter": "… The work starts in summer. …"
 * Hint: A full text hit shows the words around the match.
 */
Then(/^the search result "([^"]*)" should mention "([^"]*)"$/, async function (id, expected) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const snippet = await page.evaluate((wanted) => {
    const a = [...document.querySelectorAll('#dokuwiki__content .search_fulltextresult a, #dokuwiki__content dl.search_results dt a')].find((x) => (x.getAttribute('data-wiki-id') || x.getAttribute('title')) === wanted);
    if (!a) return null;
    // A hit: its page link (dt), then its meta (hits, last modified) and its snippet of the text (dd.snippet).
    const hit = a.closest('.search_fullpage_result') || a.closest('dt').parentElement;
    const snippet = hit && hit.querySelector('dd.snippet');
    return ((snippet || hit || a).innerText || '').replace(/\s+/g, ' ').trim();
  }, wanted);
  if (snippet === null) throw h.failure(page, `The search results have no full text hit for "${wanted}".`, { hint: 'Search first: When I search for "…".' });
  if (!snippet.includes(expected)) throw h.failure(page, `The search result "${wanted}" does not mention "${expected}": "${snippet.slice(0, 160)}"`, { hint: 'A full text hit shows the words around the match.' });
});

/**
 * Open the sitemap of the wiki (its index of namespaces and pages).
 *
 * Example #1: When I open the sitemap
 * Example #2: When we open the sitemap
 * Example #3: And I open the sitemap
 * Example #4: Given I open the sitemap
 * Example #5: * we open the sitemap
 *
 */
When(/^(?:I|we) open the sitemap$/, async function () {
  await h.go(this.page, h.pageUrl(this, 'start', { do: 'index' }));
});

/**
 * Open a namespace of the sitemap (click it); the step waits until its pages have come in.
 *
 * Example #1: When I open the namespace "projects" in the sitemap
 * Example #2: When we open the namespace "wiki" in the sitemap
 * Example #3: And I open the namespace "private" in the sitemap
 * Example #4: When I open the namespace "playground" in the sitemap
 * Example #5: When open the namespace "projects" in the sitemap
 *
 * Fails with: The sitemap has no namespace "archive"; it has: playground, private, projects, wiki.
 * Hint: Open the sitemap first: When I open the sitemap.
 */
When(/^(I |we )*open the namespace "([^"]*)" in the sitemap$/, async function (pronounCase, ns) {
  const page = this.page;
  const wanted = h.cleanId(ns);
  const link = page.locator(`#index__tree a.idx_dir[title="${wanted}"]`).first();
  if (!(await link.count())) {
    const all = await page.locator('#index__tree a.idx_dir').evaluateAll((as) => as.map((a) => a.getAttribute('title')));
    throw h.failure(page, `The sitemap has no namespace "${wanted}"; it has: ${all.join(', ') || 'none'}.`, { hint: 'Open the sitemap first: When I open the sitemap.' });
  }
  const item = link.locator('xpath=ancestor::li[1]');
  if (!/\bopen\b/.test((await item.getAttribute('class')) || '')) {
    await link.click();
    await page.waitForFunction((el) => el.classList.contains('open') && el.querySelector('ul'), await item.elementHandle(), { timeout: h.WAIT.request }).catch(() => {});
    await h.settle(page);
  }
});

/**
 * The sitemap lists a page or a namespace (by its id), or does not.
 *
 * Example #1: Then the sitemap should list the page "projects:alpha"
 * Example #2: Then the sitemap should list the namespace "projects"
 * Example #3: And the sitemap should not list the page "private:plans"
 * Example #4: Then the sitemap should list the page "start"
 * Example #5: * the sitemap should list the namespace "private"
 *
 * Fails with: The sitemap does not list the page "projects:gamma"; it lists: start, projects:alpha, projects:beta, projects:start.
 * Hint: A namespace's pages show once it is open: When I open the namespace "…" in the sitemap.
 */
Then(/^the sitemap should( not)* list the (page|namespace) "([^"]*)"$/, async function (not, kind, id) {
  const page = this.page;
  const wanted = h.cleanId(id);
  const selector = kind === 'page' ? '#index__tree a:not(.idx_dir)' : '#index__tree a.idx_dir';
  const ids = await page.locator(selector).evaluateAll((as) => as.map((a) => a.getAttribute('data-wiki-id') || a.getAttribute('title') || ''));
  if (Boolean(not) === ids.includes(wanted)) throw h.failure(page, `The sitemap ${not ? 'lists' : 'does not list'} the ${kind} "${wanted}"${not ? '' : `; it lists: ${ids.join(', ') || 'nothing'}`}.`, { hint: 'A namespace\'s pages show once it is open: When I open the namespace "…" in the sitemap.' });
});
