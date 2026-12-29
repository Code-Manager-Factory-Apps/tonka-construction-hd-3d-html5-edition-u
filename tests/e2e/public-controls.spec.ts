import { expect, test } from '@playwright/test';

const modes = [
  { label: '3D MODERN', selector: 'canvas.world-canvas' },
  { label: 'CLASSIC 96', selector: 'canvas.world-canvas' },
] as const;

for (const mode of modes) {
  test(`${mode.label}: public-control playthrough, reload and browser error check`, async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`));

    await page.goto('/');
    await expect(page.getByText('FOREMAN JOE', { exact: true })).toBeVisible();
    await expect(page.locator(mode.selector)).toBeVisible();
    await page.getByRole('button', { name: mode.label }).click();
    await expect(page.locator('canvas.world-canvas')).toBeVisible();

    await page.getByRole('button', { name: 'QUARRY' }).click();
    await expect(page.getByText('QUARRY', { exact: true }).last()).toBeVisible();
    await page.getByRole('button', { name: /WORK/ }).click();
    await expect(page.getByText(/WORKING/)).toBeVisible();
    await page.getByRole('button', { name: 'HORN' }).click();
    await expect(page.getByText(/BEEP BEEP/)).toBeVisible();
    await page.getByRole('button', { name: '← MAP' }).click();
    await expect(page.getByRole('navigation', { name: 'Choose an adventure' })).toBeVisible();

    await page.reload();
    await expect(page.locator('canvas.world-canvas')).toBeVisible();
    await expect(page.getByText('FOREMAN JOE', { exact: true })).toBeVisible();
    expect(pageErrors, 'uncaught browser errors').toEqual([]);
    expect(consoleErrors, 'browser console errors').toEqual([]);
    expect(failedRequests, 'failed browser requests').toEqual([]);
  });
}

test('sound manifest loads from the shipped media path', async ({ page }) => {
  const mediaResponses: number[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/media/sounds_mp3.json')) mediaResponses.push(response.status());
  });
  await page.goto('/');
  await page.evaluate(() => fetch('./media/sounds_mp3.json'));
  expect(mediaResponses, 'sound manifest must load from the shipped media path').toContain(200);
});

test('Time Card progress persists after reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'TIME CARD Builder progress' }).click();
  await page.reload();
  const saved = await page.evaluate(() => localStorage.getItem('tc96-builder-v1'));
  expect(saved, 'Time Card progress must persist under the shared save key').not.toBeNull();
});

test('Foreman Joe narration starts through the public app', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'QUARRY Dig and haul' }).click();
  expect(await page.locator('audio').count(), 'Foreman Joe narration should create an audio element').toBeGreaterThan(0);
});
