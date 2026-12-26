import { expect, test } from '@playwright/test';

test('a double tap on Create stays in the list, and one tap later the tabs work', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Wrist curl');
  const button = await page.getByRole('button', { name: 'Create', exact: true }).boundingBox();
  if (!button) throw new Error('No Create button');
  const [x, y] = [button.x + button.width / 2, button.y + button.height / 2];

  await page.mouse.click(x, y);
  await page.waitForURL('/');
  await page.mouse.click(x, y); // here lies a tab now
  await page.waitForTimeout(600);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Wrist curl' })).toBeVisible();

  await page.mouse.click(x, y);
  await expect(page).toHaveURL('/progress');
});
