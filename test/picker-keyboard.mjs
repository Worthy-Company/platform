#!/usr/bin/env node
/**
 * User story: as a person choosing from a list of offers, I want to move through
 * them with the arrow keys and pick one with Enter, so that I never have to
 * reach for the mouse.
 *
 * Arrange: a bare page with a box labelled "Pick a fruit" and three offers
 * beneath it, in this order: Apple, Banana, Cherry. The cursor is in the box.
 *
 * Act: one gesture. Press the down arrow three times (to Cherry), the up arrow
 * once (back to Banana), and then Enter.
 *
 * Assert:
 *   - the box now holds "Banana";
 *   - the offers are gone, since one was picked;
 *   - REVIEW (a person decides, not this code): while moving, it is clear which
 *     offer Enter will pick.
 *
 * Deliberately not covered here: Escape (picker-escape.mjs), picking with the
 * mouse (each app's own tests click an offer), narrowing the offers as someone
 * types (that is the app's job, not the picker's), and how an app connects to
 * the picker (each app has one check for that).
 *
 * The test only looks at what a person can see and do: it finds the box by its
 * visible label and the offers by their words.
 *
 * Usage: node test/picker-keyboard.mjs   (from the platform folder)
 */
import { startTest } from './harness.mjs';

async function main() {
  // Arrange: the bare page, with the cursor in the box.
  const t = await startTest({ name: 'picker-keyboard' });
  const { page } = t;
  await page.goto(t.url('/test/fixtures/picker.html'), { waitUntil: 'networkidle' });
  const box = page.getByLabel('Pick a fruit');
  await box.focus();

  // Act: one gesture.
  try {
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Enter']) await box.press(key);
    await page.waitForTimeout(200);
  } catch (e) {
    t.fail('could not move through the offers with the keyboard — ' + e.message);
  }

  // Assert.
  const value = await box.inputValue().catch(() => '');
  t.expect('the box holds Banana', value === 'Banana', value);
  const left = await page.getByRole('button').count();
  t.expect('the offers are gone once one is picked', left === 0, 'offers still shown: ' + left);
  t.expect('no unexpected page or console errors occurred', t.pageErrors.length === 0, t.pageErrors.join('\n'));

  console.log('\nREVIEW  While moving with the arrow keys, is it clear which offer Enter will pick?');
  await t.finish(3, ' (REVIEW items are for a person to decide.)');
}

main();
