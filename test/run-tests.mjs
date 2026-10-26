#!/usr/bin/env node
/**
 * Run all of an app's checks, one at a time, and report one combined result.
 *
 *   node path/to/platform/test/run-tests.mjs [app-folder]
 *
 * The app folder defaults to the folder you are in. Its checks are the .mjs files directly in its
 * test/ folder; files in folders beneath it (support/, fixtures/) are helpers and are not run. Checks
 * run one at a time, since each starts its own servers. Each check's output is shown as it goes, and
 * the last line is "=== n/m test files passed ===". Exits non-zero if any check fails.
 *
 * Generalised from the runner that lived in the root repository. For an agent that should not wait,
 * see background.mjs.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const appFolder = path.resolve(process.argv[2] || process.cwd());
const dir = path.join(appFolder, 'test');
const files = fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true })
      .filter(e => e.isFile() && e.name.endsWith('.mjs'))
      .map(e => path.join(dir, e.name))
      .sort()
  : [];

let failures = 0;
for (const file of files) {
  console.log(`\n--- ${path.relative(appFolder, file)} ---`);
  const result = spawnSync(process.execPath, [file], { stdio: 'inherit', cwd: appFolder });
  if (result.status !== 0) failures++;
}

console.log(`\n=== ${files.length - failures}/${files.length} test files passed ===`);
process.exit(failures ? 1 : 0);
