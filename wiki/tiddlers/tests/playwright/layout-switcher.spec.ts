import { expect, test } from '@playwright/test';

test('快捷键切换布局只标示当前项；空布局选中标准布局', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof $tw !== 'undefined' && !!$tw.rootWidget);
  await page.evaluate(() => {
    $tw.wiki.addTiddler({ title: '$:/language', text: '$:/languages/zh-Hans' });
    $tw.wiki.setText('$:/layout', 'text', undefined, '');
  });
  const dialog = page.locator('.tc-modal');
  const chosen = dialog.locator('.linonetwo-simple-layout-launcher-item.tc-chosen');
  for (const [current, target] of [['标准布局', '自我商店'], ['自我商店', '标准布局']]) {
    await page.keyboard.press('Control+Shift+l');
    await expect(chosen).toHaveCount(1);
    await expect(chosen).toContainText(current);
    await expect(chosen).toHaveCSS('outline-style', 'solid');
    await dialog.getByRole('link').filter({ hasText: target }).click();
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.locator('.tc-story-river')).toBeVisible();
});
