import { widget as Widget } from '$:/core/modules/widgets/widget.js';
import { lingo } from '../utils/lingo';

/** Action attributes can depend on the triggering button's variables. Read them at invocation. */
export abstract class ActivityLogAction extends Widget {
  public allowActionPropagation() {
    return false;
  }

  public invokeAction() {
    this.computeAttributes();
    const title = this.getAttribute('$logTitle');
    if (!title?.trim()) return false;
    try {
      return this.run(title);
    } catch (error) {
      if (!(error instanceof Error) || !/^(InvalidDate|InvalidTimestamp|InvalidInterval|InvalidCount|UnknownFormat)$/.test(error.message)) throw error;
      this.notify(lingo(`Error/${error.message}`));
      return false;
    }
  }

  protected abstract run(title: string): boolean;

  protected timestamp() {
    const value = this.getAttribute('$timestamp');
    const time = value === undefined ? Date.now() : Number(value);
    if (!Number.isSafeInteger(time) || time <= 0 || !Number.isFinite(new Date(time).getTime())) throw new Error('InvalidTimestamp');
    return time;
  }

  protected notify(message: string) {
    this.dispatchEvent({ type: 'tm-notify', param: '$:/plugins/linonetwo/activity-log-tools/notifications/Message', paramObject: { message } });
  }
}
