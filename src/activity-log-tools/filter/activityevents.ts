import { dayKey } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { inRange } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IFilterOperator, Tiddler } from 'tiddlywiki';

/** `[<log>activityevents<start>,<end>,<label>]` returns one calendar record per occurrence. */
export const activityevents = ((source, { operands, suffix }) => {
  const results: string[] = [];
  const [start, end, label] = operands;
  source((tiddler, title) => {
    if (!tiddler?.fields['activity-log-type']) return;
    for (const { time, count, allDay, index } of inRange(title, start, end)) {
      if (suffix === 'titles') {
        results.push(title);
        break;
      }
      const date = new Date(time);
      const timestamp = $tw.utils.stringifyDate(date);
      if (suffix === 'timestamps') {
        results.push(timestamp);
        continue;
      }
      results.push(JSON.stringify({
        id: `${title}/${index}`,
        title,
        timestamp,
        start: allDay ? dayKey(time) : date.toISOString(),
        allDay,
        editable: false,
        startEditable: false,
        durationEditable: false,
        extendedProps: { activityLog: true, activityCount: count, activityLabel: label || tiddler.fields.caption || title },
      }));
    }
  });
  return results;
}) satisfies IFilterOperator;

/** Only a freshly converted tiddler has a snapshot in the core's per-tiddler cache. */
export const activitylogcanundo = ((source) => {
  const results: string[] = [];
  source((_tiddler, title) => {
    if ($tw.wiki.getCacheForTiddler<Tiddler | undefined>(title, 'activity-log-before-conversion', () => undefined)) results.push(title);
  });
  return results;
}) satisfies IFilterOperator;
