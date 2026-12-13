import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const fixture = 'http://127.0.0.1:3212';

test('all UI components use app copy and expose their keyboard and screen-reader semantics', async ({
  page,
}) => {
  await page.goto(fixture);
  const service = page.getByRole('group', { name: 'Treatment' });
  const trim = service.getByRole('radio', { name: /^Trim 20 minutes/ });
  const cut = service.getByRole('radio', { name: /^Cut 30 minutes/ });
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
  for (
    let stop = 0;
    stop < 8 &&
    !(await trim.evaluate((element) => element === document.activeElement));
    stop++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(trim).toBeFocused();
  await expect(trim.locator('..')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(cut).toBeChecked();
  await expect(cut).toBeFocused();
  await expect(
    page.getByRole('navigation', { name: 'Progress' }),
  ).toContainText('Practitioner');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Alex' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Sam' })).toBeChecked();

  await page.keyboard.press('Tab');
  const date = page.getByLabel('Visit date', { exact: true });
  await expect(date).toBeFocused();
  await expect(date).toHaveAccessibleDescription(
    'Studio clock: Europe/London.',
  );
  await date.fill('2027-01-03');
  await expect(page.getByRole('status')).toHaveText('Checking the calendar…');
  await expect(page.getByRole('status')).toHaveText(
    'Nothing open for that date.',
  );
  await date.fill('2027-01-02');
  await expect(page.getByRole('status')).toHaveText('2 openings.');

  const times = page.getByRole('group', { name: 'Start times' });
  const firstTime = times.getByRole('radio', { name: '09:00' });
  // The date input has several native keyboard stops, including its calendar button.
  for (
    let stop = 0;
    stop < 6 &&
    !(await firstTime.evaluate((el) => el === document.activeElement));
    stop++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(firstTime).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(times.getByRole('radio', { name: '10:00' })).toBeChecked();
  await page.keyboard.press('Tab');
  const name = page.getByRole('textbox', { name: 'Full name' });
  await expect(name).toBeFocused();
  await page.keyboard.type('Example Customer');
  await page.keyboard.press('Tab');
  const email = page.getByRole('textbox', {
    name: 'Email address',
    exact: true,
  });
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription('Choose a contact method.');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Telephone' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Reserve' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Add a way to contact you.');
  await expect(page.getByText('Saved to your profile.')).toBeVisible();
  await email.fill('example@example.test');
  const reserve = page.getByRole('button', { name: 'Reserve' });
  await Promise.all([
    expect(page.getByRole('button', { name: 'Booking…' })).toHaveAttribute(
      'aria-busy',
      'true',
    ),
    reserve.press('Enter'),
  ]);
  await expect(
    page.getByRole('heading', { name: 'Reservation saved' }),
  ).toBeVisible();
  await expect(
    page.getByText('09:00 until 09:20', { exact: true }),
  ).toBeVisible();

  const filter = page.getByRole('combobox', { name: 'Filter by practitioner' });
  await expect(filter).toHaveValue('');
  await expect(filter.getByRole('option', { name: 'Everyone' })).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: 'Example Customer: Trim' }),
  ).toBeVisible();
  await expect(page.getByText('Alex at 09:00–09:20')).toBeVisible();
  await expect(page.getByText('Telephone: 555-0101')).toBeVisible();
  await expect(
    page.getByText('Email address: example@example.test'),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Read reservation details' }),
  ).toBeVisible();

  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(scan.violations).toEqual([]);

  await filter.press('ArrowDown');
  await expect(filter).toHaveValue('alex');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Refresh calendar' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/[?&]staff=alex/);
  await expect(filter).toHaveValue('alex');
  await page.goto(`${fixture}/?empty`);
  await expect(page.getByText('No reservations.')).toBeVisible();
  await expect(page.getByLabel('Internal note')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save note' })).toBeVisible();
});

test('the application foundation adapts without horizontal overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(fixture);
  await expect(
    page.getByRole('heading', { name: 'Booking components' }),
  ).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Primary navigation' }),
  ).toBeVisible();
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});

test('a custom service component leaves the other packaged components working', async ({
  page,
}) => {
  await page.goto(`${fixture}/?custom-service`);
  const service = page.getByRole('combobox', { name: 'Treatment' });
  await service.press('ArrowDown');
  await expect(service).toHaveValue('trim');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Alex' })).toBeFocused();
  await page.keyboard.press('Space');
  await page.getByLabel('Visit date', { exact: true }).fill('2027-01-02');
  await page.getByRole('radio', { name: '09:00' }).press('Space');
  await expect(page.getByText('Trim with Alex')).toBeVisible();
  await page.getByLabel('Full name').fill('Example Customer');
  await page.getByLabel('Telephone').fill('555-0101');
  await page.getByRole('button', { name: 'Reserve' }).press('Enter');
  await expect(
    page.getByRole('heading', { name: 'Reservation saved' }),
  ).toBeVisible();
});

test('changing only template theme tokens styles both its page and the package', async ({
  page,
}) => {
  // Set English locale so the booking page renders in English for label matching.
  await page
    .context()
    .addCookies([
      { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
    ]);
  await page.goto('/book');
  const tile = page
    .getByRole('radio', { name: /^Haircut 30 min/ })
    .locator('..');
  const main = page.getByRole('main');
  await expect(tile).toBeVisible();
  // The values are the same declarations a delivered app edits in app/globals.css.
  await page.addStyleTag({
    content: `
    :root {
      --primary: rgb(57, 14, 111);
      --foreground: rgb(24, 13, 30);
      --font-body: Georgia, serif;
      --space-unit: 0.375rem;
      --radius: 16px;
    }
  `,
  });
  await tile.click();
  await expect(tile).toHaveCSS('background-color', 'rgb(57, 14, 111)');
  await expect(tile).toHaveCSS('border-radius', '14px');
  await expect(tile).toHaveCSS('padding-inline-start', '18px');
  await expect(tile).toHaveCSS('font-family', 'Georgia, serif');
  await expect(main).toHaveCSS('color', 'rgb(24, 13, 30)');
  await expect(main).toHaveCSS('padding-inline-start', '36px');
  await expect(main).toHaveCSS('font-family', 'Georgia, serif');
});
