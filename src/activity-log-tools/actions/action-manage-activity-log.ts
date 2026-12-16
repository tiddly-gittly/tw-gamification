import { dayKey, localDate } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import { saveLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/addActivityToLog.js';
import type { Tiddler } from 'tiddlywiki';
import { LogFileTypes, logType } from '../log-file-types/LogFileTypes';
import { lingo } from '../utils/lingo';
import { ActivityLogAction } from './ActivityLogAction';

/** Called from the log toolbar and the two core modals. */
class ManageActivityLog extends ActivityLogAction {
  protected run(title: string) {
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
      const format = this.getAttribute('$format');
      if (!format) return false;
      const target = logType(format);
      if (current && type === target) return true;
      saveLog(title, target, events);
      // The next edit invalidates this memory-only snapshot, so undo cannot discard later check-ins.
      this.wiki.getCacheForTiddler(title, 'activity-log-before-conversion', () => current);
      this.notify(lingo('Notification/Converted'));
      return true;
    }

    if (operation !== 'date' && operation !== 'yesterday') return false;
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
}

declare let exports: { 'action-manage-activity-log': typeof ManageActivityLog };
exports['action-manage-activity-log'] = ManageActivityLog;
