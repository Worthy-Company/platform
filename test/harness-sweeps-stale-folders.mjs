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
 *   - an old one that is not the test machinery's (no mark), which must be left alone.
 *
 * Act: start a test (which is what every test does first).
 * Assert:
 *   - the old marked folder is gone;
 *   - the recent marked folder is still there;
 *   - the old unmarked folder is still there.
 *
 * Deliberately not covered here: Playwright's own browser folders, which it
 * names itself and may still be in use by another program.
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

async function main() {
  const oldMarked = folder('old-marked', { marked: true, ageHours: 2 });
  const recentMarked = folder('recent-marked', { marked: true, ageHours: 1 / 60 });
  const oldUnmarked = folder('old-unmarked', { marked: false, ageHours: 2 });

  const t = await startTest({ name: 'harness-sweeps-stale-folders', seed: {} });
  t.expect('the old folder left by an unfinished run is gone', !fs.existsSync(oldMarked), oldMarked);
  t.expect('a recent one, possibly another run still going, is still there', fs.existsSync(recentMarked), recentMarked);
  t.expect('an old folder that is not the test machinery\'s is still there', fs.existsSync(oldUnmarked), oldUnmarked);

  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
  await t.finish(3);
}

main();
