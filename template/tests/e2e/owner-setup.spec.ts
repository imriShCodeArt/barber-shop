import { randomBytes } from 'node:crypto';

import { expect, test } from '@playwright/test';

test('owner setup requires a fragment and sends it only in the action body', async ({
  page,
}) => {
  const token = randomBytes(32).toString('base64url');
  await page
    .context()
    .addCookies([
      { name: 'locale', value: 'en', domain: '127.0.0.1', path: '/' },
    ]);
  await page.goto('/owner-setup?token=not-a-setup-link');
  await expect(
    page.getByText('Open the complete owner setup link from the operator.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set password' })).toHaveCount(
    0,
  );

  const navigation = await page.goto(`/owner-setup#${token}`);
  expect(navigation?.request().url()).not.toContain(token);
  expect(await navigation?.text()).not.toContain(token);
  await expect(page).toHaveURL(/\/owner-setup$/);

  const password = 'example-owner-password';
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Repeat the password', { exact: true }).fill(password);
  const actionResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/owner-setup',
  );
  await page.getByRole('button', { name: 'Set password' }).click();
  const response = await actionResponse;
  expect(response.request().url()).not.toContain(token);
  expect(response.request().postData()).toContain(token);
  const body = await response.text();
  expect(body).not.toContain(token);
  expect(body).not.toContain(password);
  await expect(
    page.getByText('This setup link is invalid, expired or already used.'),
  ).toBeVisible();
});
