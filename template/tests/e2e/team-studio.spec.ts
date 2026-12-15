import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import pg from 'pg';

async function showEnglish(page: Page) {
  await page
    .context()
    .addCookies([
      { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
    ]);
}

async function showEnglishInContext(ctx: BrowserContext) {
  await ctx.addCookies([
    { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
  ]);
}

async function nextSharedDay(dateInput: ReturnType<Page['locator']>) {
  const minimum = await dateInput.getAttribute('min');
  if (!minimum) throw new Error('Booking date has no lower bound.');
  const date = new Date(`${minimum}T00:00:00.000Z`);
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 1 ||
    date.getUTCDay() === 6
  );
  return date.toISOString().slice(0, 10);
}

async function clearPresentation() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('delete from presentation');
  } finally {
    await client.end();
  }
}

async function signInOwner(page: Page) {
  await showEnglish(page);
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill('owner@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill('example-owner-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/(account|staff\/appearance)$/);
}

async function chooseLayout(page: Page, name: string) {
  await page.goto('/staff/appearance');
  await page.getByRole('radio', { name }).check();
  await page.getByRole('button', { name: 'Use this layout' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function selectChoice(page: Page, name: string | RegExp) {
  const radio = page.getByRole('radio', { name, exact: true });
  await page.locator('label').filter({ has: radio }).click();
}

async function expectNoOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
}

async function fillGuest(page: Page, customer: string, email: string) {
  const nameField = page.getByLabel('Name', { exact: true });
  await nameField.evaluate((element) => {
    element.setAttribute('autocomplete', 'off');
  });
  await nameField.fill(customer);
  await expect(nameField).toHaveValue(customer);
  const emailField = page.getByLabel('Email', { exact: true });
  await emailField.evaluate((element) => {
    element.setAttribute('autocomplete', 'off');
  });
  await emailField.fill(email);
}

async function confirmBooking(page: Page, customer: string, email: string) {
  await fillGuest(page, customer, email);
  await page
    .getByRole('button', { name: 'Confirm appointment', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Your appointment is booked' }),
  ).toBeVisible();
  return page
    .getByRole('link', { name: 'Manage appointment' })
    .getAttribute('href');
}

test('Team Studio books from a service or a provider and the team filters that visit', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  try {
    await signInOwner(page);
    await chooseLayout(page, 'Team Studio');
    await expect(page.getByRole('heading', { name: 'The team' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(
      page.getByRole('link', { name: 'Book with Jordan' }),
    ).toBeVisible();
    await expectNoOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(
      page.getByRole('link', { name: 'Book with Alex' }),
    ).toBeVisible();
    await expectNoOverflow(page);
    await page.setViewportSize({ width: 1280, height: 900 });

    const guestContext = await browser.newContext({ baseURL });
    await showEnglishInContext(guestContext);
    const serviceGuest = await guestContext.newPage();
    const providerGuest = await guestContext.newPage();

    await serviceGuest.goto('/');
    await serviceGuest.getByRole('link', { name: 'Book Beard trim' }).click();
    await expect(serviceGuest).toHaveURL(/\/book\?service=/);
    await expect(
      serviceGuest.getByRole('radio', { name: /^Beard trim 15 min/ }),
    ).toBeChecked();
    await expect(
      serviceGuest.getByRole('radio', { name: 'Alex', exact: true }),
    ).toBeChecked();
    await expect(
      serviceGuest.getByRole('radio', { name: 'Sam', exact: true }),
    ).toHaveCount(0);
    await expect(
      serviceGuest.getByRole('radio', { name: 'Jordan', exact: true }),
    ).toHaveCount(0);
    const date = serviceGuest.locator('input[type=date]');
    const day = await nextSharedDay(date);
    await date.fill(day);
    await selectChoice(serviceGuest, '15:00');
    await expect(serviceGuest.getByText('Beard trim with Alex')).toBeVisible();

    await providerGuest.goto('/');
    await providerGuest.getByRole('link', { name: 'Book Beard trim' }).click();
    await expect(
      providerGuest.getByRole('radio', { name: 'Alex', exact: true }),
    ).toBeChecked();
    await providerGuest.locator('input[type=date]').fill(day);
    await selectChoice(providerGuest, '15:00');

    const manageHref = await confirmBooking(
      serviceGuest,
      'Beard Guest',
      'beard-guest@example.test',
    );
    expect(manageHref).toMatch(/\/manage\/[a-f0-9-]+#[a-f0-9]{64}$/);

    await fillGuest(providerGuest, 'Beard Retry', 'beard-retry@example.test');
    await providerGuest
      .getByRole('button', { name: 'Confirm appointment', exact: true })
      .click();
    await expect(
      providerGuest.getByText(
        'Someone has just booked that time. Choose another time.',
      ),
    ).toBeVisible();
    await selectChoice(providerGuest, '15:15');
    await expect(providerGuest.getByText('Beard trim with Alex')).toBeVisible();
    await providerGuest
      .getByRole('button', { name: 'Confirm appointment', exact: true })
      .click();
    await expect(
      providerGuest.getByRole('heading', {
        name: 'Your appointment is booked',
      }),
    ).toBeVisible();

    await providerGuest.goto('/');
    await providerGuest.getByRole('link', { name: 'Book with Sam' }).click();
    await expect(providerGuest).toHaveURL(/\/book\?provider=/);
    await expect(providerGuest.getByText('Booking with Sam')).toBeVisible();
    await expect(
      providerGuest.getByRole('radio', { name: /^Beard trim/ }),
    ).toHaveCount(0);
    await expect(
      providerGuest.getByRole('radio', { name: 'Alex', exact: true }),
    ).toHaveCount(0);
    const providerScan = await new AxeBuilder({ page: providerGuest })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(providerScan.violations).toEqual([]);
    await selectChoice(providerGuest, /^Haircut 30 min/);
    await providerGuest.locator('input[type=date]').fill(day);
    await selectChoice(providerGuest, '11:00');
    await expect(providerGuest.getByText('Haircut with Sam')).toBeVisible();
    await confirmBooking(providerGuest, 'Sam Guest', 'sam-guest@example.test');

    await page.goto('/staff');
    await expect(page.getByRole('heading', { name: 'Team day' })).toBeVisible();
    const filters = page.locator('form.bui-schedule-filters');
    await filters.getByLabel('Day').fill(day);
    await filters.getByLabel('Staff member').selectOption({ label: 'Sam' });
    await filters.getByRole('button', { name: 'Show schedule' }).click();
    await expect(
      page.getByRole('heading', { name: 'Haircut · Sam Guest' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Beard trim · Beard Guest' }),
    ).toHaveCount(0);
    await filters.getByLabel('Staff member').selectOption({ label: 'Alex' });
    await filters.getByRole('button', { name: 'Show schedule' }).click();
    const beardVisit = page
      .getByRole('listitem')
      .filter({ hasText: 'Beard Guest' });
    await expect(beardVisit).toContainText('Alex');
    await expect(
      page.getByRole('heading', { name: 'Haircut · Sam Guest' }),
    ).toHaveCount(0);

    await chooseLayout(page, 'Solo Practice');
    await page.goto(`/staff?date=${day}`);
    await expect(page.getByRole('heading', { name: 'Your day' })).toBeVisible();
    await expect(beardVisit).toContainText('Alex');
    if (!manageHref)
      throw new Error('The beard booking has no management link.');
    await serviceGuest.goto(manageHref);
    const details = serviceGuest.locator('.bui-appointment-details');
    await expect(
      details.getByText('Beard trim', { exact: true }),
    ).toBeVisible();
    await expect(details.getByText('Alex', { exact: true })).toBeVisible();
    await expect(details.getByText('15 min', { exact: true })).toBeVisible();
    await expect(details.getByText(/£12\.00/)).toBeVisible();
    await serviceGuest
      .getByRole('button', { name: 'Cancel appointment' })
      .click();
    await serviceGuest
      .getByRole('button', { name: 'Confirm cancellation' })
      .click();
    await expect(
      serviceGuest.getByText('Your appointment has been cancelled.'),
    ).toBeVisible();

    await page.goto(`/staff?date=${day}`);
    await expect(
      beardVisit.getByText('Cancelled', { exact: true }),
    ).toBeVisible();
    await filters.getByLabel('Day').fill(day);
    await filters.getByLabel('Staff member').selectOption({ label: 'Sam' });
    await filters.getByRole('button', { name: 'Show schedule' }).click();
    const samVisit = page
      .getByRole('listitem')
      .filter({ hasText: 'Sam Guest' });
    await samVisit.getByRole('button', { name: 'Cancel appointment' }).click();
    await expect(
      samVisit.getByText('Cancelled', { exact: true }),
    ).toBeVisible();
    await guestContext.close();
  } finally {
    await clearPresentation();
  }
});

test.describe('Team Studio in Hebrew', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the phone and desktop homepages keep both entry points in RTL', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    try {
      await signInOwner(page);
      await chooseLayout(page, 'Team Studio');

      const customerContext = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
      });
      await customerContext.addCookies([
        { name: 'locale', value: 'he', domain: '127.0.0.1', path: '/' },
      ]);
      const customer = await customerContext.newPage();
      await customer.goto('/');
      await expect(customer.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(
        customer.getByRole('heading', { name: 'הצוות' }),
      ).toBeVisible();
      await expect(
        customer.getByRole('link', { name: 'הזמנה עם Jordan' }),
      ).toBeVisible();
      await expectNoOverflow(customer);
      await customer.getByRole('link', { name: 'הזמנה עם Sam' }).click();
      await expect(customer.getByText('התור אצל Sam')).toBeVisible();
      await expect(
        customer.getByRole('radio', { name: /^Beard trim/ }),
      ).toHaveCount(0);
      await expect(
        customer.getByRole('radio', { name: /^Haircut/ }),
      ).toBeVisible();
      await expectNoOverflow(customer);

      await customer.setViewportSize({ width: 1280, height: 900 });
      await customer.goto('/');
      await expect(customer.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(
        customer.getByRole('heading', { name: 'הצוות' }),
      ).toBeVisible();
      await expect(
        customer.getByRole('link', { name: 'הזמנה עם Alex' }),
      ).toBeVisible();
      await expectNoOverflow(customer);
      await customerContext.close();
    } finally {
      await clearPresentation();
    }
  });
});
