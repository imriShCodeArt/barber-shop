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

async function nextWorkingDay(dateInput: ReturnType<Page['locator']>) {
  const minimum = await dateInput.getAttribute('min');
  if (!minimum) throw new Error('Booking date has no lower bound.');
  const date = new Date(`${minimum}T00:00:00.000Z`);
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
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

async function bookHaircut(
  page: Page,
  customer: string,
  email: string,
  time: string,
) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Book Haircut' }).click();
  await expect(
    page.getByRole('heading', { name: 'Book with Example Studio' }),
  ).toBeVisible();
  await selectChoice(page, /^Haircut 30 min/);
  await selectChoice(page, 'Alex');
  const date = page.locator('input[type=date]');
  const localDate = await nextWorkingDay(date);
  await date.fill(localDate);
  await selectChoice(page, time);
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
  await page
    .getByRole('button', { name: 'Confirm appointment', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Your appointment is booked' }),
  ).toBeVisible();
  return localDate;
}

test('an owner chooses a layout, and each one books with the configured business', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  try {
    await signInOwner(page);
    if (!page.url().endsWith('/staff/appearance')) {
      await page.goto('/staff/appearance');
    }
    await expect(
      page.getByRole('heading', { name: 'Choose a layout' }),
    ).toBeVisible();
    await expect(page.getByText('Example Practice')).toBeVisible();
    await expect(page.getByText('Example Centre')).toBeVisible();
    await expect(page.getByText('Provider A').first()).toBeVisible();
    await expect(
      page.getByText(/Baseline booking and the staff schedule are ready/),
    ).toHaveCount(3);
    await expect(page.getByText(/still in preview/)).toHaveCount(2);
    await expect(
      page.getByText(
        'Service and provider booking, the shared team day, and appointment management are ready.',
      ),
    ).toBeVisible();
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(scan.violations).toEqual([]);

    const customerContext = await browser.newContext({ baseURL });
    await showEnglishInContext(customerContext);
    const customer = await customerContext.newPage();
    await customer.goto('/sign-up');
    await customer
      .getByLabel('Email', { exact: true })
      .fill('layout-visitor@example.test');
    await customer
      .getByLabel('Password', { exact: true })
      .fill('example-browser-password');
    await customer
      .getByLabel('Repeat the password', { exact: true })
      .fill('example-browser-password');
    await customer.getByRole('button', { name: 'Create account' }).click();
    await expect(customer).toHaveURL(/\/account$/);
    await customer.goto('/staff/appearance');
    await expect(
      customer.getByRole('heading', { name: 'No staff access' }),
    ).toBeVisible();
    await customerContext.close();

    const guestContext = await browser.newContext({ baseURL });
    await showEnglishInContext(guestContext);
    const guest = await guestContext.newPage();

    await chooseLayout(page, 'Solo Practice');
    await expect(
      page.getByRole('heading', { name: 'Example Studio', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Alex', { exact: true })).toBeVisible();
    await expect(page.getByText('Sam', { exact: true })).toBeVisible();
    await expect(page.getByText('Practitioner A')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Your day' })).toHaveCount(
      0,
    );
    const soloDay = await bookHaircut(
      guest,
      'Layout Solo',
      'layout-solo@example.test',
      '12:00',
    );

    await chooseLayout(page, 'Team Studio');
    await expect(page.getByRole('heading', { name: 'The team' })).toBeVisible();
    await expect(page.getByText('Provider A')).toHaveCount(0);
    await page.goto('/staff');
    await expect(page.getByRole('heading', { name: 'Team day' })).toBeVisible();
    await bookHaircut(
      guest,
      'Layout Team',
      'layout-team@example.test',
      '12:30',
    );

    await chooseLayout(page, 'Front Desk');
    await expect(
      page.getByRole('heading', { name: 'The next opening' }),
    ).toBeVisible();
    await expect(page.getByText('Example Centre')).toHaveCount(0);
    const deskDay = await bookHaircut(
      guest,
      'Layout Desk',
      'layout-desk@example.test',
      '14:00',
    );
    expect(deskDay).toBe(soloDay);

    await page.goto(`/staff?date=${soloDay}`);
    await expect(
      page.getByRole('heading', { name: 'Reception' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Haircut · Layout Solo' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Haircut · Layout Team' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Haircut · Layout Desk' }),
    ).toBeVisible();

    await page.goto('/staff/settings');
    await page.getByRole('main').getByRole('link', { name: 'Layout' }).click();
    await expect(page.getByText('Current choice')).toBeVisible();
    await chooseLayout(page, 'Solo Practice');
    await page.goto(`/staff?date=${soloDay}`);
    await expect(page.getByRole('heading', { name: 'Your day' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Haircut · Layout Desk' }),
    ).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('Practitioner A')).toHaveCount(0);
    await guestContext.close();
  } finally {
    await clearPresentation();
  }
});
