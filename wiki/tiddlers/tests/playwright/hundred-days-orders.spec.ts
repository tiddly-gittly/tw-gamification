import { expect, type Page, test } from '@playwright/test';

const gold = '$:/plugins/linonetwo/ego-store-lite/configs/Golds';
const marker = '$:/temp/HundredDays/Store';
const product = 'Fixture/Hundred Days';
const goods = '$:/tags/ego-store-lite/goods';
const orderTag = '$:/tags/HundredDays/Order';
const card = `.ego-store-lite-game-buttons-list-item[data-title="${product}"]`;
const buy = `${card} button`;
const item = { title: product, tags: [goods], 'hd-sku': 'books', 'hd-quantity': '3', 'gold-amount': '2.5' };

// Each Playwright page owns an in-memory wiki from the read-only test server.
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof $tw !== 'undefined' && !!$tw.rootWidget);
  await page.evaluate(({ gold, marker, item }) => {
    const wiki = $tw.wiki;
    wiki.addTiddler({ title: gold, text: '5.0', fixture: 'yes' });
    wiki.addTiddler({ title: marker, text: '1' });
    wiki.addTiddler({ ...item, text: '' });
    wiki.addTiddler({ title: '$:/language', text: '$:/languages/zh-Hans' });
    wiki.addTiddler({ title: '$:/layout', text: '$:/plugins/linonetwo/ego-store-lite/tiddlywiki-ui/layout/game-layout' });
  }, { gold, marker, item });
  await page.locator('.ego-store-lite-container .tc-tab-buttons button').filter({ hasText: /商店|Store/ }).first().click();
  await expect(page.locator(buy)).toBeVisible();
});

async function state(page: Page) {
  return page.evaluate(({ gold, orderTag, product }) => {
    const wiki = $tw.wiki;
    return {
      gold: wiki.getTiddlerText(gold),
      logged: wiki.tiddlerExists(`${product}-Log`),
      orders: wiki.filterTiddlers(`[tag[${orderTag}]]`).map(title => wiki.getTiddler(title)!.fields),
    };
  }, { gold, orderTag, product });
}

test('确认后只扣一次标价，生成持久的待领订单并保留已领订单', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async dialog => {
    dialogs.push(dialog.message());
    await dialog.accept();
  });
  await page.locator(buy).dblclick();
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0]).toContain('books × 3 — 2.5');
  const first = await state(page);
  expect(first).toMatchObject({
    gold: '2.5',
    logged: true,
    orders: [{
      title: expect.stringMatching(/^HundredDays\/Orders\/[^/]+$/),
      tags: [orderTag],
      'hd-product': product,
      'hd-sku': 'books',
      'hd-quantity': '3',
      'hd-cost': '2.5',
      'hd-status': 'pending',
      text: '',
    }],
  });
  const title = first.orders[0].title;
  await page.evaluate(({ title, product }) => {
    const wiki = $tw.wiki;
    wiki.setText(title, 'hd-status', undefined, 'claimed');
    wiki.setText(product, 'hd-sku', undefined, 'paper');
    wiki.setText(product, 'hd-quantity', undefined, '10');
  }, { title, product });
  await expect(page.locator(buy)).toContainText('paper × 10');
  await page.waitForTimeout(550); // A new purchase after the double-click guard.
  await page.locator(buy).click();
  const second = await state(page);
  expect(second.gold).toBe('0.0');
  expect(second.orders).toHaveLength(2);
  expect(second.orders.find(order => order.title === title)).toMatchObject({ 'hd-status': 'claimed', 'hd-sku': 'books' });
  expect(second.orders.find(order => order.title !== title)).toMatchObject({ 'hd-status': 'pending', 'hd-sku': 'paper', 'hd-quantity': '10' });
});

test('取消、缺少游戏或金币不足时不扣款、不下单、不记日志', async ({ page }) => {
  const before = await state(page);
  let prompts = 0;
  page.on('dialog', async dialog => {
    prompts++;
    await dialog.dismiss();
  });
  await page.locator(buy).click();
  expect(prompts).toBe(1);
  expect(await state(page)).toEqual(before);
  await page.evaluate(marker => {
    $tw.wiki.deleteTiddler(marker);
  }, marker);
  await page.locator(buy).click();
  expect(await state(page)).toEqual(before);
  await page.evaluate(({ gold, marker }) => {
    $tw.wiki.addTiddler({ title: marker, text: '1' });
    $tw.wiki.setText(gold, 'text', undefined, '2.4');
  }, { gold, marker });
  await page.locator(buy).click();
  expect(await state(page)).toEqual({ ...before, gold: '2.4' });
  expect(prompts).toBe(1);
});

test('拒绝残缺、越界、非法或点击时已失效的商品', async ({ page }) => {
  const before = await state(page);
  const prompts = await page.locator(buy).evaluate((button: HTMLButtonElement, item) => {
    let prompts = 0;
    window.confirm = () => {
      prompts++;
      return true;
    };
    const invalid = [
      { 'hd-sku': 'food' },
      { 'hd-sku': '__proto__' },
      { 'hd-sku': undefined },
      { 'hd-sku': '' },
      { 'hd-quantity': undefined },
      { 'hd-quantity': '4' },
      { 'hd-quantity': '0' },
      { 'hd-quantity': '-1' },
      { 'hd-quantity': '1.5' },
      { 'hd-quantity': '1e0' },
      { 'hd-quantity': '1x' },
      { 'hd-sku': 'money', 'hd-quantity': '11' },
      { 'hd-sku': 'paper', 'hd-quantity': '11' },
      { 'gold-amount': undefined },
      { 'gold-amount': '0' },
      { 'gold-amount': '-1' },
      { 'gold-amount': '0.01' },
      { 'gold-amount': 'NaN' },
      { 'gold-amount': 'Infinity' },
      { 'gold-amount': '1x' },
      { tags: [] },
      { 'draft.of': 'Original', 'draft.title': 'Original' },
      { enabled: 'no' },
    ];
    for (const fields of invalid) {
      $tw.wiki.addTiddler({ ...item, ...fields });
      button.click();
    }
    $tw.wiki.deleteTiddler(item.title);
    button.click();
    return prompts;
  }, item);
  expect(prompts).toBe(0);
  expect(await state(page)).toEqual(before);
});

test('扣款写入无效、订单写入异常时恢复原始余额，不能漏出待领订单', async ({ page }) => {
  const before = await state(page);
  for (const fault of ['debit', 'order', 'afterOrder']) {
    const triggered = await page.locator(buy).evaluate((button: HTMLButtonElement, { fault, gold }) => {
      const wiki = $tw.wiki;
      const add = wiki.addTiddler.bind(wiki);
      let triggered = false;
      window.confirm = () => true;
      wiki.addTiddler = function(tiddler) {
        const title = tiddler instanceof $tw.Tiddler ? tiddler.fields.title : tiddler.title;
        if (fault === 'debit' && title === gold) {
          triggered = true;
          return;
        }
        if (String(title).startsWith('HundredDays/Orders/')) {
          triggered = true;
          if (fault === 'afterOrder') add(tiddler);
          throw new Error('Fixture write failure');
        }
        add(tiddler);
      };
      try {
        button.click();
        return triggered;
      } finally {
        wiki.addTiddler = add;
      }
    }, { fault, gold });
    expect(triggered).toBe(true);
    expect(await state(page)).toEqual(before);
  }
});

test('确认期间余额、商品或游戏状态改变时拒绝扣费，重入不会多扣', async ({ page }) => {
  for (const change of ['product', 'marker', 'balance', 'reenter']) {
    await page.locator(buy).evaluate((button: HTMLButtonElement, { item, marker, gold, change }) => {
      const wiki = $tw.wiki;
      wiki.addTiddler(item);
      wiki.addTiddler({ title: marker, text: '1' });
      wiki.addTiddler({ title: gold, text: '5.0' });
      window.confirm = () => {
        if (change === 'product') wiki.setText(item.title, 'gold-amount', undefined, '4');
        if (change === 'marker') wiki.deleteTiddler(marker);
        if (change === 'balance') wiki.setText(gold, 'text', undefined, '1.0');
        if (change === 'reenter') {
          window.confirm = () => true;
          button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
        return true;
      };
      button.click();
    }, { item, marker, gold, change });
    const current = await state(page);
    if (change === 'reenter') {
      expect(current.gold).toBe('2.5');
      expect(current.orders).toHaveLength(1);
    } else {
      expect(current).toEqual({ gold: change === 'balance' ? '1.0' : '5.0', logged: false, orders: [] });
    }
  }
});

test('订单 ID 冲突时不覆盖旧订单，不扣金币', async ({ page }) => {
  const oldTitle = `HundredDays/Orders/${'0'.repeat(32)}`;
  await page.evaluate(({ oldTitle, orderTag }) => {
    $tw.wiki.addTiddler({ title: oldTitle, tags: [orderTag], 'hd-status': 'claimed', text: 'existing' });
    // Force the random bytes for this isolated page to be all zeroes.
    crypto.getRandomValues = bytes => bytes;
    window.confirm = () => true;
  }, { oldTitle, orderTag });
  const before = await state(page);
  await page.locator(buy).click();
  expect(await state(page)).toEqual(before);
});

test('编辑器限制资源数量；切回普通商品后不依赖游戏也不创建订单', async ({ page }) => {
  const edit = async () => {
    await page.locator(card).hover();
    await page.locator(`${card} select`).selectOption('edit');
    await expect(page.locator('select[data-field="hd-sku"]')).toBeVisible();
  };
  await edit();
  const sku = page.locator('select[data-field="hd-sku"]');
  const quantity = page.locator('select[data-field="hd-quantity"]');
  await expect(quantity.locator('option')).toHaveCount(3);
  await sku.selectOption('money');
  await expect(quantity.locator('option')).toHaveCount(10);
  await expect(quantity).toHaveValue('1');
  await quantity.selectOption('10');
  await page.locator('.ego-store-lite-create-modal-buttons button').last().click();
  await expect(page.locator(buy)).toContainText('money × 10');
  await edit();
  await sku.selectOption('');
  await expect(quantity).toHaveCount(0);
  await page.locator('.ego-store-lite-create-modal-buttons button').last().click();
  await page.evaluate(marker => {
    $tw.wiki.deleteTiddler(marker);
  }, marker);
  await page.locator(buy).click();
  expect(await state(page)).toEqual({ gold: '2.5', logged: true, orders: [] });
});

test('从零余额打卡、领取奖励、购买钱币', async ({ page }) => {
  const action = 'Fixture/Reality action';
  await page.evaluate(({ action, gold, item }) => {
    $tw.wiki.setText(gold, 'text', undefined, '0.0');
    $tw.wiki.addTiddler({
      title: action,
      tags: ['$:/Tags/Gamification/RealityAction'],
      'reality-event-type': 'SmallReward',
      'reality-event-amount': '3',
      'activity-log': `${action}-Log`,
      'activity-log-type': 'daily-count',
      text: '',
    });
    $tw.wiki.addTiddler({ ...item, 'hd-sku': 'money', 'hd-quantity': '10', text: '' });
  }, { action, gold, item });
  const tabs = page.locator('.ego-store-lite-container .tc-tab-buttons button');
  await tabs.filter({ hasText: /打卡行动列表|Actions List/ }).first().click();
  await page.locator(`.ego-store-lite-game-buttons-list-item[data-title="${action}"] button`).click();
  await page.locator('.receive-reward-button.has-rewards').click();
  await expect.poll(async () => (await state(page)).gold).toBe('3.0');
  await tabs.filter({ hasText: /商店|Store/ }).first().click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator(buy).click();
  expect(await state(page)).toMatchObject({
    gold: '0.5',
    logged: true,
    orders: [{ 'hd-sku': 'money', 'hd-quantity': '10', 'hd-status': 'pending' }],
  });
});
