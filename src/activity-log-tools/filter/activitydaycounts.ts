import { localDate } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { dailySeries } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IFilterOperator } from 'tiddlywiki';

/** Accept a local YYYY-MM-DD, a TW timestamp or a relative day. */
function parseDay(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return localDate(value);
  const date = new Date();
  if (/^[+-]?\d{1,7}$/.test(value)) date.setDate(date.getDate() + Number(value));
  else date.setTime($tw.utils.parseDate(value)?.getTime() ?? Number.NaN);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** `[<log>activitydaycounts[-6],[0]]` or `[<log>activitydaycounts<startDate>,<endDate>]` (both days inclusive). */
export const activitydaycounts = ((source, operator) => {
  const results: string[] = [];
  const [startDate, endDate] = operator.operands;
  const end = parseDay(endDate || '0');
  const start = startDate ? parseDay(startDate) : new Date(end);
  if (!startDate) start.setDate(start.getDate() - 6);
  source((tiddler, title) => {
    if (!tiddler?.fields['activity-log-type'] || operator.operands.length < 2) {
      results.push('');
      return;
    }
    const { counts } = start <= end ? dailySeries(title, start, end) : dailySeries(title, end, start);
    results.push(counts.join(','));
  });
  return results;
}) satisfies IFilterOperator;
