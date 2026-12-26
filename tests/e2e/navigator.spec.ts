import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ARTIFACT_DIR =
  '/Users/piyushkumar/.gemini/antigravity/brain/4f00325f-ec08-4cb3-b65e-e934bad612e9';

async function seedNavigatorData(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const now = new Date().toISOString();
    const dbReq = indexedDB.open('personal-os');
    await new Promise<void>((resolve, reject) => {
      dbReq.onerror = () => reject(dbReq.error);
      dbReq.onsuccess = () => {
        const db = dbReq.result;
        const tx = db.transaction(['folders', 'items'], 'readwrite');
        const folderStore = tx.objectStore('folders');
        const itemStore = tx.objectStore('items');

        folderStore.put({
          id: 'folder-cpp',
          name: 'C++',
          section: 'notes',
          parent_id: null,
          user_id: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
        folderStore.put({
          id: 'folder-pointers',
          name: 'Pointers',
          section: 'notes',
          parent_id: 'folder-cpp',
          user_id: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
        folderStore.put({
          id: 'folder-empty',
          name: 'Empty Folder',
          section: 'notes',
          parent_id: null,
          user_id: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });

        itemStore.put({
          id: 'note-html',
          type: 'note',
          title: 'index.html',
          body: '```html\n<!DOCTYPE html>\n<html><body>Hello</body></html>\n```',
          completed: false,
          due_at: null,
          folder_id: 'folder-cpp',
          user_id: null,
          attachments: [],
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
        itemStore.put({
          id: 'note-ptr',
          type: 'note',
          title: 'smart_pointers.cpp',
          body: '```cpp\nstd::unique_ptr<int> p = std::make_unique<int>(42);\n```',
          completed: false,
          due_at: now,
          folder_id: 'folder-pointers',
          user_id: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
        itemStore.put({
          id: 'note-empty',
          type: 'note',
          title: '',
          body: '',
          completed: false,
          due_at: null,
          folder_id: null,
          user_id: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  await page.reload();
}

test.describe('Navigator Drill-Down Explorer', () => {
  test('screenshots, axe, fence badge, empty folders toggle, and keyboard flow', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('knowted:local-mode', '1');
      window.localStorage.setItem(
        'knowted:settings',
        JSON.stringify({ theme: 'evening', defaultLandingView: 'notes' })
      );
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForSelector('aside[aria-label="Primary navigation"]');
    await page.getByRole('button', { name: /^Notes/ }).first().click();
    await page.waitForSelector('nav[aria-label="Folder breadcrumb"]');
    await seedNavigatorData(page);
    await page.waitForSelector('aside[aria-label="Primary navigation"]');
    await page.getByRole('button', { name: /^Notes/ }).first().click();
    await page.waitForSelector('nav[aria-label="Folder breadcrumb"]');

    // Check 5: HTML fence shows HTML badge and no ``` text
    await expect(page.getByText('HTML', { exact: true }).first()).toBeVisible();
    await expect(page.locator('button[data-nav-row="true"]', { hasText: '```' })).toHaveCount(0);

    // Check 4: axe on the Navigator (All level, Evening) after 150ms enter animation settles
    await page.waitForTimeout(300);
    const axeResults = await new AxeBuilder({ page })
      .include('[data-testid="notes-navigator"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);

    // Screenshot 1: Evening 1440 All level
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-evening-1440-all.png` });

    // Check 6: Zero-note folders hidden until "Show empty folders" is on
    await page.locator('nav[aria-label="Folder breadcrumb"] button').first().click();
    await expect(page.getByRole('option', { name: /Empty Folder/ })).toHaveCount(0);
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-evening-1440-picker.png` });

    await page.getByRole('checkbox', { name: 'Show empty folders' }).check();
    await expect(page.getByRole('option', { name: /Empty Folder/ })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Show empty folders' }).uncheck();

    // Navigate into C++ folder
    await page.getByRole('option', { name: /C\+\+/ }).click();
    await expect(page.getByText('Notes in C++ (1)')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-evening-1440-folder.png` });

    // Search state
    const searchInput = page.getByPlaceholder('Search notes…');
    await searchInput.fill('unique_ptr');
    await expect(page.getByText('smart_pointers.cpp')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-evening-1440-search.png` });
    await searchInput.press('Escape');

    // Keyboard flow: + New menu -> create note -> delete with Backspace + undo -> Backspace up
    const newBtn = page.getByRole('button', { name: 'New', exact: true });
    await newBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'New note' })).toBeFocused();
    await page.keyboard.press('Enter');

    // Navigate back to All via breadcrumb or Backspace
    const firstRow = page.locator('button[data-nav-row="true"]').first();
    await firstRow.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Backspace');
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();

    // Paper theme at 1440px & 390px
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'paper');
    });
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-paper-1440-folder.png` });

    // Mobile 390px Evening & Paper
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'evening');
    });
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-evening-390-folder.png` });

    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'paper');
    });
    await page.screenshot({ path: `${ARTIFACT_DIR}/nav-paper-390-folder.png` });
  });
});
