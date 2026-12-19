import { countDays, type DayCounts, dayKey, decode, localDate } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { type IActivity, logType } from '../log-file-types/LogFileTypes';

/** TiddlyWiki invalidates this index when the log changes, including edits outside the widget. */
export function readEvents(title: string): IActivity[] {
  return $tw.wiki.getCacheForTiddler(title, 'activity-log-events', () => {
    const log = $tw.wiki.getTiddler(title);
    if (!log) return [];
    const type = logType(log.getFieldString('activity-log-type'));
    const metadata = log.getFieldString('activity-log-day-counts');
    // The core defaults to {} on parse errors, which would silently discard all date-only history on the next write.
    const counts = metadata ? $tw.utils.parseJSONSafe<DayCounts | undefined>(metadata, () => undefined) : undefined;
    if (metadata && (!counts || typeof counts !== 'object' || Array.isArray(counts))) throw new Error('InvalidCount');
    return decode($tw.wiki.getTiddlerDataCached<Record<string, string>>(title, {}), type, counts);
  });
}

function boundary(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  if (/^\d{8}(?:\d{6}(?:\d{3})?)?$/.test(value)) return $tw.utils.parseDate(value)?.getTime() ?? Number.NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return localDate(value).getTime();
  return Date.parse(value);
}

function lowerBound(events: IActivity[], time: number) {
  let low = 0;
  let high = events.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (events[mid].time < time) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Half-open range. Include the first day's all-day record even when the view starts mid-day. */
export function* inRange(title: string, start?: string, end?: string) {
  const events = readEvents(title);
  const from = boundary(start, -Infinity);
  const to = boundary(end, Infinity);
  if (!(from < to)) return;
  const midnight = Number.isFinite(from) ? new Date(from).setHours(0, 0, 0, 0) : from;
  for (let index = lowerBound(events, midnight); index < events.length && events[index].time < to; index++) {
    const event = events[index];
    if (event.allDay || event.time >= from) yield { ...event, index };
  }
}

/** Charts and activitydaycounts both include the last day and fill gaps with zeroes. */
export function dailySeries(title: string, first: Date, last: Date) {
  const start = new Date(first);
  start.setHours(0, 0, 0, 0);
  const end = new Date(last);
  end.setDate(end.getDate() + 1);
  end.setHours(0, 0, 0, 0);
  const counts = countDays([...inRange(title, dayKey(start), dayKey(end))]);
  const days: string[] = [];
  while (start < end) {
    days.push(dayKey(start));
    start.setDate(start.getDate() + 1);
  }
  return { days, counts: days.map(day => counts[day] ?? 0) };
}
