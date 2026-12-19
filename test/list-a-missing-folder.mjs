#!/usr/bin/env node
/**
 * User story: I have just started using a page and have not saved anything
 * yet, so the folder it looks in is not there. The page should simply find
 * nothing and carry on, not break.
 *
 * Arrange: a data repository with no "savings" folder at all.
 *
 * Act: ask the shared code (ghListDir) what is in "savings".
 *
 * Assert:
 *   - the answer is an empty list;
 *   - no unexpected page or console errors.
 *
 * Usage: node test/list-a-missing-folder.mjs   (from the platform folder)
 */
import { startTest } from './harness.mjs';

async function main() {
  const t = await startTest({ name: 'list-a-missing-folder', seed: { 'elsewhere/file.json': {} } });
  const { page } = t;
  await page.goto(t.url('/test/fixtures/list-folder.html'), { waitUntil: 'networkidle' });

  let entries = null;
  try {
    entries = await page.evaluate(() => ghListDir('stub-token', 'Worthy-Company/finance-fixtures', 'savings', 'main'));
  } catch (e) {
    t.fail('could not list the folder — ' + e.message);
  }

  t.expect('the answer is an empty list', Array.isArray(entries) && entries.length === 0, JSON.stringify(entries));
  t.expect('no unexpected page or console errors occurred', Array.isArray(entries) && t.pageErrors.length === 0, t.pageErrors.join('\n'));

  await t.finish(2);
}

main();
