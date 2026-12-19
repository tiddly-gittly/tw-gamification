import { expect, test } from '@playwright/test';

const title = 'Activity Log Test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => $tw.wiki.tiddlerExists('$:/plugins/linonetwo/activity-log-tools'))).toBe(true);
  await page.evaluate(log => {
    $tw.wiki.addTiddler({ title: '$:/language', text: '$:/languages/en-GB' });
    $tw.wiki.addTiddler({
      title: log,
      type: 'application/x-tiddler-dictionary',
      'activity-log-type': 'date',
      'date-created': 'custom field',
      tags: ['$:/Tags/ActivityLog'],
      text: '0: 1704099600000\n1: 1704099600000\n2: 1704103200000',
    });
    $tw.wiki.addTiddler({ title: '$:/StoryList', list: [log] });
  }, title);
});

test('invalid action timestamps cannot replace an existing log or silently record now', async ({ page }) => {
  const result = await page.evaluate(log => {
    const before = $tw.wiki.getTiddlerText(log);
    const options = { parentWidget: $tw.rootWidget };
    $tw.wiki.invokeActionString('<$action-create-activity-log $logTitle=<<log>> $overwrite="yes" $addRecord="yes" $timestamp="invalid"/>', null, { log }, options);
    $tw.wiki.invokeActionString('<$action-add-activity-to-log $logTitle=<<log>> $timestamp="1e30"/>', null, { log }, options);
    return { before, after: $tw.wiki.getTiddlerText(log) };
  }, title);
  expect(result.after).toBe(result.before);
});

test('interval logs debounce timed events even after the event cache is cleared', async ({ page }) => {
  const records = await page.evaluate(log => {
    const generator = 'Interval generator';
    $tw.wiki.addTiddler({ title: generator, 'reality-event-type': 'SmallReward', 'activity-log': log });
    $tw.wiki.invokeActionString('<$action-manage-activity-log $logTitle=<<log>> $operation="convert" $format="day-interval"/>', null, { log }, { parentWidget: $tw.rootWidget });
    const send = (timestamp: number) => $tw.rootWidget.dispatchEvent({
      type: 'tm-add-reality-event',
      paramObject: { generator, timestamp, configs: { 'find-duplicate': 'debounce', 'debounce-duration': 60 } },
    });
    send(1704103200001);
    send(1704103260000);
    return $tw.wiki.filterTiddlers(`[[${log}]activityevents[]]`);
  }, title);
  expect(records).toHaveLength(4);
  expect(JSON.parse(records[3])).toMatchObject({ start: '2024-01-01T10:01:00.000Z' });
});

test('range filters keep simultaneous points, exclude the end and invalidate on writes', async ({ page }) => {
  const result = await page.evaluate(log => {
    const query = (suffix: string) => $tw.wiki.filterTiddlers(`[[${log}]activityevents${suffix}[20240101090000000],[20240101100000000]]`);
    const events = query('').map(text => JSON.parse(text) as { id: string; start: string });
    const titles = query(':titles');
    const times = query(':timestamps');
    $tw.wiki.setTiddlerData(log, { 0: '1704103200000' });
    return { events, titles, times, after: query('') };
  }, title);
  expect(result.titles).toEqual([title]);
  expect(result.times).toContain('20240101090000000');
  expect(result.events).toHaveLength(2);
  expect(result.events[0].id).not.toBe(result.events[1].id);
  expect(result.events[0].start).toBe('2024-01-01T09:00:00.000Z');
  expect(result.after).toEqual([]);
});

test('a partial day includes daily totals, but the next day and reversed ranges do not', async ({ page }) => {
  const matches = await page.evaluate(log => {
    const day = new Date(2024, 0, 1);
    $tw.wiki.setTiddlerData(log, { [`daily-count-rle${day.getTime()}`]: '10000' }, { 'activity-log-type': 'daily-count-rle' });
    const start = new Date(2024, 0, 1, 9).toISOString();
    const end = new Date(2024, 0, 1, 10).toISOString();
    const query = (from: string, to: string) => $tw.wiki.filterTiddlers(`[[${log}]activityevents[${from}],[${to}]]`);
    return { during: query(start, end), reversed: query(end, start), next: query('2024-01-02', '2024-01-03') };
  }, title);
  expect(matches.during).toHaveLength(1);
  expect(JSON.parse(matches.during[0])).toMatchObject({ allDay: true, start: '2024-01-01', extendedProps: { activityCount: 10_000 } });
  expect(matches.reversed).toEqual([]);
  expect(matches.next).toEqual([]);
});

test('backfill and conversion use core modals; undo expires on the next edit', async ({ page }) => {
  const article = page.locator(`[data-tiddler-title="${title}"]`);
  const modal = page.locator('.tc-modal');
  const yesterday = article.getByRole('button', { name: 'Log yesterday' });
  await yesterday.click();
  await article.getByRole('button', { name: 'Log another date' }).click();
  const input = modal.locator('input[type=date]');
  await input.fill('2099-01-01');
  await modal.getByRole('button', { name: 'Add check-in' }).click();
  await expect(page.locator('.tc-notification').last()).toContainText('Choose today or an earlier date');
  await input.fill('2023-12-01');
  await modal.getByRole('button', { name: 'Add check-in' }).click();
  const records = () => page.evaluate(log => $tw.wiki.filterTiddlers(`[[${log}]activityevents[]]`), title);
  const before = await records();
  expect(before).toHaveLength(5);
  expect(JSON.parse(before[0])).toMatchObject({ start: '2023-12-01', allDay: true });
  await modal.getByRole('button', { name: 'close', exact: true }).click();
  await article.getByRole('button', { name: 'Log another date' }).click();
  await expect(input).toHaveValue('');
  await modal.getByRole('button', { name: 'close', exact: true }).click();
  const formats = article.getByRole('button', { name: 'Choose log format' });
  await formats.click();
  await expect(modal.locator('canvas')).toBeVisible();
  await expect(modal.getByRole('button', { name: 'Use timestamps' })).toHaveCount(0);
  const convert = modal.getByRole('button', { name: 'Use run-length encoding' });
  page.once('dialog', dialog => dialog.accept());
  await convert.click();
  await expect(convert).toHaveCount(0);
  const undo = modal.getByRole('button', { name: 'Undo last conversion' });
  await expect(undo).toHaveAttribute('title', 'Undo until the next edit or page reload.');
  await undo.click();
  expect(await records()).toEqual(before);
  page.once('dialog', dialog => dialog.accept());
  await convert.click();
  await modal.getByRole('button', { name: 'Use timestamps' }).click();
  expect((await records()).every(record => (JSON.parse(record) as { allDay: boolean }).allDay)).toBe(true);
  const rows = await page.evaluate(log => $tw.wiki.filterTiddlers(`[[${log}]activitylogrecords[]]`)[0], title);
  expect(JSON.parse(rows)).toMatchObject([{ count: 1 }, { count: 3 }, { title: '2023-12-01', count: 1 }]);
  await modal.getByRole('button', { name: 'close', exact: true }).click();
  await yesterday.click();
  await formats.click();
  await expect(undo).toHaveCount(0);
  expect(await page.evaluate(log => $tw.wiki.getTiddler(log)?.fields['date-created'], title)).toBe('custom field');
});

test('cancelling a lossy conversion preserves exact times and shows the localized warning', async ({ page }) => {
  await page.evaluate(() => $tw.wiki.addTiddler({ title: '$:/language', text: '$:/languages/zh-Hans' }));
  await page.getByRole('button', { name: '选择记录格式' }).click();
  const modal = page.locator('.tc-modal');
  const before = await page.evaluate(log => $tw.wiki.getTiddlerText(log), title);
  const dialogPromise = page.waitForEvent('dialog');
  const click = modal.getByRole('button', { name: '切换到每日次数' }).click();
  const dialog = await dialogPromise;
  await dialog.dismiss();
  await click;
  expect(dialog.message()).toContain('丢失打卡的具体时刻');
  expect(await page.evaluate(log => $tw.wiki.getTiddlerText(log), title)).toBe(before);
  await expect(modal.getByRole('button', { name: '撤销上次转换' })).toHaveCount(0);
});
