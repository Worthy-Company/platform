#!/usr/bin/env node
/**
 * User story: as a person looking at a list of offers who doesn't want any of
 * them, I want to press Escape to put the list away, so that nothing is chosen
 * for me and I can carry on typing.
 *
 * Arrange: a bare page with a box labelled "Pick a fruit" and three offers
 * beneath it (Apple, Banana, Cherry). The cursor is in the box.
 *
 * Act: one gesture. Press the down arrow once (to Apple), and then Escape.
 *
 * Assert:
 *   - the offers are gone;
 *   - the box is still empty, since nothing was picked;
 *   - pressing Enter afterwards picks nothing either.
 *
 * Deliberately not covered here: picking with the keyboard
 * (picker-keyboard.mjs).
 *
 * The test only looks at what a person can see and do.
 *
 * Usage: node test/picker-escape.mjs   (from the platform folder)
 */
import { startTest } from './harness.mjs';

async function main() {
  // Arrange: the bare page, with the cursor in the box.
  const t = await startTest({ name: 'picker-escape' });
  const { page } = t;
  await page.goto(t.url('/test/fixtures/picker.html'), { waitUntil: 'networkidle' });
  const box = page.getByLabel('Pick a fruit');
  await box.focus();

  // Act: one gesture.
  try {
    await box.press('ArrowDown');
    await box.press('Escape');
    await page.waitForTimeout(200);
  } catch (e) {
    t.fail('could not put the offers away with Escape — ' + e.message);
  }

  // Assert.
  const left = await page.getByRole('button').count();
  t.expect('the offers are gone', left === 0, 'offers still shown: ' + left);
  t.expect('the box is still empty', (await box.inputValue().catch(() => 'x')) === '');
  await box.press('Enter');
  t.expect('Enter afterwards picks nothing', (await box.inputValue().catch(() => 'x')) === '');
  t.expect('no unexpected page or console errors occurred', t.pageErrors.length === 0, t.pageErrors.join('\n'));

  await t.finish(4);
}

main();
