import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Set the locale cookie so a test can run against the English UI.
 * Most tests use English; a dedicated test checks the Hebrew default.
 */
async function showEnglish(page: Page) {
  await page
    .context()
    .addCookies([
      { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
    ]);
}

/** Set English locale on a whole browser context (useful for multi-page tests). */
async function showEnglishInContext(ctx: BrowserContext) {
  await ctx.addCookies([
    { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
  ]);
}

async function selectChoice(page: Page, name: string | RegExp) {
  const radio = page.getByRole('radio', { name, exact: true });
  await page.locator('label').filter({ has: radio }).click();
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

async function book(page: Page, name: string, email: string, time: string) {
  await showEnglish(page);
  await page.goto('/book');
  await expect(
    page.getByRole('heading', { name: 'Book with Example Studio' }),
  ).toBeVisible();
  await selectChoice(page, /^Haircut 30 min/);
  await selectChoice(page, 'Alex');
  const date = page.locator('input[type=date]');
  await date.fill(await nextWorkingDay(date));
  await selectChoice(page, time);
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByRole('button', { name: 'Confirm appointment', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Your appointment is booked' }),
  ).toBeVisible();
}

async function signUp(page: Page, email: string) {
  await showEnglish(page);
  await page.goto('/sign-up');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill('example-browser-password');
  await page
    .getByLabel('Repeat the password', { exact: true })
    .fill('example-browser-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/account$/);
}

async function setOwnerPassword(page: Page, hash: string, password: string) {
  await showEnglish(page);
  await page.goto(`/owner-setup${hash}`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Repeat the password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Set password', exact: true }).click();
}

test('the homepage loads in Hebrew (default locale) with RTL direction and passes accessibility', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  // No locale cookie — Hebrew is the default.
  await page.goto('/');
  // Hebrew hero heading
  await expect(
    page.getByRole('heading', { name: 'התור הבא שלך, בפשטות.' }),
  ).toBeVisible();
  // The html element carries dir="rtl" for the default locale
  const dir = await page.evaluate(() =>
    document.documentElement.getAttribute('dir'),
  );
  expect(dir).toBe('rtl');
  const lang = await page.evaluate(() =>
    document.documentElement.getAttribute('lang'),
  );
  expect(lang).toBe('he');
  // Hebrew navigation
  const navigation = page.getByRole('navigation', {
    name: 'Primary navigation',
  });
  await expect(navigation).toBeVisible();
  await expect(
    navigation.getByRole('link', { name: 'דף הבית' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(navigation.getByRole('link', { name: 'שירותים' })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'הזמנה' })).toBeVisible();
  // Service card links use Hebrew "הזמן [name]"
  const serviceBooking = page.getByRole('link', { name: 'הזמן Haircut' });
  await expect(serviceBooking).toHaveAttribute('href', /\/book\?service=/);
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(scan.violations).toEqual([]);
});

test('the locale switcher changes the UI from Hebrew to English and back', async ({
  page,
}) => {
  await page.goto('/');
  // Hebrew by default
  await expect(
    page.getByRole('heading', { name: 'התור הבא שלך, בפשטות.' }),
  ).toBeVisible();
  // Switch to English
  await page.getByRole('button', { name: 'English' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your next appointment, made simple.' }),
  ).toBeVisible();
  const dirEn = await page.evaluate(() =>
    document.documentElement.getAttribute('dir'),
  );
  expect(dirEn).toBe('ltr');
  // Switch back to Hebrew
  await page.getByRole('button', { name: 'עברית' }).click();
  await expect(
    page.getByRole('heading', { name: 'התור הבא שלך, בפשטות.' }),
  ).toBeVisible();
  const dirHe = await page.evaluate(() =>
    document.documentElement.getAttribute('dir'),
  );
  expect(dirHe).toBe('rtl');
});

test('the English booking experience is responsive and accessible', async ({
  page,
}) => {
  await showEnglish(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(
    page.getByRole('heading', {
      name: 'Your next appointment, made simple.',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Primary navigation' }),
  ).toBeVisible();
  const navigation = page.getByRole('navigation', {
    name: 'Primary navigation',
  });
  await expect(navigation.getByRole('link', { name: 'Home' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(
    navigation.getByRole('link', { name: 'Services' }),
  ).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Book' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Book an appointment' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Haircut' })).toBeVisible();
  const serviceBooking = page.getByRole('link', { name: 'Book Haircut' });
  await expect(serviceBooking).toHaveAttribute('href', /\/book\?service=/);
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(scan.violations).toEqual([]);

  await serviceBooking.click();
  await expect(page).toHaveURL(/\/book\?service=/);
  await expect(
    page.getByRole('heading', { name: 'Book with Example Studio' }),
  ).toBeVisible();
  await expect(
    page.getByRole('radio', { name: /^Haircut 30 min/ }),
  ).toBeChecked();
  const bookingScan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(bookingScan.violations).toEqual([]);
});

test('the homepage supports wide-screen browsing and section navigation', async ({
  page,
}) => {
  await showEnglish(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Services' })
    .click();
  await expect(page).toHaveURL(/\/#services$/);
  await expect(
    page.getByRole('heading', { name: 'Choose what works for you' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: 'Footer navigation' })
      .getByRole('link', { name: 'Book' }),
  ).toHaveAttribute('href', '/book');
  const serviceColumns = await page
    .locator('.website-service-grid')
    .evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.split(' ').filter(Boolean),
    );
  expect(serviceColumns).toHaveLength(3);
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});

test('books as a guest and opens the private link without signing in', async ({
  page,
}) => {
  await book(page, 'Example Guest', 'guest@example.test', '09:00');
  const link = page.getByRole('link', { name: /manage.*appointment/i });
  const href = await link.getAttribute('href');
  expect(href).toMatch(/\/manage\/[a-f0-9-]+#[a-f0-9]{64}$/);
  if (!href)
    throw new Error('Booking confirmation did not provide a private link.');
  await page.goto(href.split('#')[0]!);
  await expect(
    page.getByText(/^This appointment is not available/),
  ).toBeVisible();
  await page.goto(href);
  await expect(page).toHaveURL(/\/manage\//);
  const day = page.getByLabel('New day', { exact: true });
  await day.fill(await nextWorkingDay(day));
  await page.getByRole('button', { name: 'Show available times' }).click();
  await page
    .getByLabel('New time', { exact: true })
    .selectOption({ label: '09:15' });
  await page.getByRole('button', { name: 'Save new time' }).click();
  await expect(
    page.getByText('Your appointment has been rescheduled.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /cancel appointment/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /cancel appointment/i }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('an account sees a booking made while signed in', async ({ page }) => {
  await signUp(page, 'customer@example.test');
  await book(page, 'Example Customer', 'customer@example.test', '10:00');
  await page.goto('/account');
  await expect(page.getByText('Haircut', { exact: true })).toBeVisible();
});

test('a guest booking is not claimed by signing up with the same contact email', async ({
  page,
  browser,
  baseURL,
}) => {
  await book(page, 'Unlinked Guest', 'unlinked@example.test', '11:00');
  const href = await page
    .getByRole('link', { name: /manage.*appointment/i })
    .getAttribute('href');
  expect(href).toMatch(/\/manage\/[a-f0-9-]+#[a-f0-9]{64}$/);
  if (!href)
    throw new Error('Booking confirmation did not provide a private link.');
  await signUp(page, 'unlinked@example.test');
  await expect(
    page.getByRole('heading', { name: 'You have no upcoming appointments' }),
  ).toBeVisible();

  await page.getByLabel('Private link', { exact: true }).fill('not-a-link');
  await page.getByRole('button', { name: 'Save to this account' }).click();
  await expect(
    page.getByText(
      'Paste the full private link from the booking confirmation.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'You have no upcoming appointments' }),
  ).toBeVisible();

  await page
    .getByLabel('Private link', { exact: true })
    .fill(href.replace(/#[a-f0-9]{64}$/i, `#${'ab'.repeat(32)}`));
  await page.getByRole('button', { name: 'Save to this account' }).click();
  await expect(
    page.getByText('This visit could not be saved to this account.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'You have no upcoming appointments' }),
  ).toBeVisible();

  const saveVisit = page.getByRole('button', { name: 'Save to this account' });
  const saveAndWait = () => {
    const posted = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes('/account'),
    );
    return Promise.all([posted, saveVisit.click()]);
  };
  await page.getByLabel('Private link', { exact: true }).fill(href);
  await saveAndWait();
  await expect(
    page.getByText('This visit is saved to your account.'),
  ).toBeVisible();
  await expect(page.getByText('Haircut', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'You have no upcoming appointments' }),
  ).toHaveCount(0);

  await page.getByLabel('Private link', { exact: true }).fill(href);
  await saveAndWait();
  await expect(
    page.getByText('This visit is saved to your account.'),
  ).toBeVisible();
  await expect(
    page.getByText('This visit could not be saved to this account.'),
  ).toHaveCount(0);

  const other = await browser.newContext({ baseURL });
  await showEnglishInContext(other);
  const otherPage = await other.newPage();
  await signUp(otherPage, 'other-claimer@example.test');
  await otherPage.getByLabel('Private link', { exact: true }).fill(href);
  await otherPage.getByRole('button', { name: 'Save to this account' }).click();
  await expect(
    otherPage.getByText('This visit could not be saved to this account.'),
  ).toBeVisible();
  await expect(
    otherPage.getByRole('heading', {
      name: 'You have no upcoming appointments',
    }),
  ).toBeVisible();
  await other.close();
});

test('a signed-in customer saves a guest visit from its private page', async ({
  page,
}) => {
  await book(page, 'Later Guest', 'later@example.test', '16:00');
  const href = await page
    .getByRole('link', { name: /manage.*appointment/i })
    .getAttribute('href');
  if (!href)
    throw new Error('Booking confirmation did not provide a private link.');
  await page.goto(href);
  await expect(
    page.getByText(
      'Sign in to save this visit to an account, then paste the private link on the account page.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save to my account' }),
  ).toHaveCount(0);
  await signUp(page, 'later-account@example.test');
  await page.goto(href);
  await page.getByRole('button', { name: 'Save to my account' }).click();
  await page.getByRole('button', { name: 'Save this visit' }).click();
  await expect(
    page.getByText('This visit is saved to your account.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Reschedule appointment', level: 2 }),
  ).toBeVisible();
  await page.goto('/account');
  await expect(page.getByText('Haircut', { exact: true })).toBeVisible();
});

test('the real sign-in flow limits repeated failures for unknown emails', async ({
  page,
}) => {
  await showEnglish(page);
  await page.goto('/sign-in');
  const email = page.getByLabel('Email', { exact: true });
  const password = page.getByLabel('Password', { exact: true });
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
  for (let attempt = 0; attempt < 9; attempt += 1) {
    await email.fill('limited@example.test');
    await password.fill('never-the-right-password');
    await signIn.click();
    await expect(password).toHaveValue('');
  }
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    'Too many sign-in attempts. Try again in 15 minutes.',
  );
});

test('an owner grants staff access, and staff can book off-grid and see schedule conflicts', async ({
  page: owner,
  browser,
  baseURL,
}) => {
  const staffContext = await browser.newContext({ baseURL });
  await showEnglishInContext(staffContext);
  await showEnglish(owner);
  const staff = await staffContext.newPage();
  await signUp(staff, 'staff@example.test');
  const staffId = await staff.getByTestId('account-id').innerText();
  await staff.goto('/staff');
  await expect(
    staff.getByRole('heading', { name: 'No staff access' }),
  ).toBeVisible();

  const hash = process.env.BROWSER_TEST_OWNER_HASH;
  const staleHash = process.env.BROWSER_TEST_STALE_OWNER_HASH;
  if (!hash || !staleHash)
    throw new Error('Run the browser test through npm run test:e2e.');
  const password = 'example-owner-password';
  await setOwnerPassword(owner, staleHash, 'unused-example-password');
  await expect(owner.locator('form').getByRole('alert')).toContainText(
    'invalid, expired or already used',
  );
  await setOwnerPassword(owner, hash, password);
  await expect(owner).toHaveURL(/\/sign-in$/);
  await setOwnerPassword(owner, hash, 'unused-example-password');
  await expect(owner.locator('form').getByRole('alert')).toContainText(
    'invalid, expired or already used',
  );
  await owner.goto('/sign-in');
  await owner.getByLabel('Email', { exact: true }).fill('owner@example.test');
  await owner.getByLabel('Password', { exact: true }).fill(password);
  await owner.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(owner).toHaveURL(/\/staff\/appearance$/);
  await expect(owner.getByText('Practitioner A')).toBeVisible();
  await expect(
    owner.getByText(
      'Do customers come for a particular person or the next opening?',
    ),
  ).toBeVisible();
  await owner.getByRole('radio', { name: 'Team Studio' }).check();
  await owner.getByRole('button', { name: 'Use this layout' }).click();
  await expect(owner).toHaveURL(/\/$/);
  await owner.goto('/staff/access');
  await owner.getByLabel('Account ID', { exact: true }).fill(staffId);
  await owner
    .getByRole('combobox', { name: 'Staff member', exact: true })
    .selectOption({ label: 'Alex' });
  await owner.getByRole('button', { name: 'Grant access' }).click();
  await expect(owner.getByText('Staff access saved.')).toBeVisible();

  await staff.goto('/staff');
  await expect(
    staff.getByRole('heading', { name: 'Staff schedule' }),
  ).toBeVisible();
  const staffScan = await new AxeBuilder({ page: staff })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(staffScan.violations).toEqual([]);
  const day = staff.getByLabel('Day', { exact: true });
  const baseDate = await day.inputValue();
  const date = new Date(`${baseDate}T00:00:00.000Z`);
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  const localDate = date.toISOString().slice(0, 10);
  await day.fill(localDate);
  await staff
    .getByRole('combobox', { name: 'Staff member', exact: true })
    .selectOption({ label: 'Alex' });
  await staff.getByRole('button', { name: 'Show schedule' }).click();
  await expect(staff).toHaveURL(new RegExp(`/staff\\?date=${localDate}`));

  await staff
    .getByRole('combobox', { name: 'Service and staff member' })
    .selectOption({ label: 'Haircut with Alex' });
  await staff
    .getByLabel('Start time', { exact: true })
    .fill(`${localDate}T14:07`);
  await staff.getByLabel('Customer name').fill('Example Call-in');
  await staff.getByLabel('Customer phone').fill('555-0101');
  await staff
    .getByRole('button', { name: 'Book appointment', exact: true })
    .click();
  const booking = staff.getByRole('heading', {
    name: 'Haircut · Example Call-in',
  });
  await expect(booking).toBeVisible();

  await staff.goto('/staff/settings');
  await staff
    .getByLabel('Starts at', { exact: true })
    .fill(`${localDate}T14:00`);
  await staff.getByLabel('Ends at', { exact: true }).fill(`${localDate}T15:00`);
  await staff.getByRole('button', { name: 'Add time off or closure' }).click();
  await expect(
    staff.getByText(
      'Reschedule or cancel affected appointments before changing the schedule.',
    ),
  ).toBeVisible();
  await staff.getByRole('link', { name: /14:07.*Alex/ }).click();
  await expect(booking).toBeVisible();
  const appointment = staff.getByRole('listitem').filter({ has: booking });
  await appointment.getByText('Reschedule', { exact: true }).click();
  await appointment.getByLabel('New start time').fill(`${localDate}T15:07`);
  await appointment.getByRole('button', { name: 'Save new time' }).click();
  await expect(appointment.getByText(/15:07.*Alex/)).toBeVisible();
  await appointment.getByRole('button', { name: 'Cancel appointment' }).click();
  await expect(
    appointment.getByText('Cancelled', { exact: true }),
  ).toBeVisible();

  await staff.goto('/staff/access');
  await expect(
    staff.getByText('Only an owner can grant or revoke staff access.'),
  ).toBeVisible();

  await owner.reload();
  const staffRow = owner.getByRole('listitem').filter({ hasText: 'Alex' });
  await staffRow.getByText('Review removal', { exact: true }).click();
  await staffRow.getByRole('button', { name: 'Revoke access' }).click();
  await expect(owner.getByText('Staff access revoked.')).toBeVisible();
  await staff.goto('/staff');
  await expect(
    staff.getByRole('heading', { name: 'No staff access' }),
  ).toBeVisible();
  await staffContext.close();
});
