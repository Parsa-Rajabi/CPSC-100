// The Schedule page: "This week" follows the date in Vancouver, and the
// calendar always has a legend. Docsify loads from public CDNs, so these tests need the network.
'use strict';

const { test, expect } = require('@playwright/test');
const { useLocalFonts } = require('./helpers');

test.describe.configure({ retries: 1 }); // a slow CDN should not fail the run

async function openSchedule(page, query) {
  await useLocalFonts(page);
  await page.goto('/#/schedule' + (query || ''));
  await expect(page.getByRole('group', { name: 'Schedule view' })).toBeVisible({ timeout: 20000 });
}

const currentWeek = (page) => page.locator('.week summary:has(.week-now) b');

for (const [today, week] of [
  ['2027-01-04', 'Week 1'], ['2027-01-24', 'Week 3'], ['2027-01-25', 'Week 4'],
  ['2027-02-17', 'Week 7'], ['2027-04-15', 'Week 15'], ['2027-04-27', 'Final exams']
]) {
  test('on ' + today + ', This week is ' + week, async ({ page }) => {
    await openSchedule(page, '?view=weeks&today=' + today);
    await expect(currentWeek(page)).toHaveText([week]);
  });
}

for (const today of ['2027-01-03', '2027-04-28']) {
  test('on ' + today + ', outside the term, no week is This week', async ({ page }) => {
    await openSchedule(page, '?view=weeks&today=' + today);
    await expect(currentWeek(page)).toHaveCount(0);
  });
}

test.describe('on a device set to Tokyo time', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  test('the week changes at midnight in Vancouver, in a page left open', async ({ page }) => {
    // Sunday evening in Vancouver, and already Monday in Tokyo.
    await page.clock.install({ time: new Date('2027-01-25T05:00:00Z') });
    await openSchedule(page, '?view=calendar');
    await page.getByRole('button', { name: 'Weeks', exact: true }).click();
    await expect(currentWeek(page)).toHaveText(['Week 3']);
    await page.clock.fastForward('05:00:00');
    await expect(currentWeek(page)).toHaveText(['Week 4']);
    await expect(page.getByRole('button', { name: 'Weeks', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
});

test('the No class tab lists every day off and flex day, with what is still due', async ({ page }) => {
  await openSchedule(page, '?view=no-class&today=2027-01-20');
  await expect(page.getByRole('button', { name: 'Filter' })).toBeHidden();
  const list = (index) => page.locator('.no-class-days ul').nth(index).locator('li');
  await expect(list(0).locator('strong')).toHaveText(['Mon Feb 15', 'Tue Feb 16 to Fri Feb 19', 'Fri Mar 26', 'Mon Mar 29']);
  await expect(list(1).locator('strong')).toHaveText(['Fri Jan 22', 'Fri Feb 5', 'Fri Feb 26', 'Mon Mar 8', 'Mon Mar 15']);
  await expect(list(0).nth(2)).toHaveText('Fri Mar 26Good Friday'); // Nothing is due on it.
  await expect(list(1).first()).toContainText('Still due: Stand-up 0');
  await expect(list(1).first()).toContainText('W3C Snap 2, take-home lecture');
});

test('Busy weeks marks the days with no class', async ({ page }) => {
  await openSchedule(page, '?view=busy&today=2027-01-20');
  await expect(page.locator('.busy-week .heat.no-class')).toHaveCount(12);
  const week12 = page.locator('.busy-week', { hasText: 'Week 12' });
  await week12.locator('summary').click();
  await expect(week12.locator('ul')).toContainText('No class, Good Friday');
});

test('drop-in hours are above the calendar, and on every day that has them', async ({ page }) => {
  await openSchedule(page, '?view=calendar&today=2027-03-10');
  await expect(page.locator('.drop-in-hours')).toContainText('Drop-in hours: Mon and Wed 4-5pm in EOS 135.');
  const on = (day) => page.locator('td[data-day="' + day + '"] .calendar-items .kind-hours');
  for (const [day, text, changed] of [
    ['2027-03-03', 'Drop-in 4-5pm', false], ['2027-03-08', 'Drop-in on Zoom', true],
    ['2027-03-29', 'No drop-in', true], ['2027-03-31', 'Drop-in 4-5pm', false]
  ]) {
    await expect(on(day)).toHaveText(text);
    await expect(on(day)).toHaveClass(changed ? /changed/ : /^(?!.*changed)/);
    expect((await on(day).boundingBox()).height).toBeLessThan(30); // One line.
  }
  await expect(on('2027-03-03')).toHaveAttribute('title', 'Drop-in 4-5pm at EOS 135');
  await expect(on('2027-03-05')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.locator('.calendar-items .kind-hours', { hasText: 'No drop-in' })).toHaveCount(2);
});

test('Wed Jan 6 says there is no lab, and has no lab mark on a phone', async ({ page }) => {
  await openSchedule(page, '?view=calendar&today=2027-01-04');
  const day = page.locator('td[data-day="2027-01-06"]');
  await expect(day.locator('.calendar-items .kind-lab')).toHaveText('No lab, labs start Wed Jan 13');
  await expect(day.locator('.calendar-marks .kind-lab')).toHaveCount(0);
  await expect(page.locator('td[data-day="2027-01-13"] .calendar-marks .kind-lab')).toHaveCount(2); // Lab 1 and its pre-lab.
  await page.setViewportSize({ width: 375, height: 800 });
  await day.getByRole('button').first().click();
  await expect(page.locator('.calendar-detail')).toContainText('No lab, labs start Wed Jan 13');
});

test('every deadline says where to submit it', async ({ page }) => {
  await openSchedule(page, '?view=deadlines&sort=date&today=2027-01-01');
  const row = (text) => page.locator('.deadlines .deadline-item', { hasText: text }).first().locator('.place');
  for (const [text, place] of [['Pre-lab 2', 'PrairieLearn'], ['Case study video', 'Canvas'], ['Stand-up 1', 'PrairieLearn'], ['Peer evaluation 1', 'iPeer']]) {
    await expect(row(text)).toHaveText(place);
  }
  await expect(page.locator('.deadlines .deadline-item:not(.kind-exam):not(:has(.place))')).toHaveCount(0);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.locator('.key-places')).toContainText('PrairieLearn pre-labs');
});

for (const width of [375, 1280]) {
  test('at ' + width + 'px the calendar has a legend with the filter closed, and it drops what the filter hides', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openSchedule(page, '?view=calendar&today=2027-01-20');
    await expect(page.locator('.filter-panel')).toBeHidden();
    const names = ['Quizzes', 'Quiz viewings', 'Labs', 'Project', 'Stand-ups', 'Retrospectives', 'Peer evaluations', 'Final exam', 'Add/drop', 'Drop-in hours'];
    const legend = page.locator('.key-help .key-mark:visible');
    await expect(legend).toHaveText(names);
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page.locator('.filter-panel .kind:visible')).toHaveText(names);
    await page.getByRole('checkbox', { name: 'Quizzes' }).uncheck();
    await expect(legend).toHaveText(names.slice(1));
  });

  test('at ' + width + 'px using the filter does not move the calendar', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openSchedule(page, '?view=calendar&today=2027-01-20');
    await page.getByRole('button', { name: 'Filter' }).click();
    const top = () => page.locator('.calendar-header').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    const before = await top();
    await page.getByRole('checkbox', { name: 'Stand-ups' }).uncheck();
    expect(await top()).toBe(before);
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.locator('.filter-panel input:not(:checked)')).toHaveCount(0);
    expect(await top()).toBe(before);
    await page.getByRole('button', { name: 'Hide all' }).click();
    await expect(page.locator('.filter-panel input:checked')).toHaveCount(0);
    expect(await top()).toBe(before);
    await expect(page.getByRole('button', { name: 'Show all' })).toBeVisible();
    // The button is under the last checkbox on a phone, and on the same line on a computer.
    const button = await page.locator('.filter-all').boundingBox();
    const last = await page.locator('.filter-hours').boundingBox();
    if (width < 640) expect(button.y).toBeGreaterThanOrEqual(last.y + last.height);
    else expect(Math.abs(button.y + button.height / 2 - last.y - last.height / 2)).toBeLessThan(6);
  });
}

test('deadlines by type shows every type without a click', async ({ page }) => {
  await openSchedule(page, '?view=deadlines&sort=type&today=2027-02-01');
  await expect(page.locator('.type-group h3')).toHaveCount(10);
  await expect(page.getByRole('region', { name: 'Lab reflections' }).locator('li')).toHaveCount(11);
  await expect(page.getByRole('region', { name: 'Pre-labs' }).locator('li')).toHaveCount(12); // 11, and the late deadline for the first.
  await expect(page.locator('.deadlines details')).toHaveCount(0);
  await expect(page.locator('.type-group').getByText('Stand-up 10 at 5pm', { exact: true })).toBeVisible();

  const left = async (index) => (await page.locator('.type-group').nth(index).boundingBox()).x;
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(await left(5)).toBeGreaterThan(await left(0));
  await page.setViewportSize({ width: 375, height: 800 });
  await expect.poll(async () => (await left(5)) - (await left(0))).toBe(0);
});

test('quiz viewings, the add and drop deadlines and the exam period are on the schedule', async ({ page }) => {
  await openSchedule(page, '?view=deadlines&sort=type&today=2027-01-22');
  const group = (name) => page.getByRole('region', { name });
  await expect(group('Quiz viewings').locator('li')).toHaveCount(7);
  const first = group('Quiz viewings').locator('li').first();
  await expect(first).toHaveText('Wed Jan 20Quiz 0, until Tue Jan 26');
  await expect(first).not.toHaveClass(/past/); // It has started, and it is still open.
  await expect(group('Quiz viewings').locator('li').last()).toHaveText('Wed Apr 7All quizzes, end date to be announced');
  await expect(group('UBC registration').locator('li')).toContainText(['Fri Jan 8Add deadline', 'Mon Jan 18Drop deadline']);
  await expect(group('Final exam').locator('li')).toHaveText(['Fri Apr 16Exam period starts', 'Tue Apr 27Exam period ends']);
  await expect(group('Project').locator('li')).toHaveCount(6);

  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.locator('td[data-day="2027-01-08"] .calendar-items .kind-registration')).toHaveText('Add deadline');
  await expect(page.locator('td[data-day="2027-01-18"] .calendar-items .kind-registration')).toHaveText('Drop deadline');
  await page.locator('td[data-day="2027-01-20"] .calendar-items .kind-viewing button').hover();
  await expect(page.locator('td.traced')).toHaveCount(5); // Wed to Fri, Mon and Tue.
  await page.getByRole('button', { name: 'Busy weeks' }).click();
  await expect(page.locator('.busy')).not.toContainText(/(Add|Drop) deadline/);
});

test('on a phone at the weekend, the calendar opens on the next day with something on it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openSchedule(page, '?view=calendar&today=2027-03-20');
  await expect(page.locator('.calendar-detail-day')).toHaveText('Mon Mar 22');
});

test('a stand-up shows its 5pm due time in the calendar', async ({ page }) => {
  await openSchedule(page, '?view=calendar&today=2027-01-20');
  await expect(page.locator('.kind-standup', { hasText: 'Stand-up 1 due 5pm' }).first()).toBeVisible();
  await expect(page.getByText('at 5pm due')).toHaveCount(0);
});
