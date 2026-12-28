import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { parseBuffer } from 'music-metadata';

const base = new URL(process.env.SHIPSITE_URL);
const browserName = process.env.SHIPSITE_BROWSER || 'chromium';
const report = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };
const browser = await (browserName === 'webkit' ? webkit : chromium).launch();
const control = (name, detail) => report.controls.push({ name, ok: true, detail });
const makeFile = (name, buffer) => ({ name, buffer, mimeType: 'audio/mpeg' });
const primary = '[data-tool-primary]';
const diff = '#track-preview';
const text = (locator, value) => locator.getByText(value, { exact: true }).first().waitFor();
const overflow = async page => {
  const width = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  if (width.document > width.viewport) report.overflow.push({ route: new URL(page.url()).pathname, ...width });
};
const pending = new Map();
async function settle(context) {
  for (const page of context.pages()) await page.waitForLoadState('networkidle', {timeout:30000});
  const deadline=Date.now()+30000;
  while ([...pending.values()].some(meta=>meta.context===context)) {
    if(Date.now()>deadline) throw Error('Requests did not settle: '+[...pending.values()].filter(x=>x.context===context).map(x=>x.detail).join('; '));
    await new Promise(r=>setTimeout(r,50));
  }
}
async function openPage(context, route) {
  const page = await context.newPage();
  let step='opening '+route;
  await page.exposeFunction('traceVisitorStep',label=>{step=label});
  await page.addInitScript(()=>{for(const type of ['click','change','submit']) document.addEventListener(type,event=>{const el=event.target.closest?.('button,a,input,select,form,label,summary'); if(el) void window.traceVisitorStep(type+' '+(el.getAttribute('aria-label')||el.id||el.name||el.textContent?.trim().slice(0,65)||el.tagName))},true)});
  page.on('request',r=>{if(new URL(r.url()).origin===base.origin)pending.set(r,{context,detail:`${route} [${step}] ${r.method()} ${new URL(r.url()).pathname}`})});
  page.on('requestfinished',r=>pending.delete(r));
  page.on('console', message => {
    if (message.type() === 'error' && !/report.only/i.test(message.text())) report.consoleErrors.push(message.text());
  });
  page.on('pageerror', error => report.consoleErrors.push(error.message));
  page.on('requestfailed', request => {
    if (request.url().startsWith(base.origin + '/')) report.failedRequests.push(`${pending.get(request)?.detail||route}: ${request.failure()?.errorText}`);
  });
  page.on('requestfailed',r=>pending.delete(r));
  page.on('response', response => {
    if (response.url().startsWith(base.origin + '/') && response.status() >= 400) report.failedRequests.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(new URL(route, base).href);
  await overflow(page);
  return page;
}
function audioBytes(bytes) {
  const tagged = bytes.subarray(0, 3).toString() === 'ID3';
  const start = tagged ? 10 + [6, 7, 8, 9].reduce((size, i) => size * 128 + bytes[i], 0) : 0;
  const end = bytes.subarray(-128, -125).toString() === 'TAG' ? bytes.length - 128 : bytes.length;
  const audio = bytes.subarray(start, end);
  assert.equal(audio[0], 255);
  assert.equal(audio[1] & 224, 224);
  return audio;
}
async function download(page, original, name, inspect) {
  const link = page.getByRole('link', { name: 'Download checked copy' }).last();
  const [event] = await Promise.all([page.waitForEvent('download'), link.click()]);
  assert.match(event.suggestedFilename(), /\.mp3$/i);
  const bytes = await readFile(await event.path());
  assert.ok(bytes.length > 0);
  assert.deepEqual(audioBytes(bytes), audioBytes(original), 'MPEG audio bytes must be unchanged');
  const { common, format } = await parseBuffer(bytes, 'audio/mpeg', { duration: true });
  assert.equal(format.container, 'MPEG');
  assert.ok(format.codec?.includes('Layer 3'));
  assert.ok(Math.abs(format.duration - sourceMeta.format.duration) < 0.25);
  inspect(common);
  report.downloads.push({ name, ok: true, type: 'MPEG Layer III', bytes: bytes.length });
  return bytes;
}
async function save(page, expectedCount = 1) {
  await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute('aria-disabled') === 'false', primary);
  await page.locator(primary).press('Enter');
  await page.waitForFunction(count => document.querySelectorAll('[data-receipt][data-state=verified]').length === count, expectedCount, { timeout: 480000 });
}
let sourceMeta;
try {
  const manifest = process.env.SHIPSITE_FIXTURES;
  assert.ok(manifest, 'SHIPSITE_FIXTURES must point to the real-input manifest');
  const fixtures = JSON.parse(manifest.trimStart().startsWith('{') ? manifest : await readFile(manifest, 'utf8'));
  const fixture = input => {
    const { fixture: id } = fixtures.assignments.find(assignment => assignment.tool === 'edit' && assignment.input === input);
    const entry = fixtures.fixtures[id];
    return { id, file: path.resolve(fixtures.dir, entry.file), truth: entry.truth };
  };
  const song = fixture('tracks'), picture = fixture('cover');
  const mp3 = await readFile(song.file), jpg = await readFile(picture.file);
  sourceMeta = await parseBuffer(mp3, 'audio/mpeg', { duration: true });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await openPage(desktop, '/');
  const file = page.locator('[data-tool-input=tracks]');
  const album = page.getByRole('textbox', { name: 'Album', exact: true });
  const more = page.getByText('More fields and artwork', { exact: true });
  const timer = Date.now();
  await file.setInputFiles(song.file);
  await page.locator(diff).waitFor();
  await more.click();
  await page.locator('[data-tool-input=cover]').setInputFiles(picture.file);
  await text(page.locator(diff), 'Other tag frames and audio are kept.');
  await page.locator(`${diff} dd img`).last().waitFor();
  await album.fill('Water sessions');
  await text(page.locator(diff), 'Water sessions');
  await save(page);
  const withCover = await download(page, mp3, 'album and cover', tags => {
    assert.equal(tags.album, 'Water sessions');
    assert.ok(tags.picture?.some(cover => Buffer.from(cover.data).equals(jpg)), 'download embeds the selected JPEG');
  });
  if (browserName === 'chromium') report.realInput.push({ tool: 'edit', fixtures: [song.id, picture.id], ok: true, finished: true, seconds: (Date.now() - timer) / 1000, detail: 'Checked album, embedded JPEG and byte-identical audio on a full song.' });
  control('open, edit and export', 'Full song and full-size cover; read-back receipt and checked copy.');
  await more.click();
  const loop = await page.evaluate(() => Object.fromEntries(['[data-tool-input=tracks]', '[data-tool-input=album]', '[data-tool-primary]', '[data-receipt]', '[data-receipt] [download]'].map(selector => [selector, Math.round(document.querySelector(selector).getBoundingClientRect().bottom)])));
  assert.ok(Object.values(loop).every(bottom => bottom <= 900), `Desktop tool loop outside first screen: ${JSON.stringify(loop)}`);

  await file.setInputFiles(makeFile('water-sessions.mp3', withCover));
  await text(page.locator(diff), 'Water sessions');
  await page.locator(`${diff} dd img`).first().waitFor();
  await page.getByRole('checkbox', { name: 'Remove Album', exact: true }).check();
  if (!(await page.locator('.edit-controls details').getAttribute('open') !== null)) await more.press('Enter');
  await page.getByRole('checkbox', { name: 'Remove front cover' }).check();
  assert.equal(await page.locator(diff).getByText('Removed', { exact: true }).count(), 2);
  await text(page.locator('.pending'), '2 pending changes');
  await save(page);
  const withoutAlbum = await download(page, mp3, 'album and cover removal', tags => {
    assert.equal(tags.album, undefined);
    assert.ok(!tags.picture?.length);
  });
  const originalTrailer = mp3.subarray(-128);
  assert.equal(originalTrailer.subarray(0, 3).toString(), 'TAG');
  assert.ok(originalTrailer.subarray(63, 93).some(Boolean), 'source has a legacy album to remove');
  const expectedTrailer = Buffer.from(originalTrailer);
  expectedTrailer.fill(0, 63, 93);
  assert.deepEqual(withoutAlbum.subarray(-128), expectedTrailer, 'clear only the ID3v1 album; preserve other legacy bytes');
  await page.getByRole('button', { name: 'Undo changes' }).click();
  assert.equal(await page.locator(primary).getAttribute('aria-disabled'), 'true');
  await text(page.locator('[data-receipt]'), 'Read-back verified');
  control('remove, undo and read-back', 'Explicit removals in preview and download; undo retains verified receipt.');

  const bare = audioBytes(mp3);
  await file.setInputFiles([
    makeFile('bare.mp3', bare),
    makeFile('false.mp3', Buffer.from('This is not an MP3 file.')),
    makeFile('damaged.mp3', Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 32, 0])),
  ]);
  await text(page.locator('.file-list'), 'No recognized tags');
  await text(page.locator('.file-list'), 'File could not be read: This file does not contain MP3 audio. Choose a playable MP3 instead.');
  await text(page.locator('.file-list'), 'File could not be read: This MP3 may be damaged. Choose another copy of this track.');
  await page.getByLabel('Choose replacement MP3: false.mp3').setInputFiles(makeFile('fixed.mp3', mp3));
  await page.getByRole('button', { name: 'fixed.mp3' }).press('Enter');
  await text(page.locator(diff), 'fixed.mp3');
  await page.getByRole('checkbox', { name: 'bare.mp3', exact: true }).uncheck();
  await album.fill('Selected tracks only');
  await text(page.locator(diff), 'Selected tracks only');
  await page.getByRole('button', { name: 'bare.mp3' }).click();
  assert.equal(await page.locator(diff).getByText('Selected tracks only', { exact: true }).count(), 0);
  await text(page.locator(diff), 'Kept');
  await overflow(page);
  control('diagnosis, replacement and per-track preview', 'Untagged, fake and corrupt MP3s distinguished; replacement is per track; deselected track stays unchanged.');

  if (browserName === 'chromium') {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    const mobile = await openPage(phone, '/');
    const picker = await mobile.locator('.drop .pick').boundingBox();
    assert.ok(picker && picker.y <= 320, `Phone picker starts at ${picker?.y}px`);
    await mobile.locator('[data-tool-input=tracks]').setInputFiles(song.file);
    await mobile.getByRole('textbox', { name: 'Album', exact: true }).fill('Mobile tags');
    await save(mobile);
    await download(mobile, mp3, 'phone album', tags => assert.equal(tags.album, 'Mobile tags'));
    await overflow(mobile);
    await settle(phone);
    await phone.close();
    control('phone core flow', 'Picker within 320px; no WebGPU needed; checked copy downloaded.');
  }
  const contact = await openPage(desktop, '/contact/');
  const form = contact.locator('[data-shipsite-contact]');
  await form.locator('[name=email]').fill('qa@example.com');
  await form.locator('[name=message]').fill('Automated preview verification: please ignore this test message.');
  await form.locator('button[type=submit]').press('Enter');
  await text(form, 'Your message was sent.');
  control('contact', 'Form submits and displays stored status.');
  await settle(desktop);
  await desktop.close();
} catch (error) {
  report.controls.push({ name: 'site functional check', ok: false, detail: error.message });
  console.error(error);
} finally {
  await browser.close();
  console.log(`VERIFY_LIVE ${JSON.stringify(report)}`);
}
if (!report.controls.every(entry => entry.ok) || report.overflow.length || report.consoleErrors.length || report.failedRequests.length) process.exitCode = 1;
