// Behaviour tests for the CPSC 100 Wrapped page: keyboard, touch, mouse, the help dialog
// and reduced motion. Tagged @wrapped so the workflows can run them on their own.
// Run: npx playwright test wrapped
'use strict';

const { test, expect } = require('@playwright/test');

const URL = '/demos/wrapped.html';

function trackConsole(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

async function activeId(page) {
  return page.locator('.card[data-active]').getAttribute('data-id');
}

// Press the right arrow until the card with this id is active (steps through journeys too).
async function goTo(page, id, limit = 50) {
  for (let i = 0; i < limit; i++) {
    if ((await activeId(page)) === id) return;
    await page.keyboard.press('ArrowRight');
  }
  throw new Error('never reached card ' + id);
}

test.describe('@wrapped CPSC 100 Wrapped', () => {
  test('loads with no console errors and starts on the cover', async ({ page }) => {
    const errors = trackConsole(page);
    await page.goto(URL);
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'cover');
    // Project 2 is hidden by default and the team card is shown, so seventeen cards show.
    await expect(page.locator('#progress .seg')).toHaveCount(17);
    await expect(page.locator('#counter')).toHaveText('1 of 17');
    expect(errors).toEqual([]);
  });

  test('every card is reachable with the arrow keys', async ({ page }) => {
    await page.goto(URL);
    await goTo(page, 'wrap');
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'wrap');
    await expect(page.locator('#counter')).toHaveText('17 of 17');
  });

  test('the teaching-team card shows every member with a same-origin photo that loads', async ({ page }) => {
    await page.goto(URL);
    await goTo(page, 'team');
    const imgs = page.locator('.card[data-active] .face img');
    await expect(imgs).toHaveCount(6);
    for (let i = 0; i < 6; i++) {
      const img = imgs.nth(i);
      // A local file next to the page, not a third-party image host.
      await expect(img).toHaveAttribute('src', /^\.\.\/assets\/teaching-team\/[^/]+\.jpg$/);
      // naturalWidth is non-zero only once the image has actually decoded.
      await expect(img).toHaveJSProperty('naturalWidth', 400);
    }
  });

  test('Skip to the surveys jumps to the surveys card', async ({ page }) => {
    await page.goto(URL);
    await page.getByRole('button', { name: 'Skip to the surveys' }).click();
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'surveys');
  });

  test('the Next label reads Start, Next stop and Next at the right times', async ({ page }) => {
    await page.goto(URL);
    await expect(page.locator('#next-btn')).toHaveText('Start');
    await goTo(page, 'photo');
    await expect(page.locator('#next-btn')).toHaveText('Next stop');
    // Step to the last photo stop; the label becomes Next.
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('#next-btn')).toHaveText('Next');
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'photo');
  });

  test('the help dialog opens with ?, closes with Esc, and returns focus', async ({ page }) => {
    await page.goto(URL);
    await page.locator('#help-btn').focus();
    await page.keyboard.press('?');
    await expect(page.locator('#help')).toBeVisible();
    await expect(page.locator('#help-title')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeHidden();
    await expect(page.locator('#help-btn')).toBeFocused();
  });

  test('the help tooltip shows on focus and hides with Esc', async ({ page }) => {
    await page.goto(URL);
    await page.locator('#help-btn').focus();
    await expect(page.locator('#help-tip')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#help-tip')).not.toHaveClass(/show/);
  });

  test('arrow keys inside the quiz move between answers without changing cards', async ({ page }) => {
    await page.goto(URL);
    await goTo(page, 'quiz');
    await page.getByRole('button', { name: 'Start the questions' }).click();
    const answers = page.locator('#quiz-body .quiz-answer');
    await expect(answers.first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(answers.nth(1)).toBeFocused();
    // Still on the quiz, still the first question.
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'quiz');
    await expect(page.locator('.q-count')).toHaveText('Question 1 of 4');
  });

  test('the tap ring shows once on card 2 and is gone after the first move', async ({ page }) => {
    await page.goto(URL);
    await page.keyboard.press('ArrowRight'); // to intro
    await expect(page.locator('#tap-ring')).toBeVisible();
    await page.keyboard.press('ArrowRight'); // first move away
    await page.keyboard.press('ArrowLeft');  // back to intro
    await expect(page.locator('#tap-ring')).toBeHidden();
  });

  test('a mouse chevron appears over a zone but not at the first-card dead end', async ({ page }) => {
    await page.goto(URL);
    const frame = page.locator('#frame');
    const box = await frame.boundingBox();
    // On the cover (dead end to the left), the left chevron never shows.
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.5);
    await expect(page.locator('#chev-left')).toBeHidden();
    // The right chevron shows over the right zone.
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5);
    await expect(page.locator('#chev-right')).toBeVisible();
  });

  test('reduced motion means no confetti on the final card', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    await page.keyboard.press('End');
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'wrap');
    await expect(page.locator('#confetti i')).toHaveCount(0);
  });

  test('student-facing copy uses curly apostrophes, no week numbers, no arrows', async ({ page }) => {
    await page.goto(URL);
    // Finish the quiz so the result card renders too.
    await goTo(page, 'quiz');
    await page.getByRole('button', { name: 'Start the questions' }).click();
    for (let i = 0; i < 4; i++) {
      await page.locator('#quiz-body .quiz-answer').first().click();
    }
    await expect(page.locator('.card[data-active]')).toHaveAttribute('data-id', 'result');
    // Gather every card's rendered text.
    const text = await page.evaluate(() => Array.from(document.querySelectorAll('.card'))
      .map((c) => c.textContent).join(' '));
    expect(text.match(/[A-Za-z]'[A-Za-z]/g) || []).toEqual([]);
    expect(text).not.toMatch(/\bWeek\s+\d/i);
    expect(text).not.toContain('→');
  });
});
