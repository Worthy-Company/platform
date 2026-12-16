#!/usr/bin/env node
/**
 * User story: when a test run is stopped partway (by a stray keystroke, a crash or
 * a closed window), I don't want my computer left holding its leftover folders
 * forever. The next run should tidy up after the one that didn't finish.
 *
 * Arrange: three folders in the computer's temp folder.
 *   - an old one a test run left behind (marked as the test machinery's own,
 *     last touched two hours ago);
 *   - a recent one the same way (touched a minute ago, which could be another run
 *     still going);
 *   - an old one that is not the test machinery's (no mark), which must be left alone;
 *   - two old folders named the way Playwright names its browser folders: one marked (a
 *     browser this machinery started and did not get to close), one not (some other program's).
 *
 * Act: start a test (which is what every test does first; it starts a browser).
 * Assert:
 *   - the old marked folder is gone;
 *   - the recent marked folder is still there;
 *   - the old unmarked folder is still there;
 *   - the old marked browser folder is gone, and the old unmarked one is still there;
 *   - the folder the browser of this run is using carries the mark, so a later run
 *     could recognise it as ours.
 *
 * Usage: node platform/test/harness-sweeps-stale-folders.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startTest } from './harness.mjs';

const MARK = '.worthy-test';
const made = [];
function folder(label, { marked, ageHours }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-sweep-' + label + '-'));
  if (marked) fs.writeFileSync(path.join(dir, MARK), '');
  const when = new Date(Date.now() - ageHours * 3600 * 1000);
  fs.utimesSync(dir, when, when);
  made.push(dir);
  return dir;
}

// A folder named the way Playwright names the ones it makes for a browser.
function browserFolder(prefix, ageHours, marked) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  if (marked) fs.writeFileSync(path.join(dir, MARK), '');
  const when = new Date(Date.now() - ageHours * 3600 * 1000);
  fs.utimesSync(dir, when, when);
  made.push(dir);
  return dir;
}

async function main() {
  const oldMarked = folder('old-marked', { marked: true, ageHours: 2 });
  const recentMarked = folder('recent-marked', { marked: true, ageHours: 1 / 60 });
  const oldUnmarked = folder('old-unmarked', { marked: false, ageHours: 2 });
  const oldMarkedBrowser = browserFolder('playwright_chromiumdev_profile-', 2, true);
  const oldUnmarkedBrowser = browserFolder('playwright-artifacts-', 2, false);

  const t = await startTest({ name: 'harness-sweeps-stale-folders', seed: {} });
  t.expect('the old folder left by an unfinished run is gone', !fs.existsSync(oldMarked), oldMarked);
  t.expect('a recent one, possibly another run still going, is still there', fs.existsSync(recentMarked), recentMarked);
  t.expect('an old folder that is not the test machinery\'s is still there', fs.existsSync(oldUnmarked), oldUnmarked);

  t.expect('the old marked browser folder is gone', !fs.existsSync(oldMarkedBrowser), oldMarkedBrowser);
  t.expect('an old unmarked folder with a browser\'s name is still there', fs.existsSync(oldUnmarkedBrowser), oldUnmarkedBrowser);
  const inUse = fs.readdirSync(os.tmpdir(), { withFileTypes: true }).filter(e => e.isDirectory()
    && /^playwright_chromiumdev_profile-/.test(e.name) && !made.includes(path.join(os.tmpdir(), e.name))
    && Date.now() - fs.statSync(path.join(os.tmpdir(), e.name)).mtimeMs < 60 * 1000);
  t.expect('the folder this run\'s browser is using carries the mark',
    inUse.length > 0 && inUse.every(e => fs.existsSync(path.join(os.tmpdir(), e.name, MARK))), inUse.map(e => e.name).join(', ') || '(none found)');

  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
  await t.finish(6);
}

main();
