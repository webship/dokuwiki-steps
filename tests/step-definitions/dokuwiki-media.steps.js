'use strict';

// Media step definitions: the media manager at a namespace, uploading a file (and the refusals: a file that exists, a
// forbidden extension), the files a namespace lists, a file's details, and deleting one. A file a scenario uploads is
// deleted by the manager account when the scenario ends.

const { When, Then } = require('@cucumber/cucumber');
const path = require('path');
const h = require('./dokuwiki-helpers');

/** Open the media manager at a namespace, on one of its tabs (files, upload, search). */
async function openManager(world, ns, tab = 'files') {
  world.dwMediaNs = ns;
  await h.go(world.page, h.pageUrl(world, 'start', { do: 'media', ns, tab_files: tab }));
  if (!(await world.page.locator('#mediamanager__page').isVisible().catch(() => false))) {
    throw h.failure(world.page, 'The wiki shows no media manager.', { hint: 'The media manager needs an account that may read the namespace.' });
  }
}

/**
 * Open the media manager, at a namespace ("" for the root) or at the root.
 *
 * Example #1: When I open the media manager at the namespace "projects"
 * Example #2: When I open the media manager
 * Example #3: And we open the media manager at the namespace "sandbox"
 * Example #4: When I open the media manager at the namespace "wiki"
 * Example #5: When open the media manager at the namespace "projects"
 *
 * Fails with: The wiki shows no media manager.
 * Hint: The media manager needs an account that may read the namespace.
 */
When(/^(I |we )*open the media manager(?: at the namespace "([^"]*)")?$/, async function (pronounCase, ns) {
  await openManager(this, h.cleanId(ns || ''));
});

/**
 * Upload a file (of the fixtures folder, worldParameters.fixtures, or a path) to a namespace with the media manager's
 * Upload tab, under its own name or another; the step waits until the uploader says how it went. A file uploaded is
 * deleted again when the scenario ends.
 *
 * Example #1: When I upload the file "upload-test.png" to the namespace "sandbox"
 * Example #2: When I upload the file "upload-test.png" to the namespace "sandbox" as "diagram-copy.png"
 * Example #3: And we upload the file "not-allowed.exe" to the namespace "sandbox"
 * Example #4: When I upload the file "upload-test.png" to the namespace "projects" as "diagram.png"
 * Example #5: When upload the file "upload-test.png" to the namespace "sandbox"
 *
 * Fails with: The media manager offers no upload: the account may not upload to the namespace "projects".
 * Hint: Uploading needs the Upload right (8) on the namespace.
 */
When(/^(I |we )*upload the file "([^"]*)" to the namespace "([^"]*)"(?: as "([^"]*)")?$/, async function (pronounCase, file, ns, as) {
  const page = this.page;
  const wanted = h.cleanId(ns);
  const source = h.fixture(this, file);
  await openManager(this, wanted, 'upload');
  const input = page.locator('#mediamanager__uploader input[type="file"]');
  if (!(await input.count())) throw h.failure(page, `The media manager offers no upload: the account may not upload to the namespace "${wanted}".`, { hint: 'Uploading needs the Upload right (8) on the namespace.' });
  await input.setInputFiles(source);
  const name = as || path.basename(source);
  if (as) await page.locator('.qq-upload-list .qq-upload-name-input').first().fill(as);
  await page.locator('#mediamanager__upload_button').click();
  await page.waitForFunction(() => document.querySelector('.qq-upload-list li.qq-upload-success, .qq-upload-list li.qq-upload-fail'), null, { timeout: h.WAIT.request });
  await h.settle(page);
  const mediaId = `${wanted ? `${wanted}:` : ''}${h.cleanId(name)}`;
  this.dwUpload = { id: mediaId, ok: await page.locator('.qq-upload-list li.qq-upload-success').count() > 0 };
  if (this.dwUpload.ok) this.dwMedia.add(mediaId);
});

/**
 * The last upload went through: the uploader marks the file done.
 *
 * Example #1: Then the upload should succeed
 * Example #2: And the upload should succeed
 * Example #3: Then the upload should succeed
 * Example #4: * the upload should succeed
 * Example #5: Then the upload should succeed
 *
 * Fails with: The upload did not succeed: File already exists. Nothing done.
 * Hint: Read the uploader's message; tick "Overwrite existing files" to replace a file.
 */
Then(/^the upload should succeed$/, async function () {
  const page = this.page;
  if (!this.dwUpload) throw h.friendly({ message: 'Nothing was uploaded yet.', hint: 'Upload first: When I upload the file "…" to the namespace "…".' });
  if (!this.dwUpload.ok) throw h.failure(page, `The upload did not succeed: ${await h.text(page.locator('.qq-upload-list .qq-upload-failed-text').first())}`, { hint: 'Read the uploader\'s message; tick "Overwrite existing files" to replace a file.' });
});

/**
 * The last upload was refused, with this message of the uploader.
 *
 * Example #1: Then the upload should be refused with "File already exists. Nothing done."
 * Example #2: Then the upload should be refused with "This file extension is forbidden!"
 * Example #3: And the upload should be refused with "already exists"
 * Example #4: Then the upload should be refused with "Upload denied"
 * Example #5: * the upload should be refused with "forbidden"
 *
 * Fails with: The upload was not refused: the uploader marks "upload-test.png" done.
 * Hint: The wiki refuses a file that exists (unless overwritten) and an extension it does not allow (mime.conf).
 */
Then(/^the upload should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  if (!this.dwUpload) throw h.friendly({ message: 'Nothing was uploaded yet.', hint: 'Upload first: When I upload the file "…" to the namespace "…".' });
  const said = await h.text(page.locator('.qq-upload-list li.qq-upload-fail .qq-upload-failed-text').first());
  if (this.dwUpload.ok || !said.includes(expected)) {
    throw h.failure(page, this.dwUpload.ok ? `The upload was not refused: the uploader marks "${this.dwUpload.id.split(':').pop()}" done.` : `The upload was refused, but not with "${expected}": ${said}`, { hint: 'The wiki refuses a file that exists (unless overwritten) and an extension it does not allow (mime.conf).' });
  }
});

/**
 * The media manager's list of a namespace shows this file, or does not.
 *
 * Example #1: Then the namespace "sandbox" should list the file "upload-test.png"
 * Example #2: Then the namespace "projects" should list the file "diagram.png"
 * Example #3: And the namespace "sandbox" should not list the file "not-allowed.exe"
 * Example #4: Then the namespace "wiki" should list the file "logo.png"
 * Example #5: * the namespace "sandbox" should not list the file "upload-test.png"
 *
 * Fails with: The namespace "projects" does not list the file "photo.png"; it lists: diagram.png.
 * Hint: The media manager lists a namespace's files on its "Media Files" tab.
 */
Then(/^the namespace "([^"]*)" should( not)* list the file "([^"]*)"$/, async function (ns, not, file) {
  const page = this.page;
  await openManager(this, h.cleanId(ns), 'files');
  const files = (await page.locator('#mediamanager__page .panel.filelist .panelContent dd.name a, #mediamanager__page .panel.filelist .panelContent .name a').allInnerTexts()).map((t) => t.trim());
  if (Boolean(not) === files.includes(file)) throw h.failure(page, `The namespace "${ns}" ${not ? 'lists' : 'does not list'} the file "${file}"${not ? '' : `; it lists: ${files.join(', ') || 'nothing'}`}.`, { hint: 'The media manager lists a namespace\'s files on its "Media Files" tab.' });
});

/**
 * Open the details of a media file (by its id, with its namespace) in the media manager.
 *
 * Example #1: When I open the media file "projects:diagram.png"
 * Example #2: When we open the media file "sandbox:upload-test.png"
 * Example #3: And I open the media file "wiki:logo.png"
 * Example #4: When I open the media file "projects:diagram.png"
 * Example #5: When open the media file "sandbox:upload-test.png"
 *
 */
When(/^(I |we )*open the media file "([^"]*)"$/, async function (pronounCase, id) {
  const wanted = h.cleanId(id);
  const ns = wanted.includes(':') ? wanted.slice(0, wanted.lastIndexOf(':')) : '';
  this.dwMediaFile = wanted;
  await h.go(this.page, h.pageUrl(this, 'start', { do: 'media', ns, image: wanted, tab_details: 'view', tab_files: 'files' }));
});

/**
 * The details of the media file show this value for a field (Filename, Format, Size, Width, Height, Date).
 *
 * Example #1: Then the media file should show "Width" as "128"
 * Example #2: Then the media file should show "Format" as "PNG"
 * Example #3: And the media file should show "Filename" as "diagram.png"
 * Example #4: Then the media file should show "Height" as "48"
 * Example #5: * the media file should show "Width" as "64"
 *
 * Fails with: The media file shows "Width" as "128", not "64".
 * Hint: Open the file first: When I open the media file "…".
 */
Then(/^the media file should show "([^"]*)" as "([^"]*)"$/, async function (field, expected) {
  const page = this.page;
  const values = await page.locator('#mediamanager__page .panel.file dl dt, #mediamanager__page .panel.file .img_detail dt').evaluateAll((dts) => Object.fromEntries(dts.map((dt) => [dt.innerText.replace(/:\s*$/, '').trim(), ((dt.nextElementSibling || {}).innerText || '').trim()])));
  if (!(field in values)) throw h.failure(page, `The media file shows no "${field}"; it shows: ${Object.keys(values).join(', ') || 'nothing'}.`, { hint: 'Open the file first: When I open the media file "…".' });
  if (values[field] !== expected) throw h.failure(page, `The media file shows "${field}" as "${values[field]}", not "${expected}".`, { hint: 'Open the file first: When I open the media file "…".' });
});

/**
 * The details of the media file offer to delete it, or do not (deleting needs the Delete right, 16).
 *
 * Example #1: Then the media file should offer "Delete"
 * Example #2: Then the media file should not offer "Delete"
 * Example #3: And the media file should offer "Upload new version"
 * Example #4: Then the media file should not offer "Upload new version"
 * Example #5: * the media file should offer "Delete"
 *
 * Fails with: The media file offers "Delete".
 * Hint: The access rules decide: Upload (8) replaces a file, Delete (16) removes one.
 */
Then(/^the media file should( not)* offer "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  const buttons = (await page.locator('#mediamanager__page .panel.file form button').allInnerTexts()).map((t) => t.trim());
  if (Boolean(not) === buttons.includes(name)) throw h.failure(page, `The media file ${not ? 'offers' : 'does not offer'} "${name}"${not ? '' : `; it offers: ${buttons.join(', ') || 'nothing'}`}.`, { hint: 'The access rules decide: Upload (8) replaces a file, Delete (16) removes one.' });
});

/**
 * Delete the media file shown, confirming the wiki's question; the step waits for its message.
 *
 * Example #1: When I delete the media file
 * Example #2: When we delete the media file
 * Example #3: And I delete the media file
 * Example #4: Then I delete the media file
 * Example #5: * we delete the media file
 *
 * Fails with: The media file shown offers no "Delete".
 * Hint: Deleting needs the Delete right (16) on the namespace.
 */
When(/^(?:I|we) delete the media file$/, async function () {
  const page = this.page;
  const del = page.locator('#mediamanager__btn_delete button');
  if (!(await del.isVisible().catch(() => false))) throw h.failure(page, 'The media file shown offers no "Delete".', { hint: 'Deleting needs the Delete right (16) on the namespace.' });
  page.once('dialog', (d) => d.accept().catch(() => {}));
  await h.clickAndSettle(page, del);
  if (this.dwMediaFile) this.dwMedia.delete(this.dwMediaFile);
});

/**
 * The media manager's Upload tab at a namespace offers the uploader to the account, or does not (it needs the Upload
 * right, 8).
 *
 * Example #1: Then the media manager should not offer the upload to the namespace "projects"
 * Example #2: Then the media manager should offer the upload to the namespace "sandbox"
 * Example #3: And the media manager should offer the upload to the namespace "projects"
 * Example #4: Then the media manager should not offer the upload to the namespace "sandbox"
 * Example #5: * the media manager should offer the upload to the namespace "sandbox"
 *
 * Fails with: The media manager offers the upload to the namespace "projects".
 * Hint: The access rules decide: uploading needs the Upload right (8).
 */
Then(/^the media manager should( not)* offer the upload to the namespace "([^"]*)"$/, async function (not, ns) {
  const page = this.page;
  await openManager(this, h.cleanId(ns), 'upload');
  const offered = (await page.locator('#mediamanager__uploader input[type="file"]').count()) > 0;
  if (Boolean(not) === offered) throw h.failure(page, `The media manager ${offered ? 'offers' : 'does not offer'} the upload to the namespace "${ns}".`, { hint: 'The access rules decide: uploading needs the Upload right (8).' });
});
