import { encode } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import { type IActivity, type IActivityLogFile, type LogFileTypes, logType } from '../log-file-types/LogFileTypes';

/** Write data and format together, keeping unrelated fields such as `date` and `date-created`. */
export function saveLog(title: string, type: LogFileTypes, events: IActivity[]) {
  const { data, dayCounts } = encode(events, type);
  const previous = $tw.wiki.getTiddler(title);
  const fields = Object.fromEntries(Object.entries(previous?.fields ?? {}).filter(([key]) => !/^(?:daily-count(?:-rle)?|day-interval|date)\d+$/.test(key)));
  $tw.wiki.addTiddler(
    new $tw.Tiddler($tw.wiki.getCreationFields(), fields, $tw.wiki.getModificationFields(), {
      title,
      type: 'application/x-tiddler-dictionary',
      text: $tw.utils.makeTiddlerDictionary(data),
      'activity-log-type': type,
      'activity-log-day-counts': dayCounts,
      'hide-body': 'yes',
      tags: [...new Set([...(previous?.fields.tags ?? []), '$:/Tags/ActivityLog'])],
    }),
  );
  return data;
}

export function addActivityToLog(activityLog: IActivityLogFile | undefined, timestamp: number) {
  if (!activityLog || !Number.isFinite(timestamp) || timestamp <= 0) return;
  const { title } = activityLog;
  const log = $tw.wiki.getTiddler(title);
  const type = logType(log?.getFieldString('activity-log-type'), activityLog.type);
  const events = [...readEvents(title), { time: timestamp, allDay: false, count: 1 }];
  activityLog.items = new Map(Object.entries(saveLog(title, type, events)));
  activityLog.type = type;
}
