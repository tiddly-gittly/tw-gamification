import { dayKey } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IFilterOperator } from 'tiddlywiki';

/** One $basic-table array per log. Never reverse the cached chronological index itself. */
export const activitylogrecords = ((source) => {
  const results: string[] = [];
  source((_tiddler, title) => {
    const rows = readEvents(title).map(({ time, count, allDay }, index) => {
      const date = new Date(time);
      return {
        title: allDay ? dayKey(date) : $tw.utils.formatDateString(date, 'YYYY-0MM-0DD 0hh:0mm'),
        key: `${title}/${index}`,
        value: String(allDay ? count : time),
        count,
        timestamp: allDay ? dayKey(date) : date.toISOString(),
      };
    });
    results.push(JSON.stringify(rows.reverse()));
  });
  return results;
}) satisfies IFilterOperator;
