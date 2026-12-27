import { widget as Widget } from '$:/core/modules/widgets/widget.js';
import type { IWidgetEvent, Tiddler, Wiki } from 'tiddlywiki';

const goldTitle = '$:/plugins/linonetwo/ego-store-lite/configs/Golds';
const orderTag = '$:/tags/HundredDays/Order';
const gameMarker = '$:/temp/HundredDays/Store';
const limits = new Map([['money', 10], ['books', 3], ['paper', 10]]);
const purchasing = new WeakSet<Wiki>();
const recentPurchases = new WeakMap<Wiki, Set<string>>();

// Gold rewards are stored to one decimal place. Never round a price down to zero.
function tenths(text: string) {
  if (!/^\d+(?:\.\d0*)?$/.test(text)) return;
  const [whole, fraction = '0'] = text.split('.');
  const units = Number(whole) * 10 + Number(fraction[0]);
  if (Number.isSafeInteger(units)) return units;
}

function readProduct(product?: Tiddler) {
  if (!product?.hasTag('$:/tags/ego-store-lite/goods') || product.isDraft() || product.fields.enabled === 'no') return;
  const sku = product.getFieldString('hd-sku');
  const quantity = product.getFieldString('hd-quantity');
  const price = product.getFieldString('gold-amount');
  const cost = tenths(price);
  const limit = limits.get(sku);
  if (!limit || !/^[1-9]\d*$/.test(quantity) || Number(quantity) > limit || !cost) return;
  return { product, sku, quantity, price, cost };
}

function pay(wiki: Wiki, item: NonNullable<ReturnType<typeof readProduct>>) {
  const product = item.product;
  const gold = wiki.getTiddler(goldTitle);
  const balance = tenths(gold?.fields.text ?? '');
  if (!gold || balance === undefined || balance < item.cost) return false;
  if (wiki.getTiddlerText(gameMarker) !== '1' || wiki.getTiddler(product.fields.title) !== product) return false;

  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const title = `HundredDays/Orders/${id}`;
  if (wiki.getTiddler(title)) return false;
  const order = new $tw.Tiddler(wiki.getCreationFields(), wiki.getModificationFields(), {
    title,
    tags: [orderTag],
    'hd-sku': item.sku,
    'hd-quantity': item.quantity,
    'hd-status': 'pending',
    'hd-cost': item.price,
    'hd-product': product.fields.title,
    text: '',
  });
  const remaining = String(balance - item.cost).padStart(2, '0');
  const debit = new $tw.Tiddler(gold, wiki.getModificationFields(), { text: `${remaining.slice(0, -1)}.${remaining.slice(-1)}` });
  let writingOrder = false;
  try {
    wiki.addTiddler(debit);
    if (wiki.getTiddler(goldTitle) !== debit || wiki.getTiddler(title)) throw new Error('Debit failed or order already exists');
    writingOrder = true;
    wiki.addTiddler(order);
    if (wiki.getTiddler(title) !== order || wiki.getTiddler(goldTitle) !== debit) throw new Error('Order or debit changed');
    return true;
  } catch {
    // Only undo this attempt's own writes, never a subsequent edit or a claim.
    if (wiki.getTiddler(title) === order) wiki.deleteTiddler(title);
    if (writingOrder && wiki.getTiddler(title)) return false;
    if (wiki.getTiddler(goldTitle) === debit) wiki.addTiddler(gold);
    return false;
  }
}

class ActionBuyHundredDays extends Widget {
  public allowActionPropagation() {
    return false;
  }

  public invokeAction(trigger: Widget, event: IWidgetEvent) {
    this.computeAttributes();
    const title = this.getAttribute('$product', '');
    const recent = recentPurchases.get(this.wiki) ?? new Set<string>();
    if (purchasing.has(this.wiki) || recent.has(title)) return false;
    purchasing.add(this.wiki);
    try {
      const item = readProduct(this.wiki.getTiddler(title));
      if (!item) return this.fail();
      if (this.wiki.getTiddlerText(gameMarker) !== '1') return this.fail('$missing');
      const balance = tenths(this.wiki.getTiddlerText(goldTitle, ''));
      if (balance === undefined || balance < item.cost) return this.fail('$insufficient');
      const prompt = `${this.getAttribute('$confirm')}\n${title}\n${item.sku} × ${item.quantity} — ${item.price} ${this.getAttribute('$gold')}`;
      if (!window.confirm(prompt)) return false;
      // Re-read the wallet and check the exact confirmed product in the critical section.
      if (!pay(this.wiki, item)) return this.fail();
      recentPurchases.set(this.wiki, recent);
      recent.add(title);
      setTimeout(() => recent.delete(title), 500);
    } finally {
      purchasing.delete(this.wiki);
    }
    this.invokeActions(trigger, event);
    return true;
  }

  private fail(attribute = '$failed') {
    this.dispatchEvent({
      type: 'tm-notify',
      param: '$:/plugins/linonetwo/tw-gamification/game-wiki-adaptor/notification/template',
      paramObject: { message: this.getAttribute(attribute) },
    });
    return false;
  }
}

declare let exports: { 'action-buy-hundred-days': typeof ActionBuyHundredDays };
exports['action-buy-hundred-days'] = ActionBuyHundredDays;
