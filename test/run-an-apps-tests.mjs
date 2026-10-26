#!/usr/bin/env node
/**
 * User story: as someone who looks after a small app, I want to run all of its
 * checks with one command and see at a glance which ones failed, so that I know
 * where to look without opening every file.
 *
 * Arrange: a stand-in app (test/fixtures/sample-app) with two checks in its
 * test folder, "a-passes" and "b-fails", and a helper file in a folder of
 * supporting files, which is not a check.
 *
 * Act: one action. Run the platform's runner on that app's folder.
 *
 * Assert:
 *   - the runner's last line says one of the two check files passed;
 *   - it names the one that failed, "b-fails", with the line that said what broke;
 *   - it does not run the helper (nothing about the helper appears);
 *   - the command itself failed (a non-zero exit), so a failure is also a
 *     failed command.
 *
 * Deliberately not covered here: running the checks of more than one app at
 * once, a folder with no checks, and the single-line result the background
 * helper prints (background.mjs).
 *
 * The test only looks at what the runner prints and how it ends.
 *
 * Usage: node test/run-an-apps-tests.mjs   (from the platform folder)
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sampleApp = path.join(here, 'fixtures', 'sample-app');
const runner = path.join(here, 'run-tests.mjs');

let passes = 0;
let failures = 0;
function expect(label, ok, detail) {
  if (ok) { passes++; console.log('PASS  ' + label); }
  else { failures++; console.error('FAIL  ' + label + (detail ? ' — ' + detail : '')); }
}

// Act: one action.
const result = spawnSync(process.execPath, [runner, sampleApp], { encoding: 'utf8' });
const out = (result.stdout || '') + (result.stderr || '');
const lines = out.trim().split('\n');
const last = lines[lines.length - 1] || '';

// Assert.
expect('the last line says one of the two checks passed', /1\/2 test files passed/.test(last), last || '(the runner printed nothing)');
expect('it names the check that failed, with what broke', /b-fails/.test(out) && /something that broke/.test(out), out);
expect('it does not run the helper', !/helper/.test(out), out);
expect('the command failed, so a failure is also a failed command', result.status === 1, 'exit status ' + result.status);

console.log(`\n${passes}/4 passed.`);
process.exit(failures ? 1 : 0);
