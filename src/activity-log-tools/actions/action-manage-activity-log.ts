import { widget as Widget } from '$:/core/modules/widgets/widget.js';
import { dayKey, localDate } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import { saveLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/addActivityToLog.js';
import type { Tiddler } from 'tiddlywiki';
import { LogFileTypes, logType } from '../log-file-types/LogFileTypes';
import { lingo } from '../utils/lingo';

/** Called from the log toolbar and the two core modals. */
class ManageActivityLog extends Widget {
  public allowActionPropagation() {
    return false;
  }

  public invokeAction() {
    this.computeAttributes();
    const title = this.getAttribute('$logTitle');
    if (!title) return false;
    try {
      return this.manage(title);
    } catch (error) {
      if (!(error instanceof Error) || !/^(InvalidDate|InvalidTimestamp|InvalidInterval|InvalidCount|UnknownFormat)$/.test(error.message)) throw error;
      this.notify(lingo(`Error/${error.message}`));
      return false;
    }
  }

  private manage(title: string) {
    const current = this.wiki.getTiddler(title);
    const operation = this.getAttribute('$operation');
    if (operation === 'restore') {
      const original = this.wiki.getCacheForTiddler<Tiddler | undefined>(title, 'activity-log-before-conversion', () => undefined);
      if (!original) return false;
      this.wiki.addTiddler(original);
      this.notify(lingo('Notification/Restored'));
      return true;
    }

    const events = readEvents(title);
    const type = logType(current?.getFieldString('activity-log-type'), LogFileTypes.DailyCount);
    if (operation === 'convert') {
      const target = logType(this.getAttribute('$format'));
      if (current && type === target) return true;
      saveLog(title, target, events);
      // The next edit invalidates this memory-only snapshot, so undo cannot discard later check-ins.
      this.wiki.getCacheForTiddler(title, 'activity-log-before-conversion', () => current);
      this.notify(lingo('Notification/Converted'));
      return true;
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const day = operation === 'yesterday' ? dayKey(yesterday) : this.getAttribute('$date', '');
    const time = localDate(day).getTime();
    if (time > Date.now()) {
      this.notify(lingo('Error/DateInFuture'));
      return false;
    }
    saveLog(title, type, [...events, { time, allDay: true, count: 1 }]);
    const count = events.reduce((sum, event) => dayKey(event.time) === day ? sum + event.count : sum, 1);
    this.notify(lingo('Notification/Recorded', { date: day, count }));
    return true;
  }

  private notify(message: string) {
    this.dispatchEvent({ type: 'tm-notify', param: '$:/plugins/linonetwo/activity-log-tools/notifications/Message', paramObject: { message } });
  }
}

declare let exports: { 'action-manage-activity-log': typeof ManageActivityLog };
exports['action-manage-activity-log'] = ManageActivityLog;
