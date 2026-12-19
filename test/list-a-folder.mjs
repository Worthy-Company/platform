#!/usr/bin/env node
/**
 * User story: I keep my savings records in a folder for each bank. When I start
 * with a new bank, I add its folder, and the pages should find it without anyone
 * telling them. So the shared code has to be able to ask GitHub what a folder holds.
 *
 * Arrange: a data repository with two bank folders under "savings"
 * (fictional-bank and other-bank), each holding an accounts.json, plus one loose
 * file, savings/notes.json.
 *
 * Act: ask the shared code (ghListDir) what is in "savings".
 *
 * Assert:
 *   - it names fictional-bank and other-bank as folders;
 *   - it names notes.json as a file;
 *   - nothing else is listed (not accounts.json, which is one level down);
 *   - no unexpected page or console errors.
 *
 * Deliberately not covered here: a folder that does not exist
 * (list-a-missing-folder.mjs).
 *
 * Usage: node test/list-a-folder.mjs   (from the platform folder)
 */
import { startTest } from './harness.mjs';

async function main() {
  const t = await startTest({
    name: 'list-a-folder',
    seed: {
      'savings/fictional-bank/accounts.json': { accounts: [] },
      'savings/other-bank/accounts.json': { accounts: [] },
      'savings/notes.json': {}
    }
  });
  const { page } = t;
  await page.goto(t.url('/test/fixtures/list-folder.html'), { waitUntil: 'networkidle' });

  let entries = null;
  try {
    entries = await page.evaluate(() => ghListDir('stub-token', 'Worthy-Company/finance-fixtures', 'savings', 'main'));
  } catch (e) {
    t.fail('could not list the folder — ' + e.message);
  }

  const listed = Array.isArray(entries);
  const kind = (name) => (listed ? (entries.find(e => e.name === name) || {}).type : undefined);
  t.expect('it names fictional-bank as a folder', kind('fictional-bank') === 'dir', JSON.stringify(entries));
  t.expect('it names other-bank as a folder', kind('other-bank') === 'dir', JSON.stringify(entries));
  t.expect('it names notes.json as a file', kind('notes.json') === 'file', JSON.stringify(entries));
  t.expect('nothing else is listed', listed && entries.length === 3, JSON.stringify(entries));
  t.expect('no unexpected page or console errors occurred', listed && t.pageErrors.length === 0, t.pageErrors.join('\n'));

  await t.finish(5);
}

main();
