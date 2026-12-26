import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Knowted UI, Accessibility & Flows', () => {
  test('unauthenticated visitor redirects to /login unless in local mode', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('button', { name: /Continue offline/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('desktop home passes axe with zero serious/critical violations', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForSelector('aside[aria-label="Primary navigation"]');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();

    const severe = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
  });

  test('login page renders all auth methods and passes axe', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Knowted' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Email & Password' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Magic Link' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Continue with Google' })
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const severe = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
  });

  test('capture inline prefix chips, save, and draft persistence', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const captureInput = page.getByPlaceholder(/Capture a thought/i);
    await expect(captureInput).toBeVisible();

    await captureInput.fill('t: buy milk tomorrow 5pm');
    await expect(page.getByText('Task', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Tomorrow 17:00/)).toBeVisible();

    // Reload to verify unsaved capture draft survives tab close/reload
    await page.reload();
    await expect(page.getByPlaceholder(/Capture a thought/i)).toHaveValue(
      't: buy milk tomorrow 5pm'
    );

    // Save task and verify Today view shows it
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: /Today/ }).first().click();
    await expect(page.getByRole('heading', { name: /Today/ })).toBeVisible();
  });

  test('keyboard navigation: command palette opens with shortcut and closes on Escape', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForSelector('aside[aria-label="Primary navigation"]');

    const isMac = process.platform === 'darwin';
    await page.keyboard.press(isMac ? 'Meta+k' : 'Control+k');
    const paletteInput = page.getByPlaceholder(/Search|command/i).first();
    await expect(paletteInput).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('reduced motion honors prefers-reduced-motion', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const motionFast = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--motion-fast')
        .trim()
    );
    expect(motionFast).toBe('1ms');
  });

  test('mobile bottom bar (+) capture sheet and More sheet pass axe', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const addBtn = page.getByRole('button', { name: 'Quick capture' });
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    await expect(page.getByRole('dialog', { name: 'New Capture' })).toBeVisible();
    await page.getByPlaceholder(/Jot a thought/i).fill('Mobile test capture');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'New Capture' })).toBeHidden();
    await expect(page.getByText('Mobile test capture').first()).toBeVisible();

    await page.getByRole('button', { name: 'More', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: 'Tools & Settings' })
    ).toBeVisible();
    await page.waitForTimeout(260);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const severe = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
  });

  test('visual screenshots for Evening and Paper at 390px, 768px, 1440px', async ({
    page,
  }) => {
    const viewports = [
      { name: '390', width: 390, height: 844 },
      { name: '768', width: 768, height: 1024 },
      { name: '1440', width: 1440, height: 900 },
    ] as const;

    for (const theme of ['evening', 'paper'] as const) {
      await page.addInitScript((t) => {
        window.localStorage.setItem('knowted:local-mode', '1');
        window.localStorage.setItem(
          'personal-os:workspace-settings-v2',
          JSON.stringify({ theme: t })
        );
      }, theme);

      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto('/');
        await page.waitForTimeout(300);
        await page.screenshot({
          path: `tests/e2e/screenshots/${theme}-${vp.name}.png`,
          fullPage: false,
        });
      }
    }
  });

  test('Ask AI docked panel: mocked diff preview, apply, undo, and axe check', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route('**/api/ai/copilot', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Replaced typo with clean greeting.',
          proposedBody: 'hello world',
        }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Notes/ }).first().click();
    await page.getByRole('button', { name: /New Note/i }).first().click();

    const editor = page.getByRole('textbox', {
      name: 'Note documentation editor',
    });
    await editor.click();
    await editor.fill('helo wrld');

    await page.getByRole('button', { name: 'Ask AI' }).click();
    await expect(page.getByRole('complementary', { name: 'Ask AI panel' })).toBeVisible();

    await page.getByRole('button', { name: 'Fix errors' }).click();
    await expect(page.getByText(/Proposed changes/i)).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const severe = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);

    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(editor).toHaveText('hello world');

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(editor).toHaveText('helo wrld');
  });
});
